const MAX_TAGS = 12;
const MAX_TAG_LENGTH = 40;

/** Normalizes comma-separated or array tag input into unique, bounded tags. */
export function parseTags(input: string | readonly string[] | null | undefined): string[] {
  if (!input) return [];

  const rawItems = typeof input === "string"
    ? input.split(",")
    : input.flatMap((entry) => entry.split(","));

  const seen = new Set<string>();
  const tags: string[] = [];

  for (const item of rawItems) {
    const normalized = item.trim().replace(/\s+/g, " ").slice(0, MAX_TAG_LENGTH).trim();
    if (!normalized) continue;

    const key = normalized.toLowerCase();
    if (seen.has(key)) continue;

    seen.add(key);
    tags.push(normalized);
    if (tags.length >= MAX_TAGS) break;
  }

  return tags;
}

/** Serializes normalized tags for form submission and dirty-state tracking. */
export function serializeTags(tags: readonly string[]): string {
  return tags.join(", ");
}
