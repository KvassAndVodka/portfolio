import test from "node:test";
import assert from "node:assert/strict";

import { resolvePostDates } from "../src/lib/post-dates";

const baseContent = {
  title: "Original Title",
  slug: "original-title",
  summary: "A concise summary.",
  content: "Body text.",
  category: "engineering",
  tags: ["gis", "nextjs"],
  techStack: ["Next.js", "PostgreSQL"],
  thumbnail: null,
  githubUrl: null,
  demoUrl: null,
  projectUrl: null,
  outcome: null,
};

test("publishing a draft sets publishedAt to now and keeps editedAt null", () => {
  const created = new Date("2026-12-01T00:00:00.000Z");
  const now = new Date("2026-12-10T12:00:00.000Z");

  const result = resolvePostDates({
    existing: { ...baseContent, status: "DRAFT", publishedAt: created, editedAt: null },
    next: { ...baseContent, status: "PUBLISHED" },
    now,
  });

  assert.equal(result.publishedAt.getTime(), now.getTime());
  assert.equal(result.editedAt, null);
});

test("editing a published post updates editedAt and preserves publishedAt", () => {
  const published = new Date("2026-12-01T00:00:00.000Z");
  const now = new Date("2026-12-14T08:00:00.000Z");

  const result = resolvePostDates({
    existing: { ...baseContent, status: "PUBLISHED", publishedAt: published, editedAt: null },
    next: { ...baseContent, status: "PUBLISHED", tags: ["gis", "nextjs", "infra"] },
    now,
  });

  assert.equal(result.publishedAt.getTime(), published.getTime());
  assert.equal(result.editedAt?.getTime(), now.getTime());
});

test("saving a published post without content changes preserves editedAt", () => {
  const published = new Date("2026-12-01T00:00:00.000Z");
  const previousEdit = new Date("2026-12-05T00:00:00.000Z");
  const now = new Date("2026-12-14T08:00:00.000Z");

  const result = resolvePostDates({
    existing: { ...baseContent, status: "PUBLISHED", publishedAt: published, editedAt: previousEdit },
    next: { ...baseContent, status: "PUBLISHED", category: "engineering", thumbnail: "" },
    now,
  });

  assert.equal(result.publishedAt.getTime(), published.getTime());
  assert.equal(result.editedAt?.getTime(), previousEdit.getTime());
});

test("scheduling a post updates publishedAt to scheduledFor and preserves editedAt", () => {
  const published = new Date("2026-12-01T00:00:00.000Z");
  const scheduled = "2026-12-20T09:30";

  const result = resolvePostDates({
    existing: { ...baseContent, status: "DRAFT", publishedAt: published, editedAt: null },
    next: { ...baseContent, status: "SCHEDULED" },
    scheduledFor: scheduled,
  });

  assert.equal(result.publishedAt.getTime(), new Date(scheduled).getTime());
  assert.equal(result.editedAt, null);
});
