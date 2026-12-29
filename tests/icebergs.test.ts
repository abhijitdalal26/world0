import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { InstancedMesh, Matrix4, Vector3 } from "three";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { dens } from "../src/surf/krakenPath";
import { icebergs } from "../src/surf/icebergs";
import { riderScale as unit } from "../src/surf/mapWater";
import { newRide } from "../src/surf/ride";
import { polarWeight } from "../src/surf/polar";

const islands = surfIslands(
  mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
);

test("ice stays offshore in the north with room to launch and all dens clear", () => {
  const ice = icebergs(islands);
  const matrix = new Matrix4(),
    pos = new Vector3(),
    size = new Vector3();
  const seen = new Set<string>();
  assert.ok(ice.group.children.length <= 4);
  ice.update(-36.5, -570, 0);
  assert.ok(ice.group.visible);
  for (let z = -591; z <= -570; z += 0.25)
    assert.ok(ice.clearance(-36.5, z) > 2);
  for (let x = -415; x <= 295; x += 40)
    for (let z = -600; z <= -450; z += 40) {
      ice.update(x, z, 0);
      if (!ice.group.visible) continue;
      for (const batch of ice.group.children as InstancedMesh[])
        for (let j = 0; j < batch.count; j++) {
          batch.getMatrixAt(j, matrix);
          pos.setFromMatrixPosition(matrix);
          size.setFromMatrixScale(matrix);
          const key = pos.toArray().join();
          if (seen.has(key)) continue;
          seen.add(key);
          assert.ok(polarWeight(pos.x,pos.z) >= 0.49);
          assert.ok(ice.clearance(pos.x, pos.z) < 0);
          for (const d of dens)
            assert.ok(Math.hypot(d.x - pos.x, d.z - pos.z) > 37 + size.x);
          for (const i of islands)
            assert.ok(
              Math.hypot(i.x - pos.x, i.z - pos.z) > i.outer + 1 + size.x,
              i.company.id,
            );
        }
    }
  assert.ok(seen.size > 20);
  ice.update(0, 0, 0);
  assert.equal(ice.group.visible, false);
});

test("ice follows the surface without shifting its footprint or rebuilding the mesh", () => {
  let sea = 0;
  const ice = icebergs(islands, () => sea);
  const matrix = new Matrix4();
  ice.update(-36.5, -570, 1);
  const before = ice.group.children.map((child) => {
    const batch = child as InstancedMesh;
    assert.ok(batch.count > 0);
    batch.getMatrixAt(0, matrix);
    assert.ok(batch.geometry.attributes.position.array.every(Number.isFinite));
    return {
      geometry: batch.geometry,
      pos: new Vector3().setFromMatrixPosition(matrix),
    };
  });
  sea = 1;
  ice.update(-36.5, -570, 1);
  ice.group.children.forEach((child, i) => {
    const batch = child as InstancedMesh;
    batch.getMatrixAt(0, matrix);
    const now = new Vector3().setFromMatrixPosition(matrix);
    assert.equal(batch.geometry, before[i].geometry);
    assert.equal(now.x, before[i].pos.x);
    assert.equal(now.z, before[i].pos.z);
    assert.ok(now.y - before[i].pos.y > 0.1);
  });
});

test("a glancing contact redirects the board and a jump clears the lower floes", () => {
  const ice = icebergs(islands);
  const rider = newRide(-29 / unit, -590.1 / unit, Math.PI - 0.6);
  rider.speed = 12;
  assert.ok(ice.collide(rider));
  assert.ok(rider.speed < 12 && rider.speed > 5);
  assert.ok(Math.cos(rider.heading) > 0);
  assert.equal(ice.collide(rider), false);
  const jump = newRide(-32 / unit, -582 / unit, 0);
  jump.air = 2;
  assert.equal(ice.collide(jump), false);
  jump.air = 0;
  assert.ok(ice.collide(jump));
  assert.ok(ice.clearance(jump.x * unit, jump.z * unit) > 0);
});
