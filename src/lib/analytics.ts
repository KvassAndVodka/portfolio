import { endOfDay, format, startOfDay, subDays } from "date-fns";
import { prisma } from "@/lib/prisma";
import { normalizeTrafficSource } from "@/lib/traffic-source";

const PAGE_VIEW = "page_view";


export async function getVisitorStats(days = 30) {
  const rangeStart = startOfDay(subDays(new Date(), days - 1));
  const previousStart = startOfDay(subDays(rangeStart, days));
  // Same elapsed time: today is partial, so the previous window stops at this time of day too.
  const previousEnd = subDays(new Date(), days);
  const pageViewFilter = { event: PAGE_VIEW };

  const [views, previousViews, visitors, previousVisitors, contactSubmissions] = await Promise.all([
    prisma.visit.count({ where: { ...pageViewFilter, createdAt: { gte: rangeStart } } }),
    prisma.visit.count({ where: { ...pageViewFilter, createdAt: { gte: previousStart, lte: previousEnd } } }),
    prisma.visit.groupBy({
      by: ["ipHash"],
      where: { ...pageViewFilter, ipHash: { not: null }, createdAt: { gte: rangeStart } },
    }),
    prisma.visit.groupBy({
      by: ["ipHash"],
      where: { ...pageViewFilter, ipHash: { not: null }, createdAt: { gte: previousStart, lte: previousEnd } },
    }),
    prisma.visit.count({ where: { event: "contact_submit", createdAt: { gte: rangeStart } } }),
  ]);

  return {
    days,
    views,
    visitors: visitors.length,
    contactSubmissions,
    previousViews,
    previousVisitors: previousVisitors.length,
  };
}

export async function getDailyVisits(days = 14) {
  const startDate = startOfDay(subDays(new Date(), days - 1));
  const visits = await prisma.visit.findMany({
    where: { event: PAGE_VIEW, createdAt: { gte: startDate } },
    select: { createdAt: true, ipHash: true },
    orderBy: { createdAt: "asc" },
  });

  const grouped = new Map<string, { views: number; visitors: Set<string> }>();
  for (let index = 0; index < days; index += 1) {
    const date = subDays(new Date(), days - 1 - index);
    grouped.set(format(date, "yyyy-MM-dd"), { views: 0, visitors: new Set() });
  }

  for (const visit of visits) {
    const key = format(visit.createdAt, "yyyy-MM-dd");
    const bucket = grouped.get(key);
    if (!bucket) continue;
    bucket.views += 1;
    if (visit.ipHash) bucket.visitors.add(visit.ipHash);
  }

  return Array.from(grouped.entries()).map(([isoDate, value]) => ({
    isoDate,
    label: format(new Date(`${isoDate}T00:00:00`), "MMM d"),
    views: value.views,
    visitors: value.visitors.size,
  }));
}

export async function getTopPages(limit = 6, days = 30) {
  const rangeStart = startOfDay(subDays(new Date(), days - 1));
  const pages = await prisma.visit.groupBy({
    by: ["path"],
    where: {
      event: PAGE_VIEW,
      createdAt: { gte: rangeStart, lte: endOfDay(new Date()) },
      path: { notIn: ["/", "/auth/signin"] },
    },
    _count: { path: true },
    orderBy: { _count: { path: "desc" } },
    take: limit,
  });

  return pages.map((page) => ({ path: page.path, views: page._count.path }));
}

/** Visitors per source over the window. Rows stored before sources were captured hold this site's own URL, so anything starting with "http" is skipped. */
export async function getTrafficSources(limit = 6, days = 30) {
  const rows = await prisma.visit.groupBy({
    by: ["referer", "ipHash"],
    where: { event: PAGE_VIEW, referer: { not: null }, NOT: { referer: { startsWith: "http" } }, createdAt: { gte: startOfDay(subDays(new Date(), days - 1)) } },
  });
  const visitors = new Map<string, Set<string>>();
  let anonIndex = 0;
  for (const row of rows) {
    if (!row.referer) continue;
    const source = normalizeTrafficSource(row.referer);
    if (!source) continue;
    const seen = visitors.get(source) ?? new Set<string>();
    seen.add(row.ipHash ?? `anon-${anonIndex++}`);
    visitors.set(source, seen);
  }
  return [...visitors]
    .map(([source, seen]) => ({ source, visitors: seen.size }))
    .sort((a, b) => b.visitors - a.visitors)
    .slice(0, limit);
}

export async function getVisitorCountries(days = 30) {
  const rangeStart = startOfDay(subDays(new Date(), days - 1));
  const visits = await prisma.visit.findMany({
    where: {
      event: PAGE_VIEW,
      createdAt: { gte: rangeStart },
      country: { not: null },
    },
    select: { country: true, ipHash: true },
  });

  const countries = new Map<string, {
    countryCode: string;
    views: number;
    visitors: Set<string>;
  }>();

  for (const visit of visits) {
    if (!visit.country) continue;
    const countryCode = visit.country.toUpperCase();
    const country = countries.get(countryCode) ?? {
      countryCode,
      views: 0,
      visitors: new Set<string>(),
    };
    country.views += 1;
    if (visit.ipHash) country.visitors.add(visit.ipHash);
    countries.set(countryCode, country);
  }

  return Array.from(countries.values())
    .map((country) => ({ ...country, visitors: country.visitors.size }))
    .sort((a, b) => b.visitors - a.visitors || b.views - a.views);
}

export async function getContentHealth() {
  const [drafts, scheduled, missingImages, missingProjectLinks] = await Promise.all([
    prisma.post.count({ where: { status: "DRAFT", deletedAt: null } }),
    prisma.post.count({ where: { status: "SCHEDULED", deletedAt: null } }),
    prisma.post.count({ where: { thumbnail: null, deletedAt: null } }),
    prisma.post.count({
      where: {
        type: "PROJECT",
        deletedAt: null,
        githubUrl: null,
        demoUrl: null,
        projectUrl: null,
      },
    }),
  ]);

  return { drafts, scheduled, missingImages, missingProjectLinks };
}
