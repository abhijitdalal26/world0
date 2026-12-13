import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Scene } from "three";
import { cloudField } from "../src/clouds";
import { layout, type World } from "../src/layout";
import { areasFor, campusUnits, describe } from "../src/campus";
import { facilities } from "../src/facilities";
import { category, exhibit } from "../src/exhibit";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("facility destinations resolve to finite models", () => {
  const seen = new Set<string>();
  for (const island of layout(companies, "value", true)) {
    const c = island.company;
    for (const name of facilities(c.id)) {
      const j = areasFor(c).indexOf(name);
      assert.ok(j >= 4, name);
      assert.equal(category(c, name), "Facility");
      assert.match(describe(c, j), /Illustrative layout/);
      if (seen.has(name)) continue;
      seen.add(name);
      const room = exhibit(island, j);
      room.update(1);
      room.g.traverse((obj) => {
        if (
          "geometry" in obj &&
          obj.geometry instanceof Object &&
          "attributes" in obj.geometry
        ) {
          const attrs = obj.geometry.attributes as {
            position: { array: Float32Array };
          };
          assert.ok(attrs.position.array.every(Number.isFinite));
        }
      });
    }
  }
  assert.ok(seen.size >= 13);
  assert.ok(facilities("AMZN").some((n) => n.startsWith("Data center")));
  assert.equal(facilities("ANT").length, 0);
});
test("campus scale preserves meaningful differences within a sector", () => {
  const sample = { ...companies[0], value: 1e12, people: 10000, revenue: 1e10 };
  assert.ok(
    campusUnits({ ...sample, value: 1e13, people: 100000, revenue: 1e11 }) >
      6 * campusUnits(sample),
  );
});
test("clouds only appear at distant zoom and stay sparse", () => {
  const scene = new Scene();
  const update = cloudField(scene, { value: 0 }, { value: 0 });
  const count = (span: number, hide = false) => {
    update(0, { x: 0, z: 0, yaw: 0, angle: 1, span }, [], hide);
    return scene.children.filter((o) => o.visible).length;
  };
  assert.equal(count(100), 0);
  assert.ok(count(200) > 0 && count(200) <= 8);
  assert.equal(count(200, true), 0);
});
