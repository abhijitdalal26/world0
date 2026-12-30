import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { newRide, surface } from "../src/surf/ride";
import { seaLandmarks } from "../src/surf/seaLandmarks";
import { columns, falls, sink, wildCoasts } from "../src/surf/wildCoasts";
import { inTideLane } from "../src/surf/tides";

const unit = 0.32;
test("wild coast approaches stay open and clear of other encounters", () => {
  const scene = seaLandmarks(new Group());
  for (const site of wildCoasts) {
    const r = newRide(site.x / unit, site.z / unit, 0);
    for (let dz = 0; dz <= 36; dz += 0.25) {
      const z = site.z + dz;
      assert.ok(inTideLane(site.x, z), site.name);
      scene.draw(site.x, z, dz, false, 0);
      r.z = z / unit;
      scene.steerClear(r, unit);
      assert.ok(
        Math.hypot(r.x * unit - site.x, r.z * unit - z) < 0.001,
        site.name,
      );
    }
  }
});

test("reef and lagoon contact slopes follow the sheltered sea", () => {
  const d = 0.0001;
  for (const site of [falls, sink])
    for (const offset of [-15, -8, -2, 0, 5, 12, 16]) {
      const x = (site.x + offset) / unit,
        z = (site.z + 18 + offset * 0.34) / unit;
      const s = surface(x, z, 4);
      const h = (a: number, b: number) => surface(a, b, 4).height;
      assert.ok(
        Math.abs((h(x + d, z) - h(x - d, z)) / (2 * d) - s.dx) < 0.00005,
      );
      assert.ok(
        Math.abs((h(x, z + d) - h(x, z - d)) / (2 * d) - s.dz) < 0.00005,
      );
    }
});
test("the outermost basalt row deflects a board approaching from open water", () => {
  const scene = seaLandmarks(new Group());
  scene.draw(columns.x, columns.z, 0, false, 0);
  for (const side of [-1, 1]) {
    const x = columns.x + side * (4.65 + 3 * 1.02);
    const z = columns.z + 4 + 0.58;
    const r = newRide((x + side * 0.4) / unit, z / unit, 0);
    scene.steerClear(r, unit);
    assert.ok((r.x * unit - x) * side > 0.69);
  }
});
