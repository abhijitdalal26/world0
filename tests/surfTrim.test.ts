import { test } from "node:test";
import assert from "node:assert/strict";
import { deckAttitude } from "../src/surf/trim";
import { newRide } from "../src/surf/ride";

test("the board tracks the wave on the deck and not at the apex", () => {
  const read = deckAttitude(),
    ride = newRide(0, 0, 0),
    steep = { dx: 0.35, dz: -0.4 };
  assert.equal(read(ride, steep, 1 / 60).pitch, -Math.atan(steep.dz));
  ride.air = 1;
  ride.vertical = 0;
  for (let i = 0; i < 60; i++) {
    ride.elapsed += 1 / 60;
    const p = read(
      ride,
      { dx: Math.cos(i) * 0.4, dz: Math.sin(i) * 0.4 },
      1 / 60,
    );
    if (i === 59) assert.ok(Math.hypot(p.pitch, p.roll) < 0.001);
  }
});
test("a rising board trims up along travel, also when its tail leads", () => {
  for (const stance of [false, true]) {
    const ride = {
      ...newRide(0, 0, 0),
      vertical: 4,
      air: 1,
      switchStance: stance,
    };
    const read = deckAttitude();
    const pose = read(ride, { dx: 0, dz: 0 }, 1 / 60);
    assert.ok(pose.pitch * (stance ? -1 : 1) < -0.1);
  }
});
test("slightly crooked switch landing settles by the shortest arc instead of snapping", () => {
  for (const sign of [-1, 1]) {
    const ride = {
      ...newRide(0, 0, 0),
      air: 0.05,
      spin: sign * (Math.PI - 0.6),
    };
    const read = deckAttitude(),
      flat = { dx: 0, dz: 0 };
    const yaw = read(ride, flat, 1 / 60).yaw;
    ride.air = 0;
    ride.spin = 0;
    ride.switchStance = true;
    const angular = (a: number, b: number) =>
      Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const first = read(ride, flat, 1 / 60).yaw;
    assert.ok(angular(first, yaw) < 0.15);
    for (let i = 0; i < 24; i++) read(ride, flat, 1 / 60);
    assert.ok(angular(read(ride, flat, 1 / 60).yaw, Math.PI) < 0.003);
  }
});

test("releasing the toe rail levels a grab even though the score latch stays set", () => {
  const read = deckAttitude(),
    r = { ...newRide(0, 0, 0), air: 1, grab: true },
    flat = { dx: 0, dz: 0 };
  for (let i = 0; i < 40; i++) read(r, flat, 1 / 60, true);
  assert.ok(read(r, flat, 1 / 60, true).roll > 0.19);
  for (let i = 0; i < 30; i++) read(r, flat, 1 / 60, false);
  assert.ok(Math.abs(read(r, flat, 1 / 60, false).roll) < 0.001);
});
