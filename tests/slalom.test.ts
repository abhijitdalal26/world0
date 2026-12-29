import assert from "node:assert/strict";
import test from "node:test";
import { Group } from "three";
import { slalomGates } from "../src/surf/slalom";

function course(clear?: (x: number, z: number) => boolean) {
  const s = slalomGates(new Group(), clear);
  let time = 0;
  const step = (z: number, x = 0, charge = 0) =>
    s.update(x, z, 0, (time += 1), true, () => 0, charge, 5);
  step(0);
  return { s, step };
}
test("only forward crossings between the active buoys score, even on slow frames", () => {
  const { s, step } = course();
  assert.equal(step(5.9), false);
  assert.equal(step(6.1, 4), false);
  assert.equal(step(12), false);
  assert.equal(step(5), false);
  assert.equal(step(7), true);
  step(5);
  assert.equal(step(7), false);
  assert.equal(step(12), true);
  assert.equal(step(17), true);
  assert.match(s.hint!, /Hold jump/);
  step(21, 0, 1);
  assert.match(s.hint!, /Release jump/);
  assert.equal(step(22), true);
  assert.ok(s.complete);
  s.reset();
  assert.equal(s.hint, undefined);
  assert.ok(!s.complete);
});
test("reject a course when even one outer buoy is on land", () => {
  const { s } = course((x) => x < 2.5);
  assert.equal(s.group.visible, false);
});
