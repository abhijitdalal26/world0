import test from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";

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
  step(rider, 1 / 90, false, 0, false, false);
  assert.equal(rider.score, 120);
  assert.equal(rider.heading, Math.PI);
  for (const steer of [-1, 1]) {
    for (let frame = 0; frame < 120; frame++)
      step(rider, 1 / 90, true, steer, false, false);
  }
  assert.equal(rider.score, 170);
});
