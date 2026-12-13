import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, type World, type Pt } from "../src/layout";
import { siteUnit } from "../src/layout";
import { campusPlan, lots } from "../src/plots";
import { areasFor } from "../src/campus";
import { pickWorkers } from "../src/employeeMarkers";
import { city } from "../src/terrain";
import { openBlock } from "../src/blocks";

const data: World = JSON.parse(readFileSync("public/world.json", "utf8"));
const islands = layout(data.companies, "value", true);

test("Every island has a physical address for its full catalog", () => {
  for (const i of islands) {
    const { addresses, coords } = campusPlan(i);
    areasFor(i.company).forEach((label, j) => {
      const k = addresses.get(j);
      assert.ok(
        k !== undefined && coords[k]?.every(Number.isFinite),
        i.company.name + " / " + label,
      );
    });
  }
});
test("New facilities and products fit without reusing or truncating gallery positions", () => {
  const source = islands.find((i) => i.company.id === "AAPL")!;
  const i = {
    ...source,
    company: {
      ...source.company,
      products: Array.from({ length: 173 }, (_, j) => "New product " + j),
    },
  };
  const { coords, pitch } = campusPlan(i);
  assert.ok(coords.length >= 173 && pitch > 0);
  assert.equal(new Set(coords.map((p) => p.join(","))).size, coords.length);
  const mesh = city(i);
  openBlock(mesh, 5 + coords.length - lots.length - 1);
  assert.ok(mesh.geometry.drawRange.count < mesh.geometry.index!.count);
  openBlock(mesh, -1);
  assert.equal(mesh.geometry.drawRange.count, mesh.geometry.index!.count);
  mesh.geometry.dispose();
});
test("More than six staff shortcuts fit when screen space is available", () => {
  const points: Pt[] = Array.from({ length: 40 }, (_, i) => [
    40 + 50 * (i % 10),
    50 + 50 * Math.floor(i / 10),
  ]);
  const chosen = pickWorkers(
    points,
    [],
    points.map(() => -1),
    32,
    600,
    300,
    0,
  );
  assert.ok(!chosen.includes(-1));
  assert.equal(new Set(chosen).size, points.length);
});

import { campusUnits } from "../src/campus";
test("Area grows with workforce, valuation, distinct activities and physical space needs", () => {
  const c = {
    ...data.companies.find((c) => c.id === "CRM")!,
    products: ["App"],
    aliases: [],
  };
  const area = campusUnits(c);
  assert.ok(campusUnits({ ...c, people: c.people! * 2 }) > area);
  assert.ok(campusUnits({ ...c, value: c.value * 2 }) > area);
  assert.ok(campusUnits({ ...c, products: ["App", "Analytics"] }) > area);
  assert.equal(
    campusUnits({
      ...c,
      products: ["App", " APP "],
      aliases: ["Alternate name"],
    }),
    area,
  );
  assert.ok(campusUnits({ ...c, id: "SPCX", sector: "Aerospace" }) > 2 * area);
});

import { focusScale } from "../src/focusScale";
test("Focused islands retain size order with a readable minimum", () => {
  const radii = [...new Set(islands.map((i) => i.r))].sort((a, b) => a - b);
  for (const phone of [false, true]) {
    const scale = radii.map((r) =>
      focusScale(r, radii[radii.length - 1], phone),
    );
    assert.equal(scale[scale.length - 1], 1);
    assert.ok(scale[0] >= (phone ? 0.5 : 0.37) && scale[0] < 0.65);
    assert.ok(scale.every((v, k) => !k || v > scale[k - 1]));
  }
});

