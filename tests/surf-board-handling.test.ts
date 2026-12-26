import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { BOARDS, type BoardId } from "../src/surf/loadout";
import { mapIslands, type World } from "../src/layout";
import {
  newRide,
  resolveIslandContact,
  resolveOuterSwell,
  step,
} from "../src/surf/ride";
import { createDiscoveryRoute } from "../src/surf/discovery";
import { createBarrel } from "../src/surf/barrel";

const dt = 1 / 90;
const ids = BOARDS.map((b) => b.id);

test("Compass remains the explicit baseline and fallback", () => {
  const r = newRide(0, 0, 0);
  const compass = newRide(0, 0, 0, "compass");
  assert.deepEqual(r, compass);
  for (let tick = 0; tick < 300; tick++) {
    const steer = tick % 100 < 50 ? 1 : -1;
    step(r, dt, true, steer, false, false);
    step(compass, dt, true, steer, false, false);
  }
  assert.deepEqual(r, compass);
});

test("Manta has the strongest paddle and Aurora holds coasting momentum", () => {
  function average(boardId: BoardId, pump: boolean) {
    let sum = 0;
    let n = 0;
    for (const x of [-16, 0, 16])
      for (const z of [-24, -12, 0, 12, 24])
        for (const heading of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          const r = newRide(x, z, heading, boardId);
          r.speed = pump ? 3 : 14;
          for (let i = 0; i < 180; i++) step(r, dt, pump, 0, false, false);
          sum += r.speed;
          n++;
        }
    return sum / n;
  }
  const paddle = ids.map((id) => average(id, true));
  const glide = ids.map((id) => average(id, false));
  assert.equal(Math.max(...paddle), paddle[ids.indexOf("manta")]);
  assert.equal(Math.max(...glide), glide[ids.indexOf("aurora")]);
  assert.equal(Math.min(...glide), glide[ids.indexOf("vector")]);
  assert.ok(paddle[1] > paddle[0] * 1.08);
  assert.ok(glide[2] > glide[0] * 1.07);
  for (const samples of [paddle, glide])
    for (const speed of samples)
      assert.ok(speed > samples[0] * 0.85 && speed < samples[0] * 1.15);
});

test("Vector carves tightest and pops highest but has less landing forgiveness", () => {
  const carves = [];
  const peaks = [];
  for (const id of ids) {
    const r = newRide(0, 0, 0, id);
    r.speed = 8;
    for (let tick = 0; tick < 45; tick++) step(r, dt, true, 1, false, false);
    carves.push(r.heading);

    const jump = newRide(0, 13, 0, id);
    for (let tick = 0; tick < 65; tick++) step(jump, dt, true, 0, true, false);
    step(jump, dt, true, 0, false, true);
    let peak = jump.air;
    while (jump.air > 0) {
      step(jump, dt, true, 0, false, false);
      peak = Math.max(peak, jump.air);
    }
    peaks.push(peak);
    assert.ok(jump.score === 30 && peak > 1.9);
  }
  const vector = ids.indexOf("vector");
  assert.equal(Math.max(...carves), carves[vector]);
  assert.equal(Math.max(...peaks), peaks[vector]);
  assert.ok(carves[vector] > carves[0] * 1.2);
  assert.ok(peaks[vector] > peaks[0] * 1.2);
  assert.ok(carves.every((angle) => angle > 0.34));

  // Identical world-space landing angles near the tolerance boundary.
  const lands = (id: BoardId, error: number) => {
    const r = newRide(0, 0, 0, id);
    r.speed = 13;
    r.air = 0.001;
    r.vertical = -6;
    r.spin = Math.PI + error;
    return step(r, dt, false, 0, false, false)?.kind;
  };
  for (const id of ids) {
    assert.equal(lands(id, 0.5), "landing");
    assert.equal(lands(id, 1.25), "wipeout");
    assert.equal(lands(id, 1.0), id === "daybreak" ? "landing" : "wipeout");
  }
});

