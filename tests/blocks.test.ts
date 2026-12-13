import { shelves } from "../src/regions";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Group } from "three";
import { layout, type World } from "../src/layout";
import { areasFor } from "../src/campus";
import { city } from "../src/terrain";
import { blockFor, openBlock, placeBlock } from "../src/blocks";
const data: World = JSON.parse(readFileSync("public/world.json", "utf8"));
const islands = layout(data.companies, "value", true);
test("all cutaways stay in their company's street grid", () => {
  const group = new Group();
  for (const i of islands)
    for (const part of areasFor(i.company).keys()) {
      if (part === 3) continue;
      placeBlock(group, i, part, part < 3);
      assert.ok(
        Math.hypot(group.position.x - i.x, group.position.z - i.z) < 0.5 * i.r,
      );
    }
});
test("Amazon warehouse and compute sites open on opposite sides of the Spheres", () => {
  const i = islands.find((x) => x.company.id === "AMZN")!;
  const names = areasFor(i.company);
  assert.equal(
    blockFor(
      i,
      names.findIndex((n) => n.startsWith("Warehouse ·")),
    ),
    3,
  );
  assert.equal(
    blockFor(
      i,
      names.findIndex((n) => n.startsWith("Data center ·")),
    ),
    4,
  );
  const mesh = city(i);
  const original = Array.from(mesh.geometry.index!.array);
  const [a, b] = mesh.userData.landmark;
  openBlock(mesh, 3);
  mesh.userData.loaded = true;
  openBlock(mesh, 3);
  openBlock(mesh, 4);
  openBlock(mesh, -1);
  original.splice(a, b - a);
  assert.deepEqual(
    Array.from(
      mesh.geometry.index!.array.slice(0, mesh.geometry.drawRange.count),
    ),
    original,
  );
});

test("Claude Code opens one Anthropic block and restores every surrounding face", () => {
  const island = islands.find((i) => i.company.id === "ANT")!;
  const part = areasFor(island.company).indexOf("Claude Code");
  assert.equal(part, 1);
  const block = blockFor(island, part);
  const mesh = city(island);
  const before = Array.from(mesh.geometry.index!.array);
  const [a, b] = mesh.userData.plots[block];
  assert.ok(b > a);
  openBlock(mesh, block);
  assert.deepEqual(
    Array.from(
      mesh.geometry.index!.array.slice(0, mesh.geometry.drawRange.count),
    ),
    [...before.slice(0, a), ...before.slice(b)],
  );
  openBlock(mesh, -1);
  assert.deepEqual(Array.from(mesh.geometry.index!.array), before);
});

test("sector shallows use a separate, closed outline for each populated region", () => {
  const regions = shelves(islands);
  const count = new Set(islands.map((i) => i.company.sector)).size;
  const { position, alpha } = regions.geometry.attributes;
  assert.equal(position.count, alpha.count);
  assert.ok(position.array.every(Number.isFinite));
  assert.ok(alpha.array.every((a) => a >= 0 && a <= 1));
  const indices = regions.geometry.index!.array;
  const stride = position.count / count;
  assert.ok(Number.isInteger(stride));
  for (let k = 0; k < count; k++) {
    const group = indices.slice(
      (k * indices.length) / count,
      ((k + 1) * indices.length) / count,
    );
    assert.ok(group.every((index) => Math.floor(index / stride) === k));
    assert.equal(new Set(group).size, stride);
    assert.equal(alpha.getX((k + 1) * stride - 1), 0);
  }
  regions.geometry.dispose();
  regions.material.dispose();
});
