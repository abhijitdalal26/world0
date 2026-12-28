import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { Vector3 } from "three";
import { mapIslands, type Island } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { mapCamera } from "../src/surf/mapCamera";
import { riderScale } from "../src/surf/mapWater";
import {
  launchChannel,
  shoreFraction,
  shoreHeight,
} from "../src/surf/mapRider";

test("a beach uses its original polygon, including its narrow side", () => {
  const island = {
    x: 23,
    z: -7,
    points: [
      [-4, -1],
      [4, -1],
      [4, 1],
      [-4, 1],
    ],
  } as Island;
  assert.equal(shoreFraction(island, 25, -7), 0.5);
  assert.equal(shoreFraction(island, 23, -6), 1);
  assert.ok(shoreFraction(island, 23, -5.9) > 1);
  assert.equal(shoreHeight(0.88), 0.38);
  assert.ok(Math.abs(shoreHeight(0.989) - 0.09) < 1e-9);
});

test("a launch keeps the full board in a clear channel even in tight clusters", () => {
  const map = surfIslands(mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))));
  for (const id of ["AAPL", "NVDA", "RBLX", "TEAM", "OMU.JO", "NET", "G.MI"]) {
    const island = map.find((i) => i.company.id === id)!;
    const start = launchChannel(island, map);
    for (let d = -0.45; d <= 10; d += 0.15) {
      const x = start.x * riderScale + d * Math.sin(start.heading);
      const z = start.z * riderScale + d * Math.cos(start.heading);
      assert.ok(
        map.every(
          (i) =>
            Math.abs(x - i.x) > i.outer ||
            Math.abs(z - i.z) > i.outer ||
            shoreFraction(i, x, z) > 1,
        ),
        id + " at " + d,
      );
    }
  }
});

test("the rider stays below center with a view ahead across aspect ratios and bends", () => {
  for (const aspect of [390 / 844, 16 / 9]) {
    const lens = mapCamera();
    const p = {
      x: -60,
      z: 22,
      height: 0.2,
      heading: 2.2,
      speed: 10,
      lean: 0,
      wet: true,
      size: riderScale,
      encounter: false,
      air: 0,
      compression: 0,
      cover: 0,
      boosting: false,
    };
    for (let frame = 0; frame < 150; frame++) {
      p.lean = frame < 75 ? 1 : -1;
      p.heading += p.lean * 0.019;
      lens.follow(p, aspect, 1 / 60, frame === 0, false, []);
      const board = new Vector3(p.x, p.height, p.z).project(lens.camera);
      const ahead = new Vector3(
        p.x + Math.sin(p.heading) * 9,
        0,
        p.z + Math.cos(p.heading) * 9,
      ).project(lens.camera);
      assert.ok(Math.abs(board.x) < 0.3 && board.y > -0.7 && board.y < -0.2);
      assert.ok(
        Math.abs(ahead.x) < 1 && ahead.y > board.y + 0.4 && ahead.y < 1,
      );
    }
  }
});
