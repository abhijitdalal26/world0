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
  const map = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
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

const riding = {
  x: 0,
  z: 0,
  height: 0,
  heading: 0,
  speed: 12,
  lean: 0,
  wet: true,
  size: riderScale,
  encounter: false,
  air: 0,
  compression: 0,
  cover: 0,
  boosting: false,
};

test("camera keeps a spring jump and the rider's head in frame through descent", () => {
  for (const aspect of [390 / 844, 16 / 9]) {
    const lens = mapCamera();
    for (let i = 0; i <= 150; i++) {
      const t = i / 60;
      const air = Math.max(0, 11.5 * t - 5 * t * t) * riderScale;
      lens.follow(
        { ...riding, height: air, air, vertical: (11.5 - 10 * t) * riderScale },
        aspect,
        1 / 60,
        i === 0,
        false,
        [],
      );
      for (const y of [air, air + 0.59]) {
        const at = new Vector3(0, y, 0).project(lens.camera);
        assert.ok(
          Math.abs(at.x) < 0.8 && Math.abs(at.y) < 0.91,
          JSON.stringify({ t, aspect, at }),
        );
      }
    }
    lens.dispose();
  }
});

test("barrel camera clears the swell and heading wrap follows the shortest arc", () => {
  const lens = mapCamera();
  const p = {
    ...riding,
    heading: 12 * Math.PI,
    cover: 1,
    wallSide: 1,
    waterline: () => 0.87,
  };
  lens.follow(p, 1.6, 1 / 60, true, false, []);
  const initial = lens.camera.position.clone();
  assert.ok(initial.y > 1.06);
  lens.follow({ ...p, heading: 0.01 }, 1.6, 1 / 60, false, false, []);
  assert.ok(initial.distanceTo(lens.camera.position) < 0.03);
  lens.dispose();
});

test("portrait barrel framing leaves the rails clear of the side controls", () => {
  for (const wallSide of [-1, 1]) {
    const lens = mapCamera();
    lens.follow(
      { ...riding, cover: 1, wallSide },
      390 / 844,
      1 / 60,
      true,
      false,
      [],
    );
    for (const x of [-0.11, 0.11])
      for (const z of [-0.49, 0.49]) {
        const corner = new Vector3(x, 0, z).project(lens.camera);
        assert.ok(
          Math.abs(corner.x) < 0.4 && corner.y > -0.67,
          JSON.stringify(corner),
        );
      }
    lens.dispose();
  }
});

test("a battle crest cannot block the view between the lens and the rider", () => {
  const lens = mapCamera();
  for (const aspect of [390 / 844, 844 / 390]) {
    const p = {
      ...riding,
      encounter: true,
      height: -0.4,
      waterline: (x: number, z: number) =>
        Math.hypot(x, z) < 2.6 ? 1.05 : 0.2,
    };
    for (let i = 0; i < 90; i++)
      lens.follow(p, aspect, 1 / 60, i === 0, false, []);
    assert.ok((lens.camera.position.y + p.height + 0.23) / 2 >= 1.12);
  }
  lens.dispose();
});
