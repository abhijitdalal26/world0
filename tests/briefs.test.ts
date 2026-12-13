import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const facts = read("scripts/company-facts.json");

test("company history has a source and a record for every island", () => {
  for (const { id } of read("public/world.json").companies) {
    const item = facts[id];
    assert.ok(item, id);
    if (item.founders) assert.match(item.history || item.wiki, /^https:\/\//, id);
    if (item.year) assert.match(item.year, /^\d{4}$/, id);
  }
  assert.match(facts.AAPL.founders, /Steve Wozniak/);
  assert.match(facts.AMZN.founders, /Jeff Bezos/);
});

test("annual revenue segments reconcile in the reporting currency", () => {
  assert.ok(facts.AAPL.annual.parts.length > 1);
  for (const id in facts) {
    const r = facts[id].annual;
    if (!r) continue;
    assert.match(r.url, /^https:\/\/stockanalysis\.com\//, id);
    assert.match(r.currency, /^[A-Z]{3}$/, id);
    assert.match(r.period, /^FY 20\d\d$/, id);
    assert.ok(r.total > 0, id);
    if (!r.parts) continue;
    const sum = r.parts.reduce((n: number, [, v]: [string, number]) => n + v, 0);
    assert.ok(Math.abs(sum - r.total) <= Math.max(r.parts.length * 0.5, r.total * 0.0003), id);
  }
});
