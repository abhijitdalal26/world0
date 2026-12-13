import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { match } from "../src/layout";

test("search aliases and valuation scope", () => {
  const { companies } = JSON.parse(readFileSync("public/world.json", "utf8"));
  const find = (id: string) => companies.find((c: any) => c.id === id);
  assert.ok(match(find("GOOG"), "DeepMind"));
  assert.ok(match(find("GOOG"), "youtube"));
  assert.ok(match(find("OPENAI"), "ChatGPT"));
  assert.equal(find("OPENAI").people, null);
  assert.equal(find("STRIPE").sector, "Startups");
  assert.equal(find("OPENAI").sector, "AI labs");
  for (const c of companies) {
    assert.ok(c.source.startsWith("https://"));
    assert.ok(readFileSync("public/marks/" + c.id + ".png").length > 40);
  }
});
test("independent universe and supply chain integrity", () => {
  const world = JSON.parse(readFileSync("public/world.json", "utf8"));
  const ids = new Set(world.companies.map((c: any) => c.id));
  assert.ok(ids.size > 385);
  assert.equal(world.companies.length, ids.size);
  assert.ok(world.routes.length >= 15);
  for (const c of world.companies) {
    if (c.private)
      assert.ok(c.value >= 10e9 && c.source && c.date && c.revenue === null);
    else
      assert.ok(
        c.revenue > 0 &&
          (c.people > 0 || c.people === null) &&
          c.value > 0 &&
          (Number.isFinite(c.earnings) || c.earnings == null),
        c.id,
      );
    assert.ok(c.divisions.length > 0 && c.products.length > 0);
  }
  for (const r of world.routes)
    assert.ok(ids.has(r.from) && ids.has(r.to) && r.url.startsWith("https://"));
  assert.ok(world.companies.some((c: any) => c.divisions.includes("YouTube")));
});
