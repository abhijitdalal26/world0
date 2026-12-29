import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as T from "three";
import { mapIslands, siteUnit } from "../src/layout";
import { mapBounds } from "../src/navigation";
import { facing, ground, turn } from "../src/terrain";
import { surfIslands } from "../src/surf/channels";
import { polarWeight } from "../src/surf/polar";
import { polarTerrain } from "../src/surf/polarTerrain";
import { streetWalk } from "../src/surf/streetWalk";

const islands = surfIslands(
  mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
);
const terrain = polarTerrain(islands);
terrain.updateMatrixWorld();

test("the northern skyline remains beyond navigable water and does not alter southern islands", () => {
  const ice = terrain.getObjectByName("glacier")!;
  const bounds = new T.Box3().setFromObject(ice);
  assert.ok(bounds.max.z < mapBounds(islands).minZ - 5);
  assert.ok(bounds.max.y > 10);
  assert.deepEqual(
    terrain.children.map((m) => m.name),
    ["glacier", "polar:XOM"],
  );
  for (const island of islands) {
    for (const [x, z] of island.points) {
      assert.equal(
        polarWeight(island.x + x, island.z + z),
        island.company.id === "XOM" ? 1 : 0,
        island.company.id,
      );
    }
  }
  assert.equal(
    polarTerrain(islands.filter((i) => i.z > -451)).children.length,
    0,
  );
});

test("snowy ridges and pines leave the central street grid clear in a single mesh per island", () => {
  let faces = 0;
  for (const mesh of terrain.children as T.Mesh[]) {
    faces += mesh.geometry.index!.count / 3;
    if (mesh.name === "glacier") continue;
    const points = mesh.geometry.getAttribute("position");
    for (let k = 0; k < points.count; k++) {
      assert.ok(
        Math.abs(points.getX(k)) > 2.7 || Math.abs(points.getZ(k)) > 2.6,
        mesh.name,
      );
    }
  }
  assert.ok(faces < 110000);
});

test("walking cannot cross the rotated XOM ridge or step onto its summit", () => {
  const i = islands.find((i) => i.company.id === "XOM")!;
  const ridge = terrain.getObjectByName("polar:XOM")!;
  const empty = new T.Group();
  const walk = streetWalk(
    () => empty,
    () => ridge,
  );
  const unit = siteUnit(i);
  const [x, z] = turn([0, -2.56 * unit], facing(i));
  const [dx, dz] = turn([0, -0.92 * unit], facing(i));
  const y = ground * unit;
  assert.ok(
    walk.move(i, i.x + x, y, i.z + z, dx, dz).length() < 0.92 * unit - 0.0001,
  );
  assert.equal(walk.floor(i, i.x + x + dx, y, i.z + z + dz), y);
});
