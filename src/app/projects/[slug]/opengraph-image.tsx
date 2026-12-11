import { format } from "date-fns";
import { formatProjectCategory } from "@/lib/projectCategory";
import { getProject } from "@/lib/projects";
import { OG_CONTENT_TYPE, OG_SIZE, renderPostOgImage } from "@/lib/ogCard";

export const alt = "Case study preview";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function ProjectOpenGraphImage({ params }: Readonly<{ params: Promise<{ slug: string }> }>) {
  const { slug } = await params;
  const project = await getProject(slug);

  if (!project) {
    return renderPostOgImage({
      kind: "CASE STUDY",
      slug,
      title: "Project Case Study",
      summary: "Selected software engineering, GIS, and infrastructure work.",
      kicker: "Javier Raut",
    });
  }

  return renderPostOgImage({
    kind: "CASE STUDY",
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    kicker: formatProjectCategory(project.category) || "Case study",
    date: format(new Date(project.publishedAt), "d MMM yyyy"),
    tags: project.techStack.slice(0, 3),
  });
}
