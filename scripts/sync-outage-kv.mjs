import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const SITE_URL = (process.env.SITE_URL || "https://portfolio.jmraut.dev").replace(/\/$/, "");
const dryRun = process.argv.includes("--dry-run");
const bulkArgIndex = process.argv.indexOf("--write-bulk");
const bulkFile = bulkArgIndex !== -1 ? process.argv[bulkArgIndex + 1] : null;
const FIXED_PATHS = ["/", "/robots.txt", "/llms.txt", "/llms-full.txt", "/resume.pdf", "/opengraph-image", "/icon.svg", "/sitemap.xml"];
const MANIFEST_KEY = "_manifest";
const UPLOAD_BATCH_SIZE = 50;
const CRAWL_CONCURRENCY = 5;

function normalizeKey(rawUrl) {
  const url = new URL(rawUrl, SITE_URL);
  if (url.pathname === "/_next/image") return `${url.pathname}${url.search}`;
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) return url.pathname.slice(0, -1);
  return url.pathname;
}

async function getSitemapPaths() {
  const res = await fetch(`${SITE_URL}/sitemap.xml`);
  if (!res.ok) throw new Error(`Failed to fetch sitemap.xml: ${res.status}`);
  const xml = await res.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => normalizeKey(match[1]));
}

function isScannable(contentType) {
  return contentType.includes("text/html") || contentType.includes("text/css") || contentType.includes("javascript");
}

