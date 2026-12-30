import { test } from "node:test";
import assert from "node:assert/strict";
import {
  footCycle,
  weightShift,
  soleClearance,
  approachSpeed,
  reachAt,
  walkSpeed,
  runSpeed,
} from "../src/surf/islandGait";

test("braking after a backwards step never carries Compass forward", () => {
  let speed = -1.2;
  for (let i = 0; i < 90; i++) {
    speed = approachSpeed(speed, 0, 1 / 60);
    assert.ok(speed <= 0);
  }
  assert.equal(speed, 0);
});
test("walk stays in support, run has a flight phase, planted soles do not skate", () => {
  for (const fps of [30, 60, 120])
    for (const [stride, speed] of [
      [1, walkSpeed],
      [1.15, runSpeed],
      [1.2 / walkSpeed, -1.2],
    ]) {
      const last = new Map<number, number>();
      let flight = 0,
        contacts = 0;
      for (let i = 0; i < fps * 3; i++) {
        const distance = (i * speed) / fps;
        for (const side of [-1, 1]) {
          const foot = footCycle(distance / reachAt(stride), side, stride);
          if (foot.y > 0) {
            last.delete(side);
            continue;
          }
          const ground = foot.z + distance;
          assert.ok(Math.abs(ground - (last.get(side) ?? ground)) < 1e-6);
          last.set(side, ground);
          contacts++;
        }
        if (!last.size) flight++;
      }
      assert.ok(contacts > fps);
      assert.equal(flight > 0, stride > 1);
    }
});
test("transition speed is stable across frame rates", () => {
  const speeds = [30, 60, 120].map((fps) => {
    let v = 0;
    for (let i = 0; i < fps / 5; i++) v = approachSpeed(v, runSpeed, 1 / fps);
    return v;
  });
  assert.ok(Math.max(...speeds) - Math.min(...speeds) < 1e-6);
});

test("weight follows acceleration and settles at rest across frame rates", () => {
  for (const fps of [30, 60, 120]) {
    const dt = 1 / fps;
    let v = 0,
      drive = 0;
    for (let i = 0; i < fps / 5; i++) {
      const next = approachSpeed(v, runSpeed, dt);
      drive = weightShift(drive, v, next, dt);
      v = next;
    }
    assert.ok(drive > 0.48 && drive < 1);
    for (let i = 0; i < fps / 5; i++) {
      const next = approachSpeed(v, 0, dt);
      drive = weightShift(drive, v, next, dt);
      v = next;
    }
    assert.ok(drive < -0.3);
    for (let i = 0; i < fps; i++) drive = weightShift(drive, 0, 0, dt);
    assert.ok(Math.abs(drive) < 0.001);
  }
});
test("rolling soles clear the pavement through the entire cycle", () => {
  assert.equal(soleClearance(0), 0);
  for (const stride of [0, 0.5, 1, 1.07, 1.15])
    for (let i = 0; i < 120; i++) {
      const { roll, y } = footCycle((i * Math.PI) / 60, 1, stride);
      const toe = Math.sin(roll),
        up = Math.cos(roll);
      const bottom =
        0.006 +
        y +
        soleClearance(roll) +
        0.033 * up -
        0.035 * toe -
        Math.hypot(0.034 * up, 0.132 * toe);
      assert.ok(bottom >= 0 && bottom < 0.4);
    }
});
