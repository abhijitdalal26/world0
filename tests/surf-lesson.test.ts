import assert from "node:assert/strict";
import test from "node:test";
import {
  advanceLesson,
  beginBarrelLesson,
  lessonPrompt,
  newLesson,
  type LessonFrame,
} from "../src/surf/lesson";

const frame: LessonFrame = {
  onWater: true,
  paddle: false,
  carve: 0,
  airborne: false,
  launched: false,
  grabbed: false,
  insideTube: false,
};
test("guide starts only after actual paddle and carve activity; never skips with unrelated events", () => {
  const l = newLesson();
  assert.equal(beginBarrelLesson(l), false);
  advanceLesson(l, { ...frame, paddle: true, onWater: false }, 10);
  advanceLesson(l, frame, 10);
  assert.equal(l.stage, "paddle");
  advanceLesson(l, { ...frame, paddle: true }, 0.7);
  assert.equal(l.stage, "carve");
  advanceLesson(l, frame, 10);
  assert.equal(l.stage, "carve");
  advanceLesson(l, { ...frame, carve: 0.34 }, 0.01);
  assert.equal(l.stage, "pop");
  advanceLesson(l, { ...frame, airborne: true }, 0.01);
  assert.equal(l.stage, "pop");
  advanceLesson(
    l,
    { ...frame, airborne: true, launched: true, onWater: false },
    0.01,
  );
  assert.equal(l.stage, "grab");
  assert.match(lessonPrompt(l, false)!.hint, /Pop again/);
});
test("failed grabs or wipeouts remain retryable; only a clean grabbed landing unlocks barrel", () => {
  const l = newLesson();
  l.stage = "grab";
  advanceLesson(
    l,
    { ...frame, airborne: true, grabbed: true, onWater: false },
    0.01,
  );
  assert.equal(l.stage, "land");
  advanceLesson(l, { ...frame, event: { kind: "wipeout" } }, 0.01);
  assert.equal(l.stage, "grab");
  advanceLesson(
    l,
    {
      ...frame,
      event: { kind: "landing", grab: false, halfTurns: 0, points: 30 },
    },
    0.01,
  );
  assert.equal(l.stage, "grab");
  advanceLesson(
    l,
    {
      ...frame,
      event: { kind: "landing", grab: true, halfTurns: 0, points: 90 },
    },
    0.01,
  );
  assert.equal(l.stage, "barrelReady");
  assert.equal(beginBarrelLesson(l), true);
  assert.equal(l.stage, "barrel");
  advanceLesson(l, { ...frame, insideTube: true }, 1.5);
  advanceLesson(l, frame, 0.3);
  assert.equal(l.progress, 0);
  advanceLesson(l, { ...frame, insideTube: true }, 1);
  assert.equal(beginBarrelLesson(l), true);
  assert.equal(l.progress, 0);
  advanceLesson(l, { ...frame, insideTube: true }, 2);
  assert.equal(l.stage, "done");
  assert.equal(lessonPrompt(l, false), null);
});
