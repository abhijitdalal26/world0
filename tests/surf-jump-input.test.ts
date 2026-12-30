import test from "node:test";
import assert from "node:assert/strict";
import { newRide, step, releaseJump, resolveIslandContact } from "../src/surf/ride";

test("a grab held through the landing cannot charge or trigger a second hop", () => {
  for (const hz of [30, 60, 90, 120]) {
    const r = newRide(0, 13, 0);
    const dt = 1 / hz;
    const tick = (hold: boolean, pop = false) =>
      step(r, dt, true, 0, hold, pop);
    // Normal keyboard or touch charge, release, and second press to grab.
    for (let i = 0; i < hz / 2; i++) tick(true);
    tick(false, true);
    assert.ok(r.air > 0);
    while (r.air > 0) tick(true);
    assert.equal(r.score, 90);
    for (let i = 0; i < hz; i++) {
      tick(true);
      assert.equal(r.charge, 0);
    }
    tick(false, true);
    assert.equal(r.air, 0, "grab release is not a second jump");
    assert.equal(r.score, 90);
    assert.equal(r.jumpInputConsumed, false);

    for (let i = 0; i < hz / 2; i++) tick(true);
    assert.equal(r.charge, 1, "a deliberate new press charges normally");
    tick(false, true);
    assert.ok(r.air > 0, "new press can jump");
    while (r.air > 0) tick(false);
    assert.equal(r.score, 120);
  }
});

test("a quick grab release and fresh ground press in one tick re-arms without auto-popping", () => {
  const r = newRide(0, 13, 0);
  const dt = 1 / 90;
  r.air = 0.01;
  r.vertical = -6;
  const land = step(r, dt, false, 0, true, false);
  assert.equal(land?.kind, "landing");
  assert.equal(r.jumpInputConsumed, true);
  // Actual input loop can see a key or pointer up and then down before
  // simulate() executes; pop and hold are both true in that case.
  step(r, dt, false, 0, true, true);
  assert.equal(r.air, 0);
  assert.equal(r.jumpInputConsumed, false);
  for (let i = 0; i < 45; i++) step(r, dt, true, 0, true, false);
  step(r, dt, true, 0, false, true);
  assert.ok(r.air > 0);
});

test("a press held through recovery cannot launch after either type of wipeout", () => {
  for (const collision of [false, true]) {
    const r = newRide(0, 0, 0);
    const dt = 1 / 90;
    r.air = 0.005;
    r.vertical = -6;
    r.spin = 1.4;
    if (collision) {
      r.air = 2;
      step(r, dt, true, 0, true, false);
      assert.ok(resolveIslandContact(r, { x: 0, z: 0, r: 10 }));
    } else assert.equal(step(r, dt, true, 0, true, false)?.kind, "wipeout");
    for (let i = 0; i < 180; i++) step(r, dt, true, 0, true, false);
    assert.equal(r.recovery, 0);
    assert.equal(r.charge, 0);
    step(r, dt, true, 0, false, true);
    assert.equal(r.air, 0);
    assert.equal(r.score, 0);
  }
});

test("a tap between frames pops once, while holding still gives more lift", () => {
  for (const hz of [24, 30, 60, 120]) {
    const tap = newRide(0, 13, 0);
    const full = newRide(0, 13, 0);
    full.charge = 1;
    for (const r of [tap, full]) {
      releaseJump(r);
      step(r, 1 / hz, true, 0, false, true);
      assert.ok(r.air > 0);
      assert.equal(r.charge, 0);
    }
    assert.ok(full.vertical > tap.vertical);
    releaseJump(tap);
    assert.equal(tap.charge, 0);
    while (tap.air) step(tap, 1 / hz, true, 0, false, false);
    assert.equal(tap.charge, 0);
  }
});

test("a grab or recovery release cannot get the tap impulse", () => {
  for (const state of [{ jumpInputConsumed: true }, { recovery: 0.4 }]) {
    const r = Object.assign(newRide(0, 13, 0), state);
    releaseJump(r);
    step(r, 1 / 60, true, 0, false, true);
    assert.equal(r.air, 0);
    assert.equal(r.charge, 0);
  }
});
