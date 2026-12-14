import { PostStatus, PostType } from "@prisma/client";
import { unstable_cache } from "next/cache";

import { prisma } from "@/lib/prisma";

export interface Post {
  slug: string;
  title: string;
  publishedAt: string;
  updatedAt: string;
  editedAt?: string;
  summary: string;
  content: string;
  readTime: string;
  category?: string | null;
  tags: string[];
  thumbnail?: string;
  /** A project case study also listed as a note. Its page under /projects is the original. */
  isProject: boolean;
}

/** The URL search engines should treat as the original: a case study's project page, otherwise the note. */
export const canonicalPostPath = (post: Pick<Post, "slug" | "isProject">) =>
  post.isProject ? `/projects/${post.slug}` : `/notes/${post.slug}`;

export type PostPreview = Omit<Post, "content">;

export function toPostPreview(post: Post): PostPreview {
  return {
    slug: post.slug,
    title: post.title,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    editedAt: post.editedAt,
    summary: post.summary,
    readTime: post.readTime,
    category: post.category,
    tags: post.tags,
    thumbnail: post.thumbnail,
    isProject: post.isProject,
  };
}

function calculateReadTime(content: string): string {
    const words = content.trim().split(/\s+/).length;
    const time = Math.ceil(words / 200);
    return `${time} min read`;
}

const getCachedPosts = unstable_cache(
    async (): Promise<Post[]> => {
        const posts = await prisma.post.findMany({
            where: {
                AND: [
                    { OR: [{ type: PostType.BLOG }, { showAsBlog: true }] },
                    {
                        OR: [
                            { status: PostStatus.PUBLISHED },
                            { status: PostStatus.SCHEDULED, publishedAt: { lte: new Date() } },
                        ],
                    },
                ],
                deletedAt: null,
            },
            orderBy: {
                publishedAt: 'desc'
            }
        });

        return posts.map((post) => ({
            slug: post.slug,
            title: post.title,
            publishedAt: post.publishedAt.toISOString(),
            updatedAt: post.updatedAt.toISOString(),
            editedAt: post.editedAt?.toISOString(),
            summary: post.summary,
            content: post.content,
            readTime: calculateReadTime(post.content),
            category: post.category,
            tags: post.tags,
            thumbnail: post.thumbnail ?? undefined,
            isProject: post.type === PostType.PROJECT
        }));
    },
    ["notes-list"],
    { revalidate: 60, tags: ["notes"] },
);

export function getPostsStrict(): Promise<Post[]> {
    return getCachedPosts();
}

export async function getPosts(): Promise<Post[]> {
    try {
        return await getPostsStrict();
    } catch {
        console.warn("Database unreachable during build (getPosts), returning empty list.");
        return [];
    }
}

export async function getPost(slug: string): Promise<Post | null> {
    const post = await prisma.post.findUnique({
        where: { slug }
    });

    const isPublic = post?.status === PostStatus.PUBLISHED || (post?.status === PostStatus.SCHEDULED && post.publishedAt <= new Date());
    if (!post || (post.type !== PostType.BLOG && !post.showAsBlog) || post.deletedAt || !isPublic) return null;

    return {
        slug: post.slug,
        title: post.title,
        publishedAt: post.publishedAt.toISOString(),
        updatedAt: post.updatedAt.toISOString(),
        editedAt: post.editedAt?.toISOString(),
        summary: post.summary,
        content: post.content,
        readTime: calculateReadTime(post.content),
        category: post.category,
        tags: post.tags,
        thumbnail: post.thumbnail ?? undefined,
        isProject: post.type === PostType.PROJECT
    };
}
