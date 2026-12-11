import type { Metadata } from "next";

import PageHead from "@/components/PageHead";
import ProjectShowcase from "@/components/ProjectShowcase";
import SiteFooter from "@/components/SiteFooter";
import { getProjects, toProjectPreview } from "@/lib/projects";
import { createPageMetadata } from "@/lib/seo";

// Render against live DB on request (backed by 60s unstable_cache) so builds never bake empty HTML.
export const dynamic = "force-dynamic";

export const metadata: Metadata = createPageMetadata({
  title: "Projects",
  description: "Selected product, data, infrastructure, and operational software projects by Javier Raut.",
  path: "/projects",
});

export default async function ProjectsPage() {
  const projects = (await getProjects()).map(toProjectPreview);

  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <div>
      <PageHead
        title="Projects"
        lead="Case studies, shipped systems, and architecture notes."
        meta={`${pad(projects.length)} ${projects.length === 1 ? "project" : "projects"} · Newest first`}
      />

      <section className="page-body">
        <div className="site-shell">
          <ProjectShowcase initialProjects={projects} loadImmediately />
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
