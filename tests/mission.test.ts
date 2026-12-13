import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {
  clockTime,
  showTime,
  periods,
  duration,
  events,
  mission,
} from "../src/mission";
import { starbase } from "../src/starbase";
const close = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-6, a + " vs " + b);
test("Starbase separates the two stages, catches them and restores the stack", () => {
  const start = mission(0),
    end = mission(duration);
  for (const t of [0, 4, 8, 12, 15])
    close(mission(t).shipY - mission(t).boosterY, 1.92);
  assert.ok(mission(17).shipY - mission(17).boosterY > 3);
  assert.ok(mission(29).jaw < start.jaw);
  assert.ok(mission(50).jaw < start.jaw);
  assert.equal(mission(31).visible, false);
  assert.equal(mission(44).visible, true);
  for (const k of [
    "shipY",
    "boosterY",
    "shipX",
    "boosterX",
    "carriage",
    "jaw",
    "shipAngle",
    "boosterAngle",
    "view",
  ] as const)
    close(start[k], end[k]);
  for (const [t, label] of events) assert.equal(mission(t).label, label);
});
test("the two-stage model can scrub, repeat and seek backward", () => {
  const scene = new T.Group();
  const update = starbase(scene);
  for (const t of [0, 8, 15, 19, 28, 36, 47, 53, 59, 0, 38, 3]) {
    update(t);
    scene.updateMatrixWorld();
    scene.traverse((o) =>
      assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
    );
    close(
      scene.getObjectByName("Super Heavy")!.position.y,
      mission(t).boosterY,
    );
    close(scene.getObjectByName("Starship")!.position.y, mission(t).shipY);
  }
});

test("five, ten and fifteen minute loops preserve timing and stage order", () => {
  assert.deepEqual(periods, [300, 600, 900]);
  for (const seconds of periods) {
    close(showTime(8, seconds), 8);
    close(showTime(seconds, seconds), 0);
    close(showTime(seconds * 3 + 3, seconds), 3);
    for (const [t] of events)
      close(showTime(clockTime(t, seconds), seconds), t);
    for (let n = 1; n < seconds; n++)
      assert.ok(showTime(n, seconds) > showTime(n - 1, seconds));
  }
});

test("extra time is spent in orbit instead of slowing flight or recovery", () => {
  for (const period of periods) {
    close(clockTime(15, period), 20.6);
    close(clockTime(33, period), 53);
    close(clockTime(36, period), period - 47);
    assert.equal(mission(showTime(period / 2, period)).label, "In orbit");
  }
});

test("higher flight preserves tower catch and restacking heights", () => {
  close(mission(20).boosterY - mission(0).boosterY, 5.43 * 1.5);
  close(mission(29).boosterY, 0.95);
  close(mission(33).boosterY, 0.29);
  close(mission(36).shipY, 25.42);
  close(mission(50).shipY, 2.72);
  close(mission(57).shipY, 2.21);
});
