import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, type World } from "../src/layout";
import { category } from "../src/exhibit";
import { destinations } from "../src/search";
import { staff } from "../src/staff";
import { closeCampuses, fitsName, pickWorkers } from "../src/employeeMarkers";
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
test("Worker shortcuts stay on the crowd and clear map labels", () => {
  const targets = pickWorkers(
    [
      [50, 50],
      [60, 60],
      [120, 80],
      [150, 110],
      [125, 82],
      [350, 50],
    ],
    [[50, 50, 22, 15]],
    [0, 2, 3],
    26,
    300,
    180,
    0,
    1,
  );
  assert.equal(targets[1], 2);
  assert.deepEqual(targets.sort(), [-1, 2, 3]);
});
test("Holding one walking target leaves other paths moving and resumes without a jump", () => {
  const island = layout(companies, "value", true).find(
    (i) => i.company.id === "ANT",
  )!;
  const crowd = staff(island);
  crowd.update(1, 2);
  const initial = crowd.targets.map((p) => p.clone());
  crowd.update(10, 2);
  assert.ok(initial[2].equals(crowd.targets[2]));
  assert.ok(!initial[1].equals(crowd.targets[1]));
  crowd.update(10.1);
  assert.ok(initial[2].distanceTo(crowd.targets[2]) < 0.01);
  crowd.update(10.5);
  assert.ok(initial[2].distanceTo(crowd.targets[2]) > 0.01);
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

test("only nearby islands activate, with hysteresis, mobile and slow frame caps", () => {
  const all = Array.from({ length: 426 }, (_, i) => ({
    id: String(i),
    radius: 150,
    distance: i * 12,
  }));
  const idle = new Set<string>();
  assert.deepEqual(
    closeCampuses(all, idle, false, false).map((x) => x.id),
    ["0", "1", "2"],
  );
  assert.equal(closeCampuses(all, idle, true, false).length, 2);
  assert.equal(closeCampuses(all, idle, false, true).length, 1);
  const small = all.map((c) => ({ ...c, radius: 116 }));
  assert.equal(closeCampuses(small, idle, false, false).length, 0);
  assert.equal(closeCampuses(small, new Set(["1"]), false, false)[0].id, "1");
  assert.equal(
    closeCampuses(
      small.map((c) => ({ ...c, radius: 22 })),
      new Set(["1"]),
      true,
      false,
    ).length,
    0,
  );
});
test("profile captions avoid adjacent names, panels and floating controls", () => {
  const boxes = [[120, 200, 46, 11]];
  assert.equal(fitsName(170, 203, 45, 360, 105, boxes), false);
  assert.equal(fitsName(336, 196, 45, 360, 105, boxes), false);
  assert.equal(fitsName(120, 111, 45, 360, 105, boxes), false);
  assert.equal(fitsName(235, 203, 45, 360, 105, boxes), true);
});
