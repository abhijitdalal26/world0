import test from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";

test("the moving wave's vertical rate includes the bent swell and all harmonics", () => {
  const d = 0.0001;
  for (const [x, z, t] of [
    [0, 0, 0],
    [-24, -6, 0.1],
    [17, 13, 22],
    [6, -2, 107],
  ]) {
    const sampled =
      (surface(x, z, t + d).height - surface(x, z, t - d).height) / (2 * d);
    assert.ok(Math.abs(sampled - surface(x, z, t).heightRate) < 1e-6);
  }
});

test("charged releases separate from a rising face instead of producing one-tick airtime", () => {
  // Down a crossing wave, across a second one, and their mirrored approaches.
  // Each started a jump but immediately scored a landing before this fix.
  const approaches = [
    [-24, -6, Math.PI],
    [-12, -18, (5 * Math.PI) / 4],
    [-12, 30, Math.PI],
  ];
  for (const hz of [30, 60, 90, 120]) {
    for (const [x, z, direction] of approaches) {
      const r = newRide(x, z, direction);
      r.speed = 15;
      r.charge = 0.95;
      step(r, 1 / hz, true, 0, false, true);
      let peak = 0;
      let ticks = 0;
      while (r.air > 0 && ticks < 3 * hz) {
        step(r, 1 / hz, true, 0, false, false);
        peak = Math.max(peak, r.air);
        ticks++;
      }
      assert.ok(peak > 0.4, "visible separation above moving water");
      assert.ok(
        ticks / hz > 0.3 && ticks / hz < 3,
        "airtime is usable and bounded",
      );
      assert.equal(r.score, 30, "one honest landing award");
    }
  }
});

test("steering through touchdown cannot finish or spoil a rotation after contact", () => {
  for (const hz of [30, 60, 90, 120]) {
    for (const [error, steer, expected] of [
      [0.94, 1, "landing"],
      [0.96, -1, "wipeout"],
    ] as const) {
      const r = newRide(0, 0, 0);
      r.speed = 9;
      r.air = 0.001;
      r.vertical = -6;
      r.spin = Math.PI + error;
      const event = step(r, 1 / hz, false, steer, false, false);
      assert.equal(event?.kind, expected);
      assert.equal(r.switchStance, expected === "landing");
    }
  }
});
