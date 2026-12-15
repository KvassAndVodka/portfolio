import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { PostStatus, PostType } from "@prisma/client";

import { MAX_DRAFT_BODY_BYTES, isAuthorizedDraftRequest, parseDraftInput } from "@/lib/drafts";
import { prisma } from "@/lib/prisma";
import { slugify } from "@/lib/slug";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

function blockedReason(
  existing: { status: PostStatus; type: PostType; deletedAt: Date | null },
  type: PostType,
) {
  if (existing.status !== PostStatus.DRAFT || existing.deletedAt) return "This draft is no longer editable.";
  if (existing.type !== type) return "That slug belongs to a different content type.";
  return null;
}

type DraftInput = NonNullable<ReturnType<typeof parseDraftInput>>;

async function parseDraftRequest(
  request: NextRequest,
): Promise<{ error: NextResponse } | { input: DraftInput }> {
  const raw = await request.text();
  if (Buffer.byteLength(raw) > MAX_DRAFT_BODY_BYTES) {
    return { error: NextResponse.json({ error: "Body too large." }, { status: 413 }) };
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return { error: NextResponse.json({ error: "Invalid JSON." }, { status: 400 }) };
  }
  const input = parseDraftInput(payload);
  if (!input) {
    return {
      error: NextResponse.json(
        {
          error:
            "Expected title (≤120), summary (≤300), content (≤50000), and optional slug, category, tags. Projects also accept techStack, outcome, and https links.",
        },
        { status: 400 },
      ),
    };
  }
  return { input };
}

function buildDraftFields(input: DraftInput) {
  const isProject = input.type === "PROJECT";
  const slug = input.slug ?? slugify(input.title);
  const data = {
    title: input.title,
    summary: input.summary,
    content: input.content,
    category: input.category ?? null,
    tags: input.tags ?? [],
    ...(isProject
      ? {
          techStack: input.techStack ?? [],
          githubUrl: input.githubUrl ?? null,
          demoUrl: input.demoUrl ?? null,
          projectUrl: input.projectUrl ?? null,
          outcome: input.outcome ?? null,
        }
      : {}),
  };

  return {
    isProject,
    postType: isProject ? PostType.PROJECT : PostType.BLOG,
    slug,
    data,
  };
}

export async function POST(request: NextRequest) {
  if (!isAuthorizedDraftRequest(request.headers.get("authorization"))) return unauthorized();

  const parsed = await parseDraftRequest(request);
  if ("error" in parsed) return parsed.error;

  const { isProject, postType, slug, data } = buildDraftFields(parsed.input);
  if (!slug) {
    return NextResponse.json({ error: "Could not derive a slug. Send one explicitly." }, { status: 400 });
  }

  const existing = await prisma.post.findUnique({
    where: { slug },
    select: { status: true, type: true, deletedAt: true },
  });
  const blocked = existing && blockedReason(existing, postType);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });

  const post = await prisma.post.upsert({
    where: { slug },
    create: {
      ...data,
      slug,
      type: postType,
      status: PostStatus.DRAFT,
    },
    update: data,
    select: { id: true, slug: true, type: true },
  });

  revalidatePath("/admin");
  revalidatePath(isProject ? "/admin/projects" : "/admin/notes");
  const responseStatus = existing ? 200 : 201;
  return NextResponse.json({ success: true, created: !existing, ...post }, { status: responseStatus });
}

export async function GET(request: NextRequest) {
  if (!isAuthorizedDraftRequest(request.headers.get("authorization"))) return unauthorized();

  const posts = await prisma.post.findMany({
    where: { type: PostType.BLOG, deletedAt: null },
    orderBy: { publishedAt: "desc" },
    take: 12,
    select: { title: true, slug: true, status: true, publishedAt: true },
  });
  return NextResponse.json({ posts });
}