function extractAssets(text, contentType) {
  const keys = [];
  if (contentType.includes("text/html")) {
    const decoded = text.replaceAll("&amp;", "&");
    for (const match of decoded.matchAll(/(\/(?:_next\/static\/|_next\/image\?|api\/media\/|IMG_)[^"'\s,)\\]+)/g)) {
      keys.push(normalizeKey(match[1]));
    }
  } else if (contentType.includes("text/css")) {
    for (const match of text.matchAll(/url\(\s*["']?(\/_next\/static\/[^"'\s)]+)["']?\s*\)/g)) {
      keys.push(normalizeKey(match[1]));
    }
  } else if (contentType.includes("javascript")) {
    for (const match of text.matchAll(/["']((?:\/_next\/)?static\/(?:chunks|media)\/[a-zA-Z0-9._-]+\.(?:js|mjs|css|woff2|png|svg))["']/g)) {
      const assetPath = match[1].startsWith("static/") ? `/_next/${match[1]}` : match[1];
      keys.push(normalizeKey(assetPath));
    }
  }
  return keys;
}

async function fetchEntry(key) {
  const res = await fetch(`${SITE_URL}${key}`);
  if (!res.ok) {
    console.warn(`Skipping ${key}: HTTP ${res.status}`);
    return null;
  }

  const bytes = Buffer.from(await res.arrayBuffer());
  const contentType = res.headers.get("content-type") || "application/octet-stream";
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  return { key, bytes, contentType, sha256 };
}

function collectUnvisitedAssets(entry, visited) {
  if (!isScannable(entry.contentType)) return [];
  return extractAssets(entry.bytes.toString("utf8"), entry.contentType).filter((key) => !visited.has(key));
}

async function crawlWave(frontier, visited, entries) {
  const pending = [...new Set(frontier.filter((key) => !visited.has(key)))];
  if (pending.length === 0) return entries;

  const batch = pending.slice(0, CRAWL_CONCURRENCY);
  for (const key of batch) visited.add(key);

  const fetched = await Promise.all(batch.map(fetchEntry));
  const nextFrontier = pending.slice(CRAWL_CONCURRENCY);

  for (const entry of fetched.filter(Boolean)) {
    entries.set(entry.key, { bytes: entry.bytes, contentType: entry.contentType, sha256: entry.sha256 });
    nextFrontier.push(...collectUnvisitedAssets(entry, visited));
  }

  return crawlWave(nextFrontier, visited, entries);
}

async function crawl(seedPaths) {
  return crawlWave([...seedPaths], new Set(), new Map());
}

function kvConfig() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const namespaceId = process.env.CLOUDFLARE_KV_NAMESPACE_ID;
  const apiToken = process.env.CLOUDFLARE_API_TOKEN;
  if (!accountId || !namespaceId || !apiToken) {
    throw new Error("Missing CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_KV_NAMESPACE_ID, or CLOUDFLARE_API_TOKEN.");
  }
  return {
    baseUrl: `https://api.cloudflare.com/client/v4/accounts/${accountId}/storage/kv/namespaces/${namespaceId}`,
    apiToken,
  };
}

async function kvRequest(path, init = {}) {
  const { baseUrl, apiToken } = kvConfig();
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiToken}`,
      ...init.headers,
    },
  });
}

async function readManifest() {
  const res = await kvRequest(`/values/${encodeURIComponent(MANIFEST_KEY)}`);
  if (res.status === 404) return {};
  if (!res.ok) throw new Error(`Failed to read manifest: HTTP ${res.status}`);
  return res.json();
}

function buildBulkPayload(entries) {
  const nextManifest = {};
  const records = [];
  for (const [key, { bytes, contentType, sha256 }] of entries) {
    nextManifest[key] = sha256;
    records.push({
      key,
      value: bytes.toString("base64"),
      base64: true,
      metadata: { contentType, sha256 },
    });
  }
  records.push({ key: MANIFEST_KEY, value: JSON.stringify(nextManifest) });
  return records;
}

async function uploadBatch(batch) {
  const res = await kvRequest("/bulk", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(batch),
  });
  if (!res.ok) throw new Error(`KV bulk upload failed: HTTP ${res.status} ${await res.text()}`);
}

async function syncToKv(entries) {
  const prevManifest = await readManifest();
  const nextManifest = {};
  const changed = [];

  for (const [key, entry] of entries) {
    nextManifest[key] = entry.sha256;
    if (prevManifest[key] !== entry.sha256) {
      changed.push({ key, ...entry });
    }
  }

  const removed = Object.keys(prevManifest).filter((key) => !entries.has(key));
  console.log(`Diff: ${changed.length} changed/added, ${removed.length} removed.`);
  if (changed.length === 0 && removed.length === 0) return;

  const batches = [];
  for (let i = 0; i < changed.length; i += UPLOAD_BATCH_SIZE) {
    batches.push(
      changed.slice(i, i + UPLOAD_BATCH_SIZE).map(({ key, bytes, contentType, sha256 }) => ({
        key,
        value: bytes.toString("base64"),
        base64: true,
        metadata: { contentType, sha256 },
      })),
    );
  }
  await Promise.all(batches.map(uploadBatch));

  if (removed.length > 0) {
    const res = await kvRequest("/bulk/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(removed),
    });
    if (!res.ok) throw new Error(`KV bulk delete failed: HTTP ${res.status} ${await res.text()}`);
  }

  const manifestRes = await kvRequest(`/values/${encodeURIComponent(MANIFEST_KEY)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(nextManifest),
  });
  if (!manifestRes.ok) throw new Error(`Failed to write manifest: HTTP ${manifestRes.status}`);
  console.log("KV sync complete.");
}

async function main() {
  const seeds = new Set([...FIXED_PATHS, ...(await getSitemapPaths())]);
  const entries = await crawl(seeds);

  let totalBytes = 0;
  for (const entry of entries.values()) totalBytes += entry.bytes.length;
  console.log(`Crawled ${entries.size} keys (${(totalBytes / 1024).toFixed(1)} KB).`);

  if (bulkFile) {
    const payload = buildBulkPayload(entries);
    writeFileSync(bulkFile, JSON.stringify(payload));
    console.log(`Wrote ${payload.length} KV entries to ${bulkFile}.`);
    return;
  }

  if (dryRun) {
    for (const key of entries.keys()) console.log(`  ${key}`);
    return;
  }

  await syncToKv(entries);
}

await main();
