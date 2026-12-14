export type PostStatusValue = "DRAFT" | "PUBLISHED" | "SCHEDULED";

export type PostDateComparable = {
  title: string;
  slug: string;
  summary: string;
  content: string;
  category?: string | null;
  tags: readonly string[];
  techStack: readonly string[];
  thumbnail?: string | null;
  githubUrl?: string | null;
  demoUrl?: string | null;
  projectUrl?: string | null;
  outcome?: string | null;
};

const TEXT_FIELDS = [
  "title",
  "slug",
  "summary",
  "content",
  "category",
  "thumbnail",
  "githubUrl",
  "demoUrl",
  "projectUrl",
  "outcome",
] as const;

function normalizeText(value: string | null | undefined): string {
  return value ?? "";
}

function arraysEqual(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((item, index) => item === b[index]);
}

/** Returns true when any reader-facing content or metadata field changed. */
export function hasContentChanged(existing: PostDateComparable, next: PostDateComparable): boolean {
  for (const field of TEXT_FIELDS) {
    if (normalizeText(existing[field]) !== normalizeText(next[field])) return true;
  }
  return !arraysEqual(existing.tags, next.tags) || !arraysEqual(existing.techStack, next.techStack);
}

type ResolvePostDatesInput = {
  existing: PostDateComparable & {
    status: PostStatusValue;
    publishedAt: Date;
    editedAt: Date | null;
  };
  next: PostDateComparable & {
    status: PostStatusValue;
  };
  scheduledFor?: string;
  now?: Date;
};

/** Resolves `publishedAt` and `editedAt` without letting non-content saves overwrite them. */
export function resolvePostDates({
  existing,
  next,
  scheduledFor,
  now = new Date(),
}: ResolvePostDatesInput): { publishedAt: Date; editedAt: Date | null } {
  let publishedAt = existing.publishedAt;
  if (next.status === "SCHEDULED" && scheduledFor) {
    publishedAt = new Date(scheduledFor);
  } else if (existing.status === "DRAFT" && next.status === "PUBLISHED") {
    publishedAt = now;
  }

  const editedAt =
    existing.status === "PUBLISHED" && next.status === "PUBLISHED" && hasContentChanged(existing, next)
      ? now
      : existing.editedAt;

  return { publishedAt, editedAt };
}
