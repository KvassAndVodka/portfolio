import type { Metadata } from "next";

import NotesIndex from "@/components/NotesIndex";
import PageHead from "@/components/PageHead";
import SiteFooter from "@/components/SiteFooter";
import { getPosts, toPostPreview } from "@/lib/posts";
import { createPageMetadata } from "@/lib/seo";

// Render against live DB on request (backed by 60s unstable_cache) so builds never bake empty HTML.
export const dynamic = "force-dynamic";

export const metadata: Metadata = createPageMetadata({
  title: "Notes",
  description: "Technical notes on software engineering, data systems, infrastructure, and active projects by Javier Raut.",
  path: "/notes",
});

export default async function NotesPage() {
  const notes = await getPosts();

  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <div>
      <PageHead
        title="Notes"
        lead="Engineering write-ups, infra notes, and postmortems."
        meta={`${pad(notes.length)} ${notes.length === 1 ? "entry" : "entries"} · Newest first`}
      />

      <section className="page-body">
        <div className="site-shell">
          <NotesIndex initialNotes={notes.map(toPostPreview)} />
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
