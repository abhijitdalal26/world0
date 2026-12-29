import { den, dens, worldPoint } from "../src/surf/krakenPath";
import { mapBounds } from "../src/navigation";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";

test("surfing opens real channels without resizing the beaches or moving the atlas", () => {
  const atlas = mapIslands(
    JSON.parse(readFileSync("public/world.json", "utf8")),
  );
  const centers = atlas.map(({ x, z }) => [x, z]);
  const ocean = surfIslands(atlas);
  assert.deepEqual(
    atlas.map(({ x, z }) => [x, z]),
    centers,
  );
  assert.equal(ocean.length, atlas.length);
  for (const [k, i] of ocean.entries()) {
    assert.equal(i.points, atlas[k].points);
    assert.equal(i.r, atlas[k].r);
    assert.equal(i.outer, atlas[k].outer);
    for (let j = 0; j < k; j++) {
      const dx = i.x - ocean[j].x,
        dz = i.z - ocean[j].z;
      const ax = atlas[k].x - atlas[j].x,
        az = atlas[k].z - atlas[j].z;
      assert.ok(Math.abs(dx * az - dz * ax) < 1e-8);
      assert.ok(dx * ax + dz * az > 0);
      // Even the circumscribed circles leave room between neighbours.
      assert.ok(Math.hypot(dx, dz) - i.outer - ocean[j].outer > 4.5);
    }
  }
});

test("the Kraken stays offshore with a clear approach from Apple Island", () => {
  const ocean = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
  const bounds = mapBounds(ocean);
  for (const site of dens) {
    assert.ok(site.x - 26 > bounds.minX && site.x + 26 < bounds.maxX);
    assert.ok(site.z - 26 > bounds.minZ && site.z + 26 < bounds.maxZ);
    for (const i of ocean) {
      assert.ok(Math.hypot(i.x - site.x, i.z - site.z) - i.outer > 60, i.company.id);
    }
  }
  const apple = ocean.find((i) => i.company.id === "AAPL")!;
  const entry = worldPoint(0, 19);
  assert.ok(entry.x < den.x && entry.x > apple.x + apple.outer);
  for (const i of ocean) {
    const x = Math.max(apple.x + apple.outer + 1, Math.min(entry.x, i.x));
    assert.ok(Math.hypot(i.x - x, i.z - entry.z) > i.outer, i.company.id);
  }
});
