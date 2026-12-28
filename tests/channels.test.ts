import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";

test("surfing opens real channels without resizing the beaches or moving the atlas", () => {
  const atlas = mapIslands(JSON.parse(readFileSync("public/world.json", "utf8")));
  const centers = atlas.map(({ x, z }) => [x, z]);
  const ocean = surfIslands(atlas);
  assert.deepEqual(atlas.map(({ x, z }) => [x, z]), centers);
  assert.equal(ocean.length, atlas.length);
  for (const [k, i] of ocean.entries()) {
    assert.equal(i.points, atlas[k].points);
    assert.equal(i.r, atlas[k].r);
    assert.equal(i.outer, atlas[k].outer);
    for (let j = 0; j < k; j++) {
      const dx = i.x - ocean[j].x, dz = i.z - ocean[j].z;
      const ax = atlas[k].x - atlas[j].x, az = atlas[k].z - atlas[j].z;
      assert.ok(Math.abs(dx * az - dz * ax) < 1e-8);
      assert.ok(dx * ax + dz * az > 0);
      // Even the circumscribed circles leave room between neighbours.
      assert.ok(Math.hypot(dx, dz) - i.outer - ocean[j].outer > 2.5);
    }
  }
});
