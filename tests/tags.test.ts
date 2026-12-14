import test from "node:test";
import assert from "node:assert/strict";

import { parseTags, serializeTags } from "../src/lib/tags";

test("parseTags normalizes comma-separated and array inputs", () => {
  assert.deepEqual(parseTags("gis, nextjs ,  infra "), ["gis", "nextjs", "infra"]);
  assert.deepEqual(parseTags(["gis, nextjs", "infra"]), ["gis", "nextjs", "infra"]);
  assert.deepEqual(parseTags("  data   systems ,  "), ["data systems"]);
});

test("parseTags deduplicates case-insensitively and preserves first casing", () => {
  assert.deepEqual(
    parseTags(["GIS", "gis", "Next.js", "next.js", "PostgreSQL"]),
    ["GIS", "Next.js", "PostgreSQL"],
  );
});

test("parseTags handles empty inputs and enforces length and count bounds", () => {
  assert.deepEqual(parseTags(null), []);
  assert.deepEqual(parseTags(undefined), []);
  assert.deepEqual(parseTags(" , , "), []);

  const longTag = "a".repeat(55);
  assert.deepEqual(parseTags(longTag), ["a".repeat(40)]);

  const manyTags = Array.from({ length: 16 }, (_, index) => `tag-${index + 1}`);
  assert.equal(parseTags(manyTags).length, 12);
});

test("serializeTags joins normalized tags with comma and space", () => {
  assert.equal(serializeTags(["gis", "nextjs", "infra"]), "gis, nextjs, infra");
  assert.equal(serializeTags([]), "");
});
