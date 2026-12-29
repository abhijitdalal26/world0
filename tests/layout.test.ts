import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, area, mapIslands, mapPositions, type World } from "../src/layout";
const { companies } = JSON.parse(readFileSync("public/world.json", "utf8"));
for (const metric of ["revenue", "value", "people"] as const) {
  test("normalized nonintersecting islands " + metric, () => {
    const world = layout(companies, metric);
    assert.equal(
      world.length,
      companies.filter((c: any) => c[metric] > 0).length,
    );
    const unit = area(world[0].points) / world[0].company[metric];
    for (const [i, a] of world.entries()) {
      assert.ok(
        Math.abs(area(a.points) / a.company[metric] / unit - 1) < 0.0001,
      );
      for (const b of world.slice(i + 1))
        assert.ok(
          Math.hypot(a.x - b.x, a.z - b.z) > a.outer + b.outer,
          a.company.id + " vs " + b.company.id,
        );
    }
  });
}

import { campusUnits, areasFor } from "../src/campus";
test("Campus land and districts", () => {
  const islands = layout(companies, "value", true);
  assert.equal(islands.length, companies.length);
  for (const [k, i] of islands.entries()) {
    assert.ok(areasFor(i.company).length>4);
    assert.ok(
      Math.abs(area(i.points) / (Math.PI * 4.2 ** 2) - campusUnits(i.company)) <
        0.0001,
    );
    for (const other of islands.slice(k + 1))
      assert.ok(
        Math.hypot(i.x - other.x, i.z - other.z) > i.outer + other.outer,
      );
  }
});

test("production map reproduces every island and shoreline after a JSON round trip", () => {
  const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
  const original = mapIslands(world);
  world.mapLayout = {
    hintCount: 0,
    positions: mapPositions(original),
  };
  const restored = mapIslands(JSON.parse(JSON.stringify(world)));
  assert.deepEqual(restored, original);
  assert.equal(restored[0].points, restored[0].points);
});

test("financial refresh preserves authored geometry while using current company data", () => {
  const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
  const before = mapIslands(world);
  // A valuation re-ranking or workforce change must not shift the ocean.
  const revised: World = {
    ...world,
    mapLayout: undefined,
    companies: [...world.companies].reverse().map((company, index) => ({
      ...company,
      value: company.value * (index % 2 ? 0.1 : 10),
      people: company.people == null ? null : company.people * 2,
      revenue: company.revenue == null ? null : company.revenue * 3,
    })),
  };
  const after = mapIslands(revised);
  assert.deepEqual(mapPositions(after), mapPositions(before));
  assert.deepEqual(after.map(i => i.points), before.map(i => i.points));
  const current = new Map(revised.companies.map(c => [c.id, c]));
  for (const island of after) assert.equal(island.company, current.get(island.company.id));
});

test("catalog changes cannot silently drop islands or leave undefined companies", () => {
  const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
  assert.throws(() => mapIslands({ ...world, mapLayout: undefined,
    companies: world.companies.slice(1) }), /repin the map/);
  assert.throws(() => mapIslands({ ...world, mapLayout: undefined,
    companies: [...world.companies, { ...world.companies[0], id: "NEW-ID" }] }), /repin the map/);
});
