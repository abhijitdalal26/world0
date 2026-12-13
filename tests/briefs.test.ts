import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const facts = read("scripts/company-facts.json");

test("company history has a source and a record for every island", () => {
  for (const { id } of read("public/world.json").companies) {
    const item = facts[id];
    assert.ok(item, id);
    if (item.founders)
      assert.match(item.history || item.wiki, /^https:\/\//, id);
    if (item.year) assert.match(item.year, /^\d{4}$/, id);
  }
  assert.match(facts.AAPL.founders, /Steve Wozniak/);
  assert.match(facts.AMZN.founders, /Jeff Bezos/);
});

test("financial details stay on external sites", () => {
  for (const { id, source } of read("public/world.json").companies) {
    assert.match(source, /^https:\/\//, id);
    assert.equal(facts[id].annual, undefined, id);
  }
});
