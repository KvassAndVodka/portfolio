export function slugify(title: string) {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "");
}

export function resolvePostSlug(rawSlug: string | null | undefined, title: string, fallback?: string) {
  const explicit = typeof rawSlug === "string" ? rawSlug.trim() : "";
  if (explicit) return explicit;
  const generated = slugify(title);
  if (generated) return generated;
  const existing = fallback?.trim();
  if (existing) return existing;
  return `post-${Date.now().toString(36)}`;
}
