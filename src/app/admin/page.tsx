import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { FaArrowUpRightFromSquare } from "react-icons/fa6";
import AdminRangeDeck, { type RangeDays, type RangeSlot } from "@/components/admin/AdminRangeDeck";
import TopPagesTable from "@/components/admin/TopPagesTable";
import VisitorCountryMap from "@/components/admin/VisitorCountryMap";
import { getContentHealth, getDailyVisits, getTopPages, getTrafficSources, getVisitorCountries, getVisitorStats } from "@/lib/analytics";
import { prisma } from "@/lib/prisma";
import { siteConfig } from "@/lib/seo";

const pad = (n: number) => String(n).padStart(2, "0");
const editPath = (post: { type: string; slug: string }) => `/admin/${post.type === "PROJECT" ? "projects" : "notes"}/${post.slug}`;

/** Greeting and date in the owner's time zone, not the server's. */
function today() {
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Manila" }).format(now));
  let part = "evening";
  if (hour < 12) part = "morning";
  else if (hour < 18) part = "afternoon";
  const date = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Manila" }).format(now);
  return { greeting: `Good ${part}`, date };
}

const RANGE_OPTIONS: readonly RangeDays[] = [7, 30, 90];

async function loadRangeAnalytics(days: RangeDays) {
  const [stats, topPages, sources, countries] = await Promise.all([
    getVisitorStats(days),
    getTopPages(6, days),
    getTrafficSources(6, days),
    getVisitorCountries(days),
  ]);
  return { days, stats, topPages, sources, countries };
}