import { exhibit } from "../src/exhibit";
import { staff } from "../src/staff";
import { destinations } from "../src/search";
import { teamFor } from "../src/team";
test("All workplaces have independent plots and all product models fit on their island", () => {
  for (const island of islands) {
    const { addresses, coords, pitch } = campusPlan(island);
    const id = island.company.id;
    assert.equal(new Set(addresses.values()).size, addresses.size, id);
    const radius =
      (Math.min(...island.points.map((p) => Math.hypot(...p))) * 0.88) /
      siteUnit(island);
    for (const [part, k] of addresses) {
      if (k < lots.length) continue;
      const [x, z] = coords[k];
      assert.ok(
        Math.hypot(Math.abs(x) + 0.4 * pitch, Math.abs(z) + 0.4 * pitch) <
          radius,
        id + " " + part,
      );
      const model = exhibit(island, part);
      model.update(0);
      assert.ok(model.g.children.length >= 2, id);
      model.g.traverse((o) => {
        if ("geometry" in o) {
          const mesh = o as import("three").Mesh;
          assert.ok(
            mesh.geometry.getAttribute("position").array.every(Number.isFinite),
            id,
          );
          mesh.geometry.dispose();
        }
      });
    }
  }
});
test("Alias and profile search resolve the same people and places as the island directory", () => {
  for (const q of ["potato", "@poteto", "Lauren Tan"]) {
    const p = destinations(data.companies, q, "value")[0];
    assert.equal(p.company.id, "SPCX");
    assert.deepEqual(p.profile, { kind: "employee", handle: "poteto" });
  }
  for (const i of islands) {
    const { featured, addresses } = campusPlan(i);
    for (const label of i.company.aliases ?? []) {
      if (label.toLowerCase() === i.company.name.toLowerCase()) continue;
      assert.ok(
        featured.some(
          (j) =>
            addresses.has(j) &&
            areasFor(i.company)[j].toLowerCase() === label.toLowerCase(),
        ),
        i.company.id + " " + label,
      );
    }
  }
});
test("Walking workers keep their own stretches of pavement on busy islands", () => {
  for (const island of islands.filter(
    (i) => teamFor(i.company.id).length || Number(i.company.people) > 500000,
  )) {
    const crowd = staff(island);
    const count =
      (crowd.g.getObjectByName("Footsteps") as import("three").InstancedMesh)
        .count / 2;
    for (const t of [0, 2, 8, 13, 26]) {
      crowd.update(t);
      const pts = crowd.targets.slice(0, count);
      for (const [j, p] of pts.entries()) {
        assert.ok(Math.abs(p.x) >= 2.51 || Math.abs(p.z) >= 2.38);
        for (const b of pts.slice(j + 1))
          assert.ok(p.distanceTo(b) > 0.15, island.company.id);
      }
    }
  }
});

test("Gallery crosswalks and perimeter lanes remain clear of exhibit footprints", () => {
  for (const island of islands) {
    const { addresses, coords, pitch, inner, rows, aisle } = campusPlan(island);
    assert.ok(pitch > 0);
    for (const lot of addresses.values()) {
      if (lot < lots.length) continue;
      const [x, z] = coords[lot];
      assert.ok(Math.abs(x) - pitch * 0.47 >= inner);
      assert.ok(inner > 2.79);
      if (rows > 1)
        assert.ok(
          Math.abs(z - (rows % 2 === 0 ? 0 : -pitch / 2)) >=
            pitch * 0.46 + aisle / 2,
        );
    }
  }
});
test("Crowds keep space while inspecting a worker and after release", () => {
  const island = islands.find((i) => i.company.id === "AMZN")!;
  const group = staff(island);
  const n =
    (group.g.getObjectByName("Footsteps") as import("three").InstancedMesh)
      .count / 2;
  group.update(0, 1);
  const held = group.targets[1].clone();
  for (let step = 1; step < 120; step++) {
    group.update(step * 0.25, step < 65 ? 1 : -1);
    if (step < 65) assert.ok(held.distanceTo(group.targets[1]) < 0.001);
    for (let j = 0; j < n; j++)
      assert.ok(group.targets[j].distanceTo(group.targets[(j + 1) % n]) > 0.15);
  }
});
