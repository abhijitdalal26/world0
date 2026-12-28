import { test } from "node:test";
import assert from "node:assert/strict";
import { createRideScore } from "../src/surf/rideScore";

const cutback = { kind: "cutback", points: 50 } as const;
const grab = {
  kind: "landing",
  halfTurns: -2,
  grab: true,
  points: 270,
} as const;

test("midair rotation is provisional until a water landing", () => {
  const hud = createRideScore();
  hud.frame(1, 0, true, -Math.PI * 2, true);
  assert.equal(hud.getSnapshot().air, "360° + grab");
  assert.equal(hud.getSnapshot().score, 0);
  hud.record(grab, 1.2);
  assert.equal(hud.getSnapshot().score, 270);
  assert.equal(hud.getSnapshot().air, "");
  assert.equal(hud.getSnapshot().message, "360° + grab");
  hud.frame(3, 0, false, 0, false);
  assert.equal(hud.getSnapshot().message, "");
});

test("combos have a sliding six-second window, cap at 3x and grant four seconds of boost", () => {
  const hud = createRideScore();
  hud.record(cutback, 0);
  hud.record(grab, 5);
  hud.record(cutback, 10);
  assert.equal(hud.getSnapshot().score, 50 + 540 + 150);
  assert.equal(hud.getSnapshot().combo, 3);
  assert.ok(hud.boosting(13.99));
  hud.record(cutback, 13);
  assert.equal(hud.getSnapshot().points, 150);
  assert.ok(!hud.boosting(14));
  hud.frame(19, 0, false, 0, false);
  assert.equal(hud.getSnapshot().combo, 0);
  hud.record(cutback, 19);
  assert.equal(hud.getSnapshot().points, 50);
});

test("the boost countdown starts at four on fractional physics ticks", () => {
  const hud = createRideScore();
  for (const time of [1, 3, 4.3]) hud.record(cutback, time);
  assert.equal(hud.getSnapshot().boost, 4);
  for (let seconds = 0; seconds <= 4; seconds++) {
    hud.frame(4.3 + seconds, 0, false, 0, false);
    assert.equal(hud.getSnapshot().boost, 4 - seconds);
  }
});

test("wipeouts and walking ashore cancel the boost but keep banked points", () => {
  for (const wipeout of [true, false]) {
    const hud = createRideScore();
    for (let i = 0; i < 3; i++) hud.record(cutback, i);
    assert.ok(hud.boosting(3));
    if (wipeout) hud.record({ kind: "wipeout" }, 3);
    else hud.endChain();
    assert.equal(hud.getSnapshot().wipeout, wipeout);
    assert.equal(hud.getSnapshot().score, 300);
    assert.equal(hud.getSnapshot().combo, 0);
    assert.ok(!hud.boosting(3));
    hud.reset();
    assert.equal(hud.getSnapshot().score, 0);
    assert.ok(hud.getSnapshot().best >= 300);
  }
});

test("idle frames don't cause UI updates and listeners detach", () => {
  const hud = createRideScore();
  let messages = 0;
  const stop = hud.subscribe(() => messages++);
  hud.frame(0, 0, false, 0, false);
  hud.frame(0.3, 0.5, false, 0, false);
  hud.frame(0.31, 0.51, false, 0, false);
  stop();
  hud.frame(0.4, 1, false, 0, false);
  assert.equal(messages, 1);
});

test("the live cue follows alignment through a rotation in either direction", () => {
  for (const sign of [-1, 1]) {
    const hud = createRideScore();
    hud.frame(0.25, 0, true, (sign * Math.PI) / 2, false);
    assert.ok(hud.getSnapshot().offAxis);
    hud.frame(0.56, 0, true, sign * 3.02, false);
    assert.equal(hud.getSnapshot().air, "180\u00b0");
    assert.equal(hud.getSnapshot().offAxis, false);
    hud.frame(0.8, 0, true, sign * Math.PI * 1.5, true);
    assert.ok(hud.getSnapshot().offAxis);
    hud.record({ kind: "wipeout" }, 0.9);
    assert.equal(hud.getSnapshot().offAxis, false);
    assert.equal(hud.getSnapshot().score, 0);
  }
});
