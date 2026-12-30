import { test } from "node:test";
import assert from "node:assert/strict";
import {
  footCycle,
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
