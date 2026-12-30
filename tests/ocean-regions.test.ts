import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { inRun } from "../src/surf/polar";
import {
  giants,
  giantWave,
  oceanRegions,
  windBay,
} from "../src/surf/oceanRegions";
import { kiteRide } from "../src/surf/kite";
import { newRide, step } from "../src/surf/ride";

test("regional locations have clear, fixed approaches without ramp overlaps", () => {
  const islands = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
  for (const site of oceanRegions) {
    for (let i = 0; i <= 40; i++) {
      assert.ok(!inRun(site.x, site.z + i, 2), site.name);
      assert.ok(
        !islands.some(
          (a) => Math.hypot(a.x - site.x, a.z - site.z - i) < a.outer + 6,
        ),
        site.name,
      );
    }
  }
});

test("giant set is localized and its contact derivatives track the moving surface", () => {
  const x = (giants.x + 1) / 0.32,
    z = (giants.z + 17) / 0.32,
    t = 4.8;
  const w = giantWave(x, z, t)!;
  const h = (x: number, z: number, t: number) => giantWave(x, z, t)!.height;
  const d = 0.0001;
  assert.ok(
    Math.abs((h(x + d, z, t) - h(x - d, z, t)) / (2 * d) - w.dx) < 1e-5,
  );
  assert.ok(
    Math.abs((h(x, z + d, t) - h(x, z - d, t)) / (2 * d) - w.dz) < 1e-5,
  );
  assert.ok(
    Math.abs((h(x, z, t + d) - h(x, z, t - d)) / (2 * d) - w.rate) < 1e-5,
  );
  assert.equal(giantWave(x + 60, z, t), undefined);
  assert.ok(
    Math.max(...Array.from({ length: 50 }, (_, i) => h(x, z, i * 0.2))) > 5,
  );
});

test("one Wind Bay pickup supports repeated jumps well outside the bay until release", () => {
  const kite = kiteRide(),
    r = newRide(0, 0, 0),
    dt = 1 / 60;
  kite.tick(r, 0, 0, true, dt);
  assert.equal(kite.active, false);
  for (let i = 0; i < 70; i++) kite.tick(r, windBay.x, windBay.z, true, dt);
  r.speed = 10;
  for (const [direction, charge, name] of [
    [0, 0.4, "Heli loop"],
    [1, 0.4, "Back roll"],
    [-1, 0.4, "Kite loop"],
    [1, 0.94, "Double back roll"],
    [-1, 0.94, "Kite loop back roll"],
    [0, 0.94, "Late back roll"],
  ] as const) {
    r.charge = charge;
    step(r, dt, true, 0, false, true);
    assert.ok(kite.launch(r, false, direction, charge));
    assert.equal(kite.label, name);
    let high = 0;
    for (let i = 0; i < 360 && r.air; i++) {
      kite.tick(r, 0, 0, true, dt);
      step(r, dt, true, 0, false, false, undefined, 1, 6);
      high = Math.max(high, r.air);
    }
    assert.ok(high > 4);
    assert.equal(r.air, 0);
    assert.equal(r.recovery, 0);
    assert.ok(kite.active);
  }
  kite.tick(r, 0, 0, false, dt);
  assert.ok(!kite.active && kite.equipped);
  kite.tick(r, 0, 0, true, dt);
  assert.ok(kite.active);
  kite.release();
  kite.tick(r, windBay.x, windBay.z, true, dt);
  assert.ok(!kite.equipped);
  kite.tick(r, 0, 0, true, dt);
  kite.tick(r, windBay.x, windBay.z, true, dt);
  assert.ok(kite.active);
});

test("releasing in flight does not hand the current jump to auto tricks", () => {
  const kite = kiteRide(),
    r = newRide(0, 0, 0);
  for (let i = 0; i < 60; i++) kite.tick(r, windBay.x, windBay.z, true, 1 / 60);
  r.air = 0.1;
  kite.launch(r, false, 1, 0.85);
  kite.release();
  kite.tick(r, windBay.x, windBay.z, true, 1 / 60);
  assert.ok(!kite.active && kite.releasedAirborne);
  r.air = 0;
  kite.tick(r, windBay.x, windBay.z, true, 1 / 60);
  assert.ok(!kite.equipped && !kite.releasedAirborne);
});
