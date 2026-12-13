import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, type World } from "../src/layout";
import { category } from "../src/exhibit";
import { destinations } from "../src/search";
import { staff } from "../src/staff";
import { markerPositions } from "../src/employeeMarkers";
import type { InstancedMesh } from "three";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("Researchers, technicians and couriers move individually while seated workers type", () => {
  for (const island of layout(companies, "value", true).filter(
    (i) => i.company.sector === "AI labs" || i.company.id === "TSLA",
  )) {
    const group = staff(island);
    function matrix(name: string) {
      return Array.from(
        (group.g.getObjectByName(name) as InstancedMesh).instanceMatrix.array,
      );
    }
    group.update(0);
    const start = matrix("Laptop garden"),
      typing = matrix("Typing");
    const role = island.company.id === "TSLA" ? "Technicians" : "Researchers";
    const body = group.g.getObjectByName(role) as InstancedMesh;
    const geom = body.geometry;
    geom.computeBoundingBox();
    assert.ok(
      Math.abs(
        geom.boundingBox!.min.y - (role === "Researchers" ? 0.13 : 0.1175),
      ) < 0.001 && geom.boundingBox!.max.y <= 0.5,
    );
    assert.equal(geom.attributes.position.count, geom.attributes.color.count);
    assert.ok(
      geom.index!.array.every((i) => i < geom.attributes.position.count),
    );
    const first = matrix(role),
      second = matrix("Couriers");
    group.update(0.5);
    assert.deepEqual(start, matrix("Laptop garden"));
    assert.notDeepEqual(typing, matrix("Typing"));
    for (const [id, before] of [
      [role, first],
      ["Couriers", second],
    ] as const) {
      const after = matrix(id);
      assert.ok(after.every(Number.isFinite));
      const deltas = new Set<number>();
      for (let j = 12; j < after.length; j += 16)
        deltas.add(after[j] - before[j] + after[j + 2] - before[j + 2]);
      assert.equal(deltas.size, after.length / 16);
    }
  }
});
test("Six individual profile targets clear the same landmark", () => {
  const points = markerPositions(
    Array.from({ length: 6 }, () => [0, 0]),
    [[0, 0, 45, 20]],
    32,
  );
  for (const [i, [x, y]] of points.entries()) {
    assert.ok(Math.abs(x) > 61 || Math.abs(y) > 36);
    for (const [u, v] of points.slice(i + 1))
      assert.ok(Math.abs(x - u) >= 32 || Math.abs(y - v) >= 32);
  }
});
test("Prologis logistics and rooftop solar have separate exhibits", () => {
  const entry = destinations(companies, "rooftop solar", "value")[0];
  assert.equal(entry.company.id, "PLD");
  assert.equal(category(entry.company, entry.label), "Rooftop solar");
  assert.equal(
    category(entry.company, "Logistics warehouses"),
    "Logistics depot",
  );
});
