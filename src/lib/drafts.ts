import crypto from "node:crypto";

import { parseTags } from "@/lib/tags";

export const MAX_DRAFT_BODY_BYTES = 100_000;

export type DraftType = "BLOG" | "PROJECT";

export interface DraftInput {
  type: DraftType;
  slug?: string;
  title: string;
  summary: string;
  content: string;
  category?: string;
  tags?: string[];
  techStack?: string[];
  githubUrl?: string;
  demoUrl?: string;
  projectUrl?: string;
  outcome?: string;
}

export function isValidDraftToken(header: string | null, expected: string | undefined) {
  if (!expected || !header?.startsWith("Bearer ")) return false;
  const given = Buffer.from(header.slice(7));
  const wanted = Buffer.from(expected);
  return given.length === wanted.length && crypto.timingSafeEqual(given, wanted);
}

export function isAuthorizedDraftRequest(header: string | null): boolean {
  return isValidDraftToken(header, process.env.DRAFTS_API_TOKEN);
}

function text(value: unknown, max: number) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max ? value.trim() : null;
}

function bounded(value: unknown, max: number) {
  if (value === undefined || value === null || value === "") return undefined;
  return text(value, max);
}

function href(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string" || value.length > 500) return null;
  try {
    return new URL(value).protocol === "https:" ? value.trim() : null;
  } catch {
    return null;
  }
}

function technologies(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value) || value.length > 24) return null;
  const items = value.map((entry) => text(entry, 40));
  return items.every(Boolean) ? (items as string[]) : null;
}

function tagList(value: unknown) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) return null;
  const items = value.map((entry) => text(entry, 40));
  if (!items.every(Boolean)) return null;
  return parseTags(items as string[]);
}

function slugText(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  return typeof value === "string" && value.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? value : null;
}

function draftType(value: unknown): DraftType | null {
  if (value === undefined || value === "BLOG") return "BLOG";
  return value === "PROJECT" ? "PROJECT" : null;
}

function projectFields(fields: Record<string, unknown>) {
  const values = {
    outcome: bounded(fields.outcome, 200),
    githubUrl: href(fields.githubUrl),
    demoUrl: href(fields.demoUrl),
    projectUrl: href(fields.projectUrl),
    techStack: technologies(fields.techStack),
  };
  if (Object.values(values).includes(null)) return null;
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value)) as Partial<DraftInput>;
}

export function parseDraftInput(payload: unknown): DraftInput | null {
  if (!payload || typeof payload !== "object") return null;
  const fields = payload as Record<string, unknown>;
  const type = draftType(fields.type);
  if (!type) return null;

  const title = text(fields.title, 120);
  const summary = text(fields.summary, 300);
  const content = text(fields.content, 50_000);
  const slug = slugText(fields.slug);
  const category = bounded(fields.category, 60);
  const tags = tagList(fields.tags);
  if (!title || !summary || !content || slug === null || category === null || tags === null) {
    return null;
  }

  const common: DraftInput = {
    type,
    title,
    summary,
    content,
    ...(slug ? { slug } : {}),
    ...(category ? { category } : {}),
    ...(tags ? { tags } : {}),
  };

  if (type === "BLOG") return common;

  const project = projectFields(fields);
  return project ? { ...common, ...project } : null;
}
