import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { readFileSync } from "node:fs";
import { mapIslands, siteUnit } from "../src/layout";
import { facing, turn } from "../src/terrain";
import { shorePlants, strandSites } from "../src/surf/shorePlants";
import { beachPalms, palmSites } from "../src/surf/beachPalms";
import { shoreFraction, shoreHeight } from "../src/surf/mapRider";

const islands = mapIslands(
  JSON.parse(readFileSync("public/world.json", "utf8")),
);

test("palm roots follow the sand contour and leave each wharf clear", () => {
  for (const i of islands) {
    const unit = siteUnit(i);
    const sites = palmSites(i);
    if (unit < 0.4) assert.equal(sites.length, 0);
    for (const tree of sites) {
      const { x, y, z } = new Vector3().setFromMatrixPosition(tree);
      const f = shoreFraction(i, x, z);
      assert.ok(f > 0.933 && f < 0.989, i.company.id);
      assert.ok(Math.abs(shoreHeight(f) * unit - y) < 1e-8, i.company.id);
      const [u, v] = turn([(x - i.x) / unit, (z - i.z) / unit], -facing(i));
      assert.ok(v <= 0 || Math.abs(u) > 1, i.company.id);
    }
  }
});

test("returning to a surf channel restores the same palms in one batch", () => {
  const i = islands.find((i) => i.company.id === "META")!;
  const { mesh, update } = beachPalms();
  assert.equal(mesh.visible, false);
  const nearby = [i];
  update(nearby, i.x, i.z, 0);
  assert.ok(mesh.visible && mesh.count > 0);
  const original = mesh.instanceMatrix.array.slice();
  const version = mesh.instanceMatrix.version;
  update(nearby, i.x + 0.2, i.z, 0.1);
  assert.equal(mesh.instanceMatrix.version, version);
  update([i], i.x + 100, i.z, 1);
  assert.equal(mesh.count, 0);
  assert.equal(mesh.visible, false);
  update([i], i.x, i.z, 2);
  assert.equal(mesh.count, palmSites(i).length);
  assert.deepEqual(mesh.instanceMatrix.array, original);
  assert.equal(mesh.instanceMatrix.version, version + 2);
});

test("strand clusters follow the bank with their stones facing the beach and leave wharves open", () => {
  for (const i of islands) {
    const sites = strandSites(i);
    const unit = siteUnit(i);
    if (unit < 0.4) assert.equal(sites.length, 0);
    for (const patch of sites) {
      const { x, y, z } = new Vector3().setFromMatrixPosition(patch);
      const f = shoreFraction(i, x, z);
      assert.ok(f > 0.933 && f < 0.941, i.company.id);
      assert.ok(Math.abs(shoreHeight(f) * unit - y) < 1e-8, i.company.id);
      const [u, v] = turn([(x - i.x) / unit, (z - i.z) / unit], -facing(i));
      assert.ok(v <= 0 || Math.abs(u) > 1, i.company.id);
      const outward = new Vector3(0, 0, 1).transformDirection(patch);
      assert.ok(outward.x * (x - i.x) + outward.z * (z - i.z) > 0);
    }
  }
});

test("strand detail stays bounded, stable and finite when revisiting a beach", () => {
  const { mesh, update } = shorePlants();
  const i = islands.find((i) => i.company.id === "META")!;
  const nearby = [i];
  update(nearby, i.x, i.z);
  assert.ok(mesh.count > 0 && mesh.count <= mesh.instanceMatrix.count);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  const original = mesh.instanceMatrix.array.slice();
  const version = mesh.instanceMatrix.version;
  update(nearby, i.x + 0.2, i.z);
  assert.equal(mesh.instanceMatrix.version, version);
  update([i], i.x + 80, i.z);
  assert.equal(mesh.visible, false);
  update([i], i.x, i.z);
  assert.equal(mesh.visible, true);
  assert.deepEqual(mesh.instanceMatrix.array, original);
});
