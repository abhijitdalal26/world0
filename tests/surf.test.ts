import test from "node:test";
import assert from "node:assert/strict";
import { boardYaw, newRide, step, surface } from "../src/surf/ride";

test("wave slope matches the sampled surface used for buoyancy", () => {
  const w = surface(12, 3, 9),
    eps = 0.0001;
  assert.ok(
    Math.abs((surface(12 + eps, 3, 9).height - w.height) / eps - w.dx) <
      0.00001,
  );
  assert.ok(
    Math.abs((surface(12, 3 + eps, 9).height - w.height) / eps - w.dz) <
      0.00001,
  );
});
test("a charged jump can bank a grab once and resume carving", () => {
  const r = newRide(0, 0, 0);
  for (let i = 0; i < 70; i++) step(r, 1 / 90, true, 0, true, false);
  step(r, 1 / 90, true, 0, false, true);
  assert.ok(r.air > 0);
  step(r, 1 / 90, true, 0, true, false);
  for (let i = 0; i < 240; i++) step(r, 1 / 90, true, 0, false, false);
  assert.equal(r.air, 0);
  assert.equal(r.score, 90);
  assert.ok(r.speed > 0);
});
test("an under-rotated landing costs the jump and recovers", () => {
  const r = newRide(0, 0, 0);
  r.spin = 1.4;
  r.air = 0.001;
  r.vertical = -1;
  for (let i = 0; i < 90 && r.air > 0; i++)
    step(r, 1 / 90, false, 0, false, false);
  assert.ok(r.recovery > 0);
  assert.equal(r.score, 0);
  for (let i = 0; i < 100; i++) step(r, 1 / 90, false, 0, false, false);
  assert.equal(r.recovery, 0);
});

test("a half-turn landing banks a 180 and a reversed carve banks once", () => {
  const rider = newRide(0, 0, 0);
  rider.air = 0.001;
  rider.vertical = -1;
  rider.spin = Math.PI;
  for (let i = 0; i < 90 && rider.air > 0; i++)
    step(rider, 1 / 90, false, 0, false, false);
  assert.equal(rider.score, 120);
  assert.equal(rider.heading, 0);
  assert.equal(boardYaw(rider), Math.PI);
  for (const steer of [-1, 1]) {
    for (let frame = 0; frame < 120; frame++)
      step(rider, 1 / 90, true, steer, false, false);
  }
  assert.equal(rider.score, 170);
});

test("an airborne board follows gravity independently of the moving wave below", () => {
  const rider = newRide(6, 12, 0.4);
  rider.air = 3;
  rider.vertical = 2;
  const dt = 1 / 90;
  const y = rider.air + surface(rider.x, rider.z, rider.elapsed).height;
  step(rider, dt, false, 0, false, false);
  const nextY = rider.air + surface(rider.x, rider.z, rider.elapsed).height;
  assert.ok(Math.abs(nextY - y - (2 - 5 * dt) * dt) < 1e-9);
  while (rider.air > 0) step(rider, dt, false, 0, false, false);
  const impact = rider.compression;
  assert.ok(impact > 0.5);
  step(rider, dt, false, 0, false, false);
  assert.ok(rider.compression < impact);
});

test("the bright lip gives extra lift only when the rider chooses to jump", () => {
  // Pick the strongest and weakest points on one stretch of moving water.
  const samples = Array.from({ length: 90 }, (_, z) => ({
    z,
    crest: surface(0, z, 1 / 90).crest,
  }));
  const lip = samples.find((p) => p.crest > 0.99)!;
  const trough = samples.find((p) => p.crest === 0)!;
  function launch(z: number, pop: boolean) {
    const r = newRide(0, z, 0);
    r.charge = 0.9;
    step(r, 1 / 90, true, 0, false, pop);
    return r;
  }
  assert.equal(launch(lip.z, false).air, 0);
  assert.ok(
    launch(lip.z, true).vertical > launch(trough.z, true).vertical + 1.3,
  );
});

// Input-only replay (no forcing airborne/landing state) also exercises the
// same step function used by the keyboard and touch simulation loop.
test("landing bankable spins on a real lip never turns the camera or reverses travel", () => {
  for (const hz of [30, 90, 120]) {
    for (const targetTurns of [-2, -1, 1, 2]) {
      const dt = 1 / hz;
      const r = newRide(0, 13, 0);
      for (let n = 0; n < Math.round(hz * 0.78); n++)
        assert.equal(step(r, dt, true, 0, true, false), undefined);
      assert.ok(surface(r.x, r.z, r.elapsed).crest > 0.9);
      step(r, dt, true, 0, false, true);
      assert.ok(r.air > 0);

      const awards = [];
      for (let n = 0; n < hz * 3 && r.air; n++) {
        const steer =
          Math.abs(r.spin) < Math.PI * Math.abs(targetTurns)
            ? Math.sign(targetTurns)
            : 0;
        const award = step(r, dt, true, steer, n * dt < 0.2, false);
        if (award) awards.push(award);
      }
      const points = 30 + Math.abs(targetTurns) * 90 + 60;
      assert.deepEqual(awards, [
        { kind: "landing", halfTurns: targetTurns, grab: true, points },
      ]);
      assert.equal(r.score, points);
      assert.equal(r.heading, 0);
      assert.equal(boardYaw(r), Math.abs(targetTurns) % 2 ? Math.PI : 0);
      const landingZ = r.z;
      assert.equal(step(r, dt, true, 0, false, false), undefined);
      assert.ok(r.z > landingZ, "momentum is still down the line");
    }
  }
});

test("a short thumb transfer keeps a carve chain; unrelated turns don't connect", () => {
  function countCutbacks(neutralFrames: number) {
    const r = newRide(0, 0, 0);
    const events = [];
    for (const [steer, frames] of [
      [-1, 140],
      [0, neutralFrames],
      [1, 140],
    ]) {
      for (let n = 0; n < frames; n++) {
        const event = step(r, 1 / 90, true, steer, false, false);
        if (event) events.push(event);
      }
    }
    return events;
  }
  assert.deepEqual(countCutbacks(10), [{ kind: "cutback", points: 50 }]);
  assert.deepEqual(countCutbacks(80), []);
});

test("a wipeout never emits a scoring event or toggles stance", () => {
  const r = newRide(0, 0, 1);
  r.switchStance = true;
  r.air = 0.001;
  r.vertical = -5;
  r.spin = 1.4;
  r.grab = true;
  assert.deepEqual(step(r, 1 / 90, false, 0, false, false), {
    kind: "wipeout",
  });
  assert.equal(r.score, 0);
  assert.equal(r.switchStance, true);
  assert.equal(boardYaw(r), r.heading + Math.PI);
  assert.equal(step(r, 1 / 90, false, 0, false, false), undefined);
});
