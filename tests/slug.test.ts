import test from "node:test";
import assert from "node:assert/strict";

import { resolvePostSlug, slugify } from "../src/lib/slug";

test("slugify normalizes titles to URL-safe slugs", () => {
  assert.equal(slugify("Employment, Coding, and Agentic Decay"), "employment-coding-and-agentic-decay");
  assert.equal(slugify("  Café & Résumé! "), "cafe-resume");
});

test("resolvePostSlug prefers explicit slug, then generated title, then fallback", () => {
  assert.equal(resolvePostSlug("custom-slug", "Some Title"), "custom-slug");
  assert.equal(resolvePostSlug("", "Employment, Coding, and Agentic Decay"), "employment-coding-and-agentic-decay");
  assert.equal(resolvePostSlug("   ", "Employment, Coding, and Agentic Decay"), "employment-coding-and-agentic-decay");
  assert.equal(resolvePostSlug("", "!!!", "existing-slug"), "existing-slug");
  assert.match(resolvePostSlug("", "!!!"), /^post-[a-z0-9]+$/);
});
