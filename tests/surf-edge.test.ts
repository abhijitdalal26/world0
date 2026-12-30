import { test } from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";
import { outcrop } from "../src/surf/outcrop";

function plane(grade: number) {
  return () => ({
    ...surface(0, 0, 0),
    height: 0,
    dx: 0,
    dz: -grade,
    crest: 0,
    faceDrive: 0,
    heightRate: 0,
  });
}
test("a fast board engages the new edge behind the rider and releases on reversal", () => {
  const r = newRide(0, 0, 0);
  r.speed = 12;
  const water = plane(0);
  step(r, 1 / 60, true, 1, false, false, water);
  assert.ok(r.lean > r.rail && r.rail > 0);
  for (let i = 0; i < 40; i++) step(r, 1 / 60, true, 1, false, false, water);
  assert.ok(r.rail > 0.9);
  for (let i = 0; i < 18; i++) step(r, 1 / 60, true, -1, false, false, water);
  assert.ok(r.rail < -0.5);
  r.recovery = 0.5;
  step(r, 1 / 60, true, 1, false, false, water);
  assert.equal(r.rail, 0);
});
test("speed follows the face but cannot explode at the foot of a steep breaker", () => {
  function after(grade: number) {
    const r = newRide(0, 0, 0);
    r.speed = 10;
    step(r, 1 / 60, false, 0, false, false, plane(grade));
    return r.speed;
  }
  assert.ok(after(0.5) > after(0) && after(0) > after(-0.5));
  assert.ok(after(100) < 10.3 && after(-100) > 9.6);
});
test("warped set slopes and vertical velocity match the moving surface", () => {
  const d = 0.0001;
  const h = (x: number, z: number, t: number) => surface(x, z, t).height;
  for (let z = -6; z <= 36; z += 0.7) {
    const w = surface(1, z, 1);
    assert.ok(
      Math.abs((h(1 + d, z, 1) - h(1 - d, z, 1)) / (2 * d) - w.dx) < 1e-6,
    );
    assert.ok(
      Math.abs((h(1, z + d, 1) - h(1, z - d, 1)) / (2 * d) - w.dz) < 1e-6,
    );
    assert.ok(
      Math.abs((h(1, z, 1 + d) - h(1, z, 1 - d)) / (2 * d) - w.heightRate) <
        1e-6,
    );
  }
});
test("sea stacks stay inside the charted obstacle and retain a closed summit", () => {
  const g = outcrop(0, 0, 4, 0x84716a, [0.92, 0.1, 0.4, 0.5, 0.7, 0.6], false);
  const p = g.getAttribute("position");
  let top = -1;
  for (let i = 0; i < p.count; i++) {
    assert.ok(Math.hypot(p.getX(i), p.getZ(i)) <= 2.1);
    top = Math.max(top, p.getY(i));
  }
  assert.ok(top >= 4 && top <= 4.4);
  g.dispose();
});
