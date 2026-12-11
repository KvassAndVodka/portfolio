import assert from "node:assert/strict";
import test from "node:test";

import { cellOf, peakWeek, radiusOf } from "@/components/GitActivityBand";
import { computePrivateCount } from "@/lib/gitActivity";
import activity from "@/lib/gitActivity.json";

test("days fill weeks top to bottom, starting on the first day's weekday", () => {
  // The year starts on a Saturday (6): day 0 is the last row of week 0, day 1 opens week 1.
  assert.deepEqual(cellOf(0, 6), { column: 0, row: 6 });
  assert.deepEqual(cellOf(1, 6), { column: 1, row: 0 });
  assert.deepEqual(cellOf(364, 0), { column: 52, row: 0 });
});

test("empty days are specks and the busiest day gets the largest dot", () => {
  assert.equal(radiusOf(0, 101), 0.9);
  assert.ok(radiusOf(1, 101) > radiusOf(0, 101));
  assert.equal(radiusOf(101, 101), 4.4);
});

test("the snapshot is a whole year whose days add up to its total", () => {
  assert.ok(activity.counts.length >= 365);
  assert.equal(activity.counts.reduce((sum, count) => sum + count, 0), activity.total);
  assert.ok(activity.privatePrs <= activity.mergedPrs && activity.privateCount <= activity.total);
});

test("peakWeek finds the highest-volume week and its starting month", () => {
  // 2026-10-02 is Friday: Fri+Sat = 3, next Sun–Sat = 10+20 = 30.
  assert.deepEqual(peakWeek([1, 2, 10, 20, 0, 0, 0, 0], "2026-10-02"), { total: 30, month: "Oct 2026" });
  const livePeak = peakWeek(activity.counts, activity.start);
  assert.ok(livePeak.total >= Math.max(...activity.counts));
  assert.match(livePeak.month, /^[A-Z][a-z]{2,3} \d{4}$/);
});

test("computePrivateCount derives private count from total minus public contributions", () => {
  // read:user-only token: restrictedContributionsCount is 0 and only public repos are listed.
  assert.equal(
    computePrivateCount(1729, {
      restrictedContributionsCount: 0,
      commitContributionsByRepository: [{ repository: { isPrivate: false }, contributions: { totalCount: 241 } }],
      pullRequestContributionsByRepository: [{ repository: { isPrivate: false }, contributions: { totalCount: 80 } }],
      issueContributionsByRepository: [{ repository: { isPrivate: false }, contributions: { totalCount: 211 } }],
      pullRequestReviewContributionsByRepository: [{ repository: { isPrivate: false }, contributions: { totalCount: 1 } }],
      repositoryContributions: { nodes: [{ repository: { isPrivate: false } }, { repository: { isPrivate: false } }] },
    }),
    1729 - (241 + 80 + 211 + 1 + 2),
  );

  // repo-scoped token: private repo entries are ignored when summing publicCount.
  assert.equal(
    computePrivateCount(500, {
      restrictedContributionsCount: 300,
      commitContributionsByRepository: [
        { repository: { isPrivate: false }, contributions: { totalCount: 150 } },
        { repository: { isPrivate: true }, contributions: { totalCount: 250 } },
      ],
      pullRequestContributionsByRepository: [
        { repository: { isPrivate: false }, contributions: { totalCount: 50 } },
        { repository: { isPrivate: true }, contributions: { totalCount: 50 } },
      ],
    }),
    300,
  );
});
