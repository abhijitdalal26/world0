import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  companyDescription,
  summary,
  features,
  change,
  bounds,
  type History,
} from "../src/profile";
import { hasStory, overview } from "../src/overview";
import type { World } from "../src/layout";
const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
test("Company profiles support every company and the six editorial examples", () => {
  for (const c of world.companies) {
    const copy = summary(c);
    assert.ok(copy.length > 15 && copy.length < 380, c.id);
    assert.doesNotMatch(copy, /undefined|\bnull\b/);
  }
  for (const id of ["NVDA", "ASML", "AMZN", "STRIPE", "KEP", "BAS.DE"])
    assert.match(features[id].source, /^https:\/\//);
});
test("Only compare consecutive years on a positive base and plot losses below zero", () => {
  assert.equal(change(2024, 2025, 20, 10), "−50%");
  assert.equal(change(2024, 2026, 20, 10), null);
  assert.equal(change(2024, 2025, -10, 20), null);
  assert.equal(change(2024, 2025, null, 20), null);
  assert.equal(change(2024, 2025, 10, 0), "−100%");
  assert.deepEqual(bounds([-10, 30, null]), [-10, 30]);
  assert.deepEqual(bounds([null, 0]), [0, 1]);
});
test("Verified annual series are ordered and exclude private listings", () => {
  const history: Record<string, History> = JSON.parse(
    readFileSync("public/history.json", "utf8"),
  );
  for (const [id, h] of Object.entries(history)) {
    const c = world.companies.find((x) => x.id === id);
    assert.ok(c && !c.private, id);
    assert.match(h.url, /^https:\/\/companiesmarketcap\.com\//);
    assert.ok(h.rows.length >= 2 && h.rows.length <= 6);
    for (const [i, row] of h.rows.entries()) {
      assert.ok(row[0] > (h.rows[i - 1]?.[0] ?? 2000));
      assert.ok(
        row.length === 4 && row.every((v) => v === null || Number.isFinite(v)),
      );
    }
  }
});

test("both profile views have published descriptions for every island", () => {
  const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
  const copy = {
    ...read("scripts/blurbs.json"),
    ...read("scripts/blurbs-manual.json"),
  };
  for (const company of world.companies) {
    const blurb = copy[company.id];
    const text = companyDescription({ ...company, blurb });
    if (blurb) {
      assert.ok(text.startsWith(blurb.intro), company.id);
      if (blurb.detail) assert.ok(text.includes(blurb.detail), company.id);
    } else {
      assert.ok(hasStory(company.id), company.id);
      assert.equal(text, overview(company).join(" "), company.id);
    }
    assert.doesNotMatch(text, /[{}]|undefined|\bnull\b/, company.id);
  }
});
