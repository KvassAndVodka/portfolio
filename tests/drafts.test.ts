import test from "node:test";
import assert from "node:assert/strict";

import { isValidDraftToken, parseDraftInput } from "../src/lib/drafts";

test("isValidDraftToken verifies bearer token with timing-safe match", () => {
  assert.equal(isValidDraftToken("Bearer secret-token", "secret-token"), true);
  assert.equal(isValidDraftToken("Bearer wrong-token", "secret-token"), false);
  assert.equal(isValidDraftToken("Basic secret-token", "secret-token"), false);
  assert.equal(isValidDraftToken(null, "secret-token"), false);
  assert.equal(isValidDraftToken("Bearer secret-token", undefined), false);
});

test("parseDraftInput accepts note drafts with optional slug, category, and tags", () => {
  const note = parseDraftInput({
    title: "Field Notes",
    summary: "Short summary.",
    content: "Body text.",
    slug: "field-notes",
    category: "engineering",
    tags: ["gis", "GIS", "nextjs"],
  });

  assert.deepEqual(note, {
    type: "BLOG",
    title: "Field Notes",
    summary: "Short summary.",
    content: "Body text.",
    slug: "field-notes",
    category: "engineering",
    tags: ["gis", "nextjs"],
  });
});

test("parseDraftInput accepts project drafts and rejects invalid fields", () => {
  const project = parseDraftInput({
    type: "PROJECT",
    title: "Map Platform",
    summary: "A mapping platform.",
    content: "Case study body.",
    category: "Web Platform",
    tags: ["gis", "infra"],
    techStack: ["Next.js", "MapLibre GL"],
    githubUrl: "https://github.com/example/repo",
  });

  assert.deepEqual(project, {
    type: "PROJECT",
    title: "Map Platform",
    summary: "A mapping platform.",
    content: "Case study body.",
    category: "Web Platform",
    tags: ["gis", "infra"],
    techStack: ["Next.js", "MapLibre GL"],
    githubUrl: "https://github.com/example/repo",
  });

  assert.equal(parseDraftInput({ ...project, techStack: ["ok", ""] }), null);
  assert.equal(parseDraftInput({ ...project, githubUrl: "http://insecure.example.com" }), null);
  assert.equal(parseDraftInput({ title: "", summary: "ok", content: "ok" }), null);
});
