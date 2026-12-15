import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listing, coreSession, seriesFor, mapLink } from "../src/market";
import { marginStory } from "../src/profile";
import type { World } from "../src/layout";

test("US session includes daylight saving, weekends, holidays and early closes", () => {
  const open = (d: string) => coreSession("NASDAQ:NVDA", new Date(d + "Z"));
  assert.equal(open("2026-12-15T14:29"), false);
  assert.equal(open("2026-12-15T14:30"), true);
  assert.equal(open("2026-12-15T21:00"), false);
  assert.equal(open("2026-07-06T13:30"), true);
  assert.equal(open("2026-07-03T15:00"), false);
  assert.equal(open("2026-12-24T18:00"), false);
  assert.equal(open("2026-12-19T15:00"), false);
  assert.equal(coreSession("XETR:BAS", new Date()), null);
});
test("Exchange symbols and maps preserve punctuation", () => {
  const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
  for (const c of world.companies.filter((c) => !c.private))
    assert.ok(listing(c.id), c.id);
  assert.equal(listing("NVDA"), "NASDAQ:NVDA");
  assert.equal(listing("005930.KS"), "KRX:005930");
  assert.equal(listing("BRK-B"), "NYSE:BRK.B");
  assert.equal(listing("0941.HK"), "HKEX:941");
  assert.equal(
    new URL(mapLink("M&M", "Mumbai, India")).searchParams.get("query"),
    "M&M headquarters, Mumbai, India",
  );
});
test("Price series ends with the snapshot and excludes duplicates and future dates", () => {
  assert.deepEqual(
    seriesFor(
      [
        ["2020-05-31", 2],
        ["2026-04-30", 5],
        ["2026-05-12", 9],
        ["2026-05-15", 12],
      ],
      6,
      10,
      "2026-05-12T12:00:00Z",
    ),
    [
      ["2026-04-30", 5],
      ["2026-05-12", 10],
    ],
  );
});
test("Margin explanation handles losses and missing years", () => {
  const base = { checked: "", url: "" };
  assert.match(
    marginStory({
      ...base,
      rows: [
        [2024, 10, -1, null],
        [2025, 20, 3, null],
      ],
    })!,
    /loss.*profit/,
  );
  assert.equal(
    marginStory({
      ...base,
      rows: [
        [2024, 10, null, null],
        [2025, 20, 3, null],
      ],
    }),
    null,
  );
  assert.equal(
    marginStory({
      ...base,
      rows: [
        [2022, 10, 1, null],
        [2025, 20, 3, null],
      ],
    }),
    null,
  );
});
