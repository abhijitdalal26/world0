import test from "node:test";
import assert from "node:assert/strict";
import { sourceGroup } from "../src/traffic";
import { empty, aggregate, parse } from "../counter/metrics.js";

test("source categories discard URLs, personal tags and lookalike domains", () => {
  assert.equal(sourceGroup("https://t.co/private?u=personal", null), "X");
  assert.equal(sourceGroup("https://notx.com/", null), "Other");
  assert.equal(sourceGroup("", "private@email.invalid"), "Direct or unknown");
  assert.equal(sourceGroup("", "x"), "X");
  assert.equal(sourceGroup("https://www.linkedin.com/a", null), "LinkedIn");
});
const hour = "2026-12-14T00";
const read = (obj: unknown) => parse(JSON.stringify(obj), hour, "IN");
test("one month, independent totals and no navigation histories", () => {
  const s = empty();
  for (const first of [true, false, null])
    aggregate(s, read({ first, source: "X" }));
  aggregate(s, parse("", hour, "IN"));
  aggregate(s, read({ seconds: 22, islands: { NVDA: 2 }, month: "2026-12" }));
  assert.deepEqual(s, {
    hours: { [hour]: 4 },
    sources: { X: 3 },
    countries: { India: 3 },
    islands: { NVDA: 2 },
    tracked: 3,
    eligible: 2,
    unique: 1,
    seconds: 22,
  });
});
test("reject extra fields, free text, unlisted islands, stale and invalid counts", () => {
  for (const bad of [
    { first: true, source: "X", id: "private" },
    { first: false, source: "https://x.com/a" },
    { seconds: 15, islands: { bad: 1 }, month: "2026-12" },
    { seconds: 4, islands: { NVDA: -1 }, month: "2026-12" },
    { seconds: 4, islands: {}, month: "2000-01" },
  ])
    assert.equal(read(bad), undefined);
});
