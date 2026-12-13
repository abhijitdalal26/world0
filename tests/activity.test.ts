import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { city } from "../src/terrain";
import { layout, type World } from "../src/layout";
import { activity, launchPhase } from "../src/activity";
import { cloudSide } from "../src/industry";
import * as T from "three";
const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
const islands = layout(world.companies, "value", true);
test("launch waits for the countdown and returns to the pad", () => {
  assert.equal(launchPhase(2).height, 0);
  assert.ok(launchPhase(4).height > launchPhase(3).height);
  assert.equal(launchPhase(8.3).reset, 1);
});
test("compute operators and tenant labs have different facilities", () => {
  for (const id of ["AMZN", "GOOG", "CRWV", "MSFT", "ORCL", "BABA"])
    assert.notEqual(cloudSide(id), 0);
  for (const id of ["OPENAI", "ANT"]) assert.equal(cloudSide(id), 0);
});
test("landmarks and moving geometry remain finite during animation and reset", () => {
  for (const id of [
    "BMW.DE",
    "JPM",
    "TSLA",
    "TCEHY",
    "INFY",
    "MSFT",
    "AMZN",
    "SPCX",
    "BLUEORIGIN",
    "TSM",
  ]) {
    const i = islands.find((i) => i.company.id === id)!;
    const hubs: number[][] = [];
    const mesh = city(i, hubs);
    const update = activity(mesh, i, hubs);
    const truck = mesh.children[0];
    update(0, 0);
    const start = truck.position.clone();
    for (const t of [1, 2, 3.5, 6, 8, 0]) {
      update(t, t);
      mesh.updateMatrixWorld();
      mesh.traverse((o) => {
        assert.ok(o.matrixWorld.elements.every(Number.isFinite), id);
        if (o instanceof T.InstancedMesh)
          assert.ok(o.instanceMatrix.array.every(Number.isFinite));
      });
      if (t === 1) assert.ok(start.distanceTo(truck.position) > 0.1);
    }
    assert.ok(start.equals(truck.position));
  }
});
