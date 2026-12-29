import assert from "node:assert/strict";
import test from "node:test";
import { den } from "../src/surf/krakenPath";
import { riderScale as unit } from "../src/surf/mapWater";
import { quietRide, sunsetHeading } from "../src/surf/quietRide";
import { newRide } from "../src/surf/ride";

const bounds = { minX: -200, maxX: 200, minZ: -200, maxZ: 200 };
const sea = () => 1;
const dt = 1 / 60;
const sx = Math.sin(sunsetHeading),
  sz = Math.cos(sunsetHeading);

test("quiet activities blend, drift, paddle and release the ordinary ride clock", () => {
  const q = quietRide(),
    r = newRide(0, 0, 0);
  assert.equal(q.update(r, dt, 0, sea, bounds), false);
  assert.equal(r.elapsed, 0);
  q.toggle("sit");
  for (let i = 0; i < 120; i++) assert.ok(q.update(r, dt, 0, sea, bounds));
  assert.ok(q.sit > 0.99 && r.speed < 0.5 && r.z > 0);
  q.toggle("paddle");
  q.update(r, dt, 0, sea, bounds);
  assert.ok(q.sit > 0.9 && q.paddle > 0 && q.sit + q.paddle <= 1);
  for (let i = 0; i < 120; i++) q.update(r, dt, 1, sea, bounds);
  assert.ok(q.paddle > 0.99 && r.heading > 1.9 && r.speed > 2.5);
  q.toggle("paddle");
  const time = r.elapsed;
  assert.equal(q.mode, undefined);
  for (let i = 0; i < 120; i++)
    assert.equal(q.update(r, dt, 0, sea, bounds), false);
  assert.equal(r.elapsed, time);
  assert.equal(q.paddle, 0);
  q.reset();
  assert.equal(q.sit + q.paddle + q.cruise, 0);
});

test("cruise turns gently toward the actual sunset, including across the angle wrap", () => {
  const q = quietRide(),
    r = newRide(0, 0, sunsetHeading + 2 * Math.PI + 0.9);
  q.toggle("cruise");
  for (let i = 0; i < 360; i++) {
    const before = r.heading;
    q.update(r, dt, 0, sea, bounds);
    assert.ok(Math.abs(before - r.heading) < 0.02);
  }
  assert.ok(Math.cos(r.heading - sunsetHeading) > 0.999);
  assert.ok(r.speed > 6 && r.speed < 9);
});

test("cruise steers clear of a beach then resumes its sunset course", () => {
  const q = quietRide(),
    r = newRide(0, 0, sunsetHeading);
  const wet = (x: number, z: number) =>
    Number(Math.hypot(x * unit - sx * 13, z * unit - sz * 13) > 4);
  q.toggle("cruise");
  for (let i = 0; i < 60 * 22; i++) {
    q.update(r, dt, 0, wet, bounds);
    assert.ok(wet(r.x, r.z));
  }
  assert.ok((r.x * sx + r.z * sz) * unit > 34);
  assert.ok(Math.cos(r.heading - sunsetHeading) > 0.99);
});

test("cruise stays inside the chart and moving when the sun lies beyond a corner", () => {
  const q = quietRide(),
    r = newRide(0, 0, sunsetHeading);
  const box = { minX: -28, maxX: 28, minZ: -28, maxZ: 28 };
  q.toggle("cruise");
  let travel = 0;
  for (let i = 0; i < 60 * 80; i++) {
    q.update(r, dt, 0, sea, box);
    assert.ok(Math.abs(r.x * unit) <= 27 && Math.abs(r.z * unit) <= 27);
    if (i >= 60 * 40) travel += r.speed * dt * unit;
  }
  assert.ok(travel > 35);
});

test("a cruise cannot wake the Kraken even on a direct approach", () => {
  const q = quietRide(),
    r = newRide(
      (den.x - 32 * sx) / unit,
      (den.z - 32 * sz) / unit,
      sunsetHeading,
    );
  q.toggle("cruise");
  for (let i = 0; i < 60 * 40; i++) {
    q.update(r, dt, 0, sea, bounds);
    assert.ok(Math.hypot(r.x * unit - den.x, r.z * unit - den.z) >= 26);
  }
  assert.ok(r.z * unit > den.z);
});
test("Shift quickens the pull and forward stroke without changing world time", () => {
  const normal = quietRide(),
    fast = quietRide();
  const a = newRide(0, 0, 0),
    b = newRide(0, 0, 0);
  normal.toggle("paddle");
  fast.toggle("paddle");
  for (let i = 0; i < 180; i++) {
    normal.update(a, dt, 0, sea, bounds);
    fast.update(b, dt, 0, sea, bounds, true);
  }
  assert.equal(a.elapsed, b.elapsed);
  assert.ok(b.z > a.z * 1.4);
  assert.ok(fast.strokeTime > normal.strokeTime * 1.5);
  const before = fast.strokeTime;
  fast.update(b, dt, 0, sea, bounds);
  assert.ok(Math.abs(fast.strokeTime - before - dt) < 1e-6);
});
