const SOURCE_ALIASES: Record<string, string> = {
  "l.facebook.com": "facebook.com",
  "lm.facebook.com": "facebook.com",
  "m.facebook.com": "facebook.com",
  "mbasic.facebook.com": "facebook.com",
  "web.facebook.com": "facebook.com",
  "lnkd.in": "linkedin.com",
  "m.linkedin.com": "linkedin.com",
  "l.instagram.com": "instagram.com",
  "m.instagram.com": "instagram.com",
  "t.co": "x.com",
  "twitter.com": "x.com",
  "mobile.twitter.com": "x.com",
  "old.reddit.com": "reddit.com",
  "out.reddit.com": "reddit.com",
  "m.reddit.com": "reddit.com",
};

/**
 * Collapse mobile/redirect hostnames into canonical platform names and drop
 * internal Cloudflare Access interstitials.
 */
export function normalizeTrafficSource(raw: string): string | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  if (clean === "cloudflareaccess.com" || clean.endsWith(".cloudflareaccess.com")) return null;
  return SOURCE_ALIASES[clean] ?? clean;
}

/**
 * Where a visit came from, as a short label: a `?ref=` / `utm_source` tag you put on a link wins,
 * then the referring site's host. Only the host is kept, never the full referring URL.
 */
export function trafficSource(tag: unknown, referrer: unknown, ownHost: string | null) {
  if (typeof tag === "string" && /^[a-z0-9._-]{1,40}$/i.test(tag)) return normalizeTrafficSource(tag);
  if (typeof referrer !== "string" || referrer.length > 2000) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    const host = url.hostname.replace(/^www\./, "");
    if (!host || host === ownHost?.replace(/^www\./, "").split(":")[0]) return null;
    return normalizeTrafficSource(host);
  } catch {
    return null;
  }
}
