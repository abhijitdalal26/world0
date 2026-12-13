import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, area } from "../src/layout";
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