export default async function AdminDashboard({
  searchParams,
}: Readonly<{ searchParams?: Promise<{ days?: string }> }>) {
  const rawDays = Number((await searchParams)?.days);
  const days: RangeDays = rawDays === 7 || rawDays === 90 ? rawDays : 30;

  // Preview mode only skips sign-in; the desk still reads the local database, like the editor pages do.
  const [posts, drafts, health, dailyVisits90, ...ranges] = await Promise.all([
    prisma.post.findMany({ where: { deletedAt: null }, orderBy: { updatedAt: "desc" }, take: 6 }),
    prisma.post.findMany({ where: { deletedAt: null, status: "DRAFT" }, orderBy: { updatedAt: "desc" }, take: 3 }),
    getContentHealth(),
    getDailyVisits(90),
    ...RANGE_OPTIONS.map(loadRangeAnalytics),
  ]);

  const { greeting, date } = today();
  const firstName = siteConfig.name.split(" ")[0];
  const tidy = [
    { label: "Scheduled", value: health.scheduled, href: "/admin/notes?status=SCHEDULED" },
    { label: "Missing thumbnails", value: health.missingImages, href: "/admin/projects?health=thumbnail" },
    { label: "Projects without links", value: health.missingProjectLinks, href: "/admin/projects?health=links" },
  ];

  const buildSlot = (range: Awaited<ReturnType<typeof loadRangeAnalytics>>): RangeSlot => ({
    kpis: { ...range.stats, drafts: health.drafts },
    analytics: (
      <>
        <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
          <TopPagesTable pages={range.topPages} />

          <section aria-labelledby="sources-heading">
            <h2 id="sources-heading" className="admin-section-title pb-4" title="The site a visit came from, or the ?ref= tag on the link">Sources</h2>
            {range.sources.length > 0 ? (
              <ol className="border-t border-[var(--line)]">
                {range.sources.map((item, index) => (
                  <li key={item.source} className="grid min-h-12 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-[var(--line)] text-sm">
                    <span className="admin-index">{pad(index + 1)}</span>
                    <span className="truncate font-mono text-[0.8125rem]">{item.source}</span>
                    <span data-count={item.visitors} data-count-key={`source-${item.source}`} className="site-muted font-mono text-[0.8125rem] tabular-nums">{item.visitors.toLocaleString()}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="site-muted border-t border-[var(--line)] py-6 text-sm">No sources yet. Visits from other sites, and links tagged <code className="font-mono">?ref=name</code>, appear here.</p>
            )}
          </section>
        </div>

        <VisitorCountryMap countries={range.countries} />
      </>
    ),
  });

  const slots: Record<RangeDays, RangeSlot> = {
    7: buildSlot(ranges[0]),
    30: buildSlot(ranges[1]),
    90: buildSlot(ranges[2]),
  };

  const editorialRail = (
    <>
      {drafts.length > 0 && (
        <section aria-labelledby="waiting-heading">
          <h2 id="waiting-heading" className="admin-section-title pb-4">Waiting for review</h2>
          <ul className="space-y-4">
            {drafts.map((draft) => (
              <li key={draft.id} data-reveal className="admin-panel flex flex-col p-6">
                <p className="admin-label site-muted">{draft.type === "PROJECT" ? "Project" : draft.category || "Note"} · edited {formatDistanceToNow(draft.updatedAt, { addSuffix: true })}</p>
                <Link href={editPath(draft)} className="mt-3 block text-[clamp(1.3rem,2vw,1.6rem)] font-[620] leading-[1.1] tracking-[-0.03em] hover:text-[var(--accent)]">{draft.title}</Link>
                {draft.summary && <p className="site-muted mt-3 line-clamp-3 text-sm leading-[1.7]">{draft.summary}</p>}
                <div className="mt-auto pt-5"><Link href={editPath(draft)} className="admin-button-primary">Review and edit</Link></div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="admin-section-title pb-4">Recently edited</h2>
        {posts.length > 0 ? (
          <ol className="border-t border-[var(--line)]">
            {posts.map((post, index) => (
              <li key={post.id} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 gap-y-1 border-b border-[var(--line)] py-4">
                <span className="admin-index pt-0.5">{pad(index + 1)}</span>
                <Link href={editPath(post)} className="truncate font-semibold hover:text-[var(--accent)]">{post.title}</Link>
                <span className={`admin-status admin-status-${post.status.toLowerCase()} col-start-2`}>
                  {post.status.toLowerCase()} · {formatDistanceToNow(post.updatedAt, { addSuffix: true })}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="site-muted border-t border-[var(--line)] py-8">Nothing here yet. Create a project or start a note.</p>
        )}
      </section>

      <section aria-labelledby="tidy-heading">
        <h2 id="tidy-heading" className="admin-section-title pb-4">To tidy</h2>
        <ul className="border-t border-[var(--line)] text-sm">
          {tidy.map((item) => (
            <li key={item.label}>
              <Link href={item.href} className="flex min-h-12 items-center justify-between gap-3 border-b border-[var(--line)] hover:text-[var(--accent)]">
                <span>{item.label}</span>
                <span className={`admin-index ${item.value === 0 ? "!text-[var(--muted)]" : ""}`}>{pad(item.value)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );

  return (
    <>
      <header className="flex flex-col gap-6 pb-8 pt-12 md:flex-row md:items-end md:justify-between md:pt-16">
        <div data-reveal>
          <p className="admin-label text-[var(--accent)]">Dashboard · {date}</p>
          <h1 className="admin-page-title mt-4">{greeting}, {firstName}</h1>
        </div>
        <div data-reveal className="flex flex-wrap items-center gap-2">
          <Link href="/admin/create?type=BLOG" className="admin-button-primary">New note</Link>
          <Link href="/admin/create?type=PROJECT" className="admin-button-secondary">New project</Link>
          <Link href="/" target="_blank" className="admin-button-secondary">View site<FaArrowUpRightFromSquare aria-hidden="true" className="text-[0.75em]" /></Link>
        </div>
      </header>

      <AdminRangeDeck initialDays={days} dailyVisits90={dailyVisits90} slots={slots} editorialRail={editorialRail} />
    </>
  );
}
