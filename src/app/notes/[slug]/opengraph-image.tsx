import { format } from "date-fns";
import { getPost } from "@/lib/posts";
import { OG_CONTENT_TYPE, OG_SIZE, renderPostOgImage } from "@/lib/ogCard";

export const alt = "Note preview";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function NoteOpenGraphImage({ params }: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    return renderPostOgImage({
      kind: "NOTE",
      slug,
      title: "Writing & Field Notes",
      summary: "Notes on software engineering, GIS, data systems, and self-hosted infrastructure.",
      kicker: "Javier Raut",
    });
  }

  return renderPostOgImage({
    kind: post.isProject ? "CASE STUDY" : "NOTE",
    slug: post.slug,
    title: post.title,
    summary: post.summary,
    kicker: post.category || "Field note",
    badge: post.readTime,
    date: format(new Date(post.publishedAt), "d MMM yyyy"),
  });
}
