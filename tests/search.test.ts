import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { destinations } from "../src/search";
import { people } from "../src/people";
import { teamFor } from "../src/team";
import type { World } from "../src/layout";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
const find = (q: string) => destinations(companies, q, "value");
test("names and X handles open the right individual on every island", () => {
  for (const { id } of companies) {
    const check = (p: { name: string; x?: string }, profile: object) => {
      for (const query of [
        p.name,
        ...(p.x ? ["@" + p.x.toUpperCase(), p.x] : []),
      ]) {
        const hit = find(query).find(
          (h) => h.company.id === id && h.label === p.name,
        );
        assert.deepEqual(hit?.profile, profile, query);
      }
    };
    people[id]?.forEach((p, index) => check(p, { kind: "leader", index }));
    for (const p of teamFor(id)) check(p, { kind: "employee", handle: p.x });
  }
  assert.equal(find("@bch")[0].label, "Boris Cherny");
  assert.equal(find("Cherny")[0].company.id, "ANT");
  assert.equal(find("@elonmusk").length, 2);
  assert.equal(find("@").length, 0);
});
test("exact names and tickers open islands", () => {
  for (const query of ["Apple", " AAPL ", "NVDA", "Amazon", "SpaceX", "BMW"])
    assert.equal(find(query)[0].district, -1, query);
});
test("destinations accept place names and qualified queries", () => {
  for (const [q, id, area] of [
    ["apple  park", "AAPL", 3],
    ["AWS", "AMZN", 1],
    ["SpaceX launch pad", "SPCX", 2],
    ["Blue Origin Launch pad", "BLUEORIGIN", 2],
    ["Santa Clara HQ", "NVDA", 3],
    ["ChatGPT", "OPENAI", 0],
  ] as const) {
    const hit = find(q)[0];
    assert.equal(hit.company.id, id);
    assert.equal(hit.district, area);
  }
  assert.equal(find("launch pad").length, 2);
  assert.equal(find("missinglocationxyz").length, 0);
});