test("every board can still bank a real cutback and 180 with a grab", () => {
  for (const id of ids)
    for (const hz of [30, 60, 90, 120]) {
      const cut = newRide(0, 0, 0, id);
      for (const steer of [-1, 1])
        for (let i = 0; i < Math.round(hz * 1.6); i++)
          step(cut, 1 / hz, true, steer, false, false);
      assert.equal(cut.score, 50, id + ": cutback");

      const jump = newRide(0, 13, 0, id);
      for (let i = 0; i < Math.round(hz * 0.78); i++)
        step(jump, 1 / hz, true, 0, true, false);
      step(jump, 1 / hz, true, 0, false, true);
      let n = 0;
      while (jump.air > 0 && n++ < hz * 3)
        step(
          jump,
          1 / hz,
          true,
          jump.spin < Math.PI ? 1 : 0,
          n / hz < 0.2,
          false,
        );
      assert.equal(jump.score, 180, id + ": 180 + grab");
      assert.equal(jump.recovery, 0);
      assert.equal(jump.switchStance, true);
    }
});

// Same neighborhood selection and local-world transform as the game coast;
// use map data rather than generating thousands of island rendering meshes.
const world: World = JSON.parse(readFileSync("public/world.json", "utf8"));
const all = mapIslands(world);
function neighborhood(home: (typeof all)[number]) {
  return [...all]
    .sort(
      (a, b) =>
        Math.hypot(a.x - home.x, a.z - home.z) -
        Math.hypot(b.x - home.x, b.z - home.z),
    )
    .slice(0, 12)
    .map((i) => {
      const x = (i.x - home.x) * 9;
      const z = (i.z - home.z) * 9;
      const r = i.r * 5.8;
      return { id: i.company.id, x, z, r, dockZ: z + r + 4 };
    });
}

test("all board types can complete the barrel at every mapped starting island", () => {
  for (const home of all) {
    const islands = neighborhood(home);
    const scene = new T.Scene();
    const barrel = createBarrel(scene, islands);
    try {
      for (const id of ids) {
        const r = newRide(
          barrel.approach.x,
          barrel.approach.z,
          barrel.site.angle,
          id,
        );
        let covered = 0;
        for (let i = 0; i < 900 && covered < 2 - 1e-6; i++) {
          step(r, dt, true, 0, false, false);
          for (const island of islands) resolveIslandContact(r, island);
          covered =
            barrel.sample(r.x, r.z, r.elapsed).cover > 0.65 ? covered + dt : 0;
        }
        assert.ok(covered >= 2 - 1e-6, home.company.id + " barrel: " + id);
      }
    } finally {
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          (o.material as T.Material).dispose();
        }
      });
    }
  }
});

test("all boards reach the first actual Toyota trail port using discrete steering", () => {
  const home = all.find((i) => i.company.id === "TM")!;
  const islands = neighborhood(home);
  const station = islands[0];
  const next = islands
    .slice(1)
    .sort(
      (a, b) =>
        Math.hypot(a.x - station.x, a.z - station.dockZ) -
        Math.hypot(b.x - station.x, b.z - station.dockZ),
    )[0];
  const angle = T.MathUtils.clamp(
    Math.atan2(next.x - station.x, next.z - station.dockZ),
    -1.48,
    1.48,
  );
  const target = createDiscoveryRoute(world.companies, islands, station.id)[0];
  const boundary = Math.max(
    260,
    ...islands.map((i) => Math.hypot(i.x, i.z) + i.r + 65),
  );
  for (const id of ids) {
    const r = newRide(station.x, station.dockZ + 3, angle, id);
    const distance = () => Math.hypot(target.x - r.x, target.z - r.z);
    for (let i = 0; i < 150 && distance() > 8; i++) {
      const angle = Math.atan2(target.x - r.x, target.z - r.z) - r.heading;
      const bearing = Math.atan2(Math.sin(angle), Math.cos(angle));
      // Full left/right or neutral, as with actual keyboard/touch controls.
      const steer = Math.abs(bearing) > 0.22 ? Math.sign(bearing) : 0;
      for (let tick = 0; tick < 18; tick++) {
        step(r, dt, true, steer, false, false);
        for (const island of islands) resolveIslandContact(r, island);
        resolveOuterSwell(r, boundary);
      }
    }
    assert.ok(distance() <= 8, "dock: " + id);
    assert.equal(r.air, 0);
    assert.equal(r.recovery, 0);
  }
});
