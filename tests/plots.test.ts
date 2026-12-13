import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, type World } from "../src/layout";
import { lots, plan, plotName } from "../src/plots";
import { areasFor } from "../src/campus";
import { facilities } from "../src/facilities";
import { city } from "../src/terrain";
const data: World = JSON.parse(readFileSync("public/world.json", "utf8"));
const islands = layout(data.companies, "value", true);
test("Every campus has distinct street addresses for its main activities and a place for each catalog facility", () => {
  for (const i of islands) {
    const places = plan(i),
      names = areasFor(i.company);
    assert.equal(
      new Set([0, 1, 2, 3].map((j) => places.get(j))).size,
      4,
      i.company.id,
    );
    for (const name of facilities(i.company.id))
      assert(places.has(names.indexOf(name)), name);
    for (const [part, k] of places) {
      assert(lots[k] && names[part], i.company.id + " " + part + " " + k);
      assert(plotName(i, part));
    }
  }
});
test("Five pilot islands contain finite, merged geometry before selection", () => {
  for (const id of ["ANT", "AMZN", "TSLA", "SPCX", "KEP"]) {
    const island = islands.find((i) => i.company.id === id)!;
    const mesh = city(island);
    assert(mesh.geometry.attributes.position.array.every(Number.isFinite));
    assert.equal(mesh.geometry.groups.length, 0);
    assert.equal(mesh.children.length, 0);
    mesh.geometry.dispose();
  }
});
