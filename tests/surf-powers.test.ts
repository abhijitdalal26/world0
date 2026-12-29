import { test } from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";
import { powerRun, powers } from "../src/surf/powers";
import { createRideScore } from "../src/surf/rideScore";

const deep = () => 1;
const dry = () => 0;
const flat = () => ({ ...surface(0, 0, 0), height: 0 });
test("pickups stay on open water, can be hidden and never replace an unused power", () => {
  const p = powerRun(),
    r = newRide(0, 0, 0);
  r.elapsed = 4.49;
  p.collect(r, deep, true);
  assert.equal(p.pickup, undefined);
  r.elapsed = 4.5;
  p.collect(r, dry, true);
  assert.equal(p.pickup, undefined);
  r.elapsed = 5.2;
  p.collect(r, deep, true);
  const buoy = p.pickup!;
  assert.ok(buoy);
  r.x = 2;
  p.collect(r, deep, true);
  assert.equal(p.pickup, buoy);
  p.collect(r, deep, false);
  assert.equal(p.pickup, undefined);
  r.elapsed = 6;
  p.collect(r, deep, true);
  r.z += 30;
  assert.ok(p.collect(r, deep, true));
  assert.equal(p.stored, "High jump");
  r.elapsed += 60;
  p.collect(r, deep, true);
  assert.equal(p.pickup, undefined);
  assert.equal(p.activate(r, dry, false), false);
  assert.equal(p.activate(r, deep, true), false);
  assert.equal(p.stored, "High jump");
  assert.ok(p.blocked(r.elapsed));
  assert.ok(p.activate(r, deep, false));
  assert.equal(p.activate(r, deep, false), false);
  p.reset();
  assert.equal(p.active, undefined);
  assert.equal(p.stored, undefined);
});
test("each power is spent once and settles into ordinary surfing", () => {
  const p = powerRun(),
    r = newRide(0, 0, 0);
  for (const kind of powers) {
    r.elapsed += 4.5;
    r.speed = 9;
    p.collect(r, deep, true);
    const token = p.pickup!;
    assert.equal(token.kind, kind);
    r.x = token.x;
    r.z = token.z;
    p.collect(r, deep, true);
    assert.equal(p.stored, kind);
    assert.ok(p.activate(r, deep, false));
    assert.equal(p.stored, undefined);
    let max = 0,
      peak = 0;
    const start = r.heading;
    for (let i = 0; i < 420; i++) {
      p.advance(r, 1 / 60, 1, deep);
      step(r, 1 / 60, false, 0, false, false, flat);
      max = Math.max(max, r.air);
      peak = Math.max(peak, r.speed);
    }
    assert.equal(p.active, undefined);
    assert.equal(r.air, 0);
    assert.equal(r.recovery, 0);
    if (kind === "High jump") assert.ok(max > 5);
    if (kind === "Glide") {
      assert.ok(max > 4);
      assert.ok(r.heading > start + 2);
    }
    if (kind === "Surge") {
      assert.equal(max, 0);
      assert.ok(peak > 16);
    }
  }
});
test("Wave guard overlaps a pickup and switching boards preserves the cooldown", () => {
  const p = powerRun(),
    r = newRide(0, 0, 0);
  r.elapsed = 4.5;
  p.collect(r, deep, true);
  r.z = 30;
  assert.ok(p.collect(r, deep, true));
  assert.ok(p.skill(r, deep, false));
  assert.equal(p.stored, "High jump");
  assert.ok(p.activate(r, deep, false));
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.active, "High jump");
  assert.equal(p.skillId, "compass");
  assert.equal(p.cooldown(r.elapsed), 10);
  r.air = 0;
  r.elapsed = 9.49;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.skillId, "compass");
  r.elapsed = 9.5;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.skillId, undefined);
  r.boardId = "manta";
  r.elapsed = 14.49;
  assert.equal(p.cooldown(r.elapsed), 1);
  assert.equal(p.skill(r, deep, false), false);
  r.elapsed = 14.5;
  assert.ok(p.skill(r, deep, false));
  r.elapsed += 1;
  p.advance(r, 1, 0, deep);
  assert.equal(r.speed, 17);
  assert.equal(p.skillId, "manta");
  r.elapsed += 2;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.skillId, undefined);
  p.beach(r.elapsed);
  assert.equal(p.cooldown(r.elapsed), 7);
  p.reset();
  assert.equal(p.cooldown(0), 0);
});

test("aerial board skills need open water and end on contact", () => {
  for (const id of ["daybreak", "vector", "aurora"] as const) {
    const p = powerRun(),
      r = newRide(0, 0, 0, id);
    assert.equal(p.skill(r, dry, false), false);
    assert.equal(p.skill(r, deep, true), false);
    assert.equal(p.cooldown(0), 0);
    assert.ok(p.blocked(0));
    assert.ok(p.skill(r, deep, false));
    assert.equal(p.blocked(0), false);
    assert.equal(
      r.vertical,
      id === "daybreak" ? 11.5 : id === "vector" ? 8.8 : 7.5,
    );
    const tick = () => {
      p.advance(r, 1 / 60, 1, deep);
      step(r, 1 / 60, false, 0, false, false, flat);
    };
    if (id === "aurora") {
      for (let i = 0; i < 300; i++) tick();
      assert.ok(r.air > 4);
      assert.ok(r.heading > 5);
      assert.equal(p.skillId, id);
    }
    if (id === "daybreak") {
      for (let i = 0; i < 84; i++) tick();
      assert.ok(r.vertical > 3 && r.air > 6);
    }
    for (let i = 0; i < 210; i++) tick();
    assert.equal(p.skillId, undefined);
    assert.equal(r.air, 0);
    assert.equal(r.recovery, 0);
  }
});
test("the equipped board changes the landing cue and aerial credit requires a landing", () => {
  const hud = createRideScore();
  hud.setBoard("vector");
  hud.frame(0, 0, true, 1, false);
  assert.ok(hud.getSnapshot().offAxis);
  hud.setBoard("daybreak");
  hud.frame(0, 0, true, 1, false);
  assert.ok(!hud.getSnapshot().offAxis);
  hud.record({ kind: "wipeout" }, 1, "Backflip");
  assert.equal(hud.getSnapshot().score, 0);
  hud.record(
    { kind: "landing", points: 30, halfTurns: 0, grab: false },
    2,
    "Backflip",
  );
  assert.equal(hud.getSnapshot().message, "Backflip");
  assert.equal(hud.getSnapshot().score, 180);
});
test("Dive submerges the rider, blocks other launches, then breaches in open water", () => {
  const p = powerRun(),
    r = newRide(0, 0, 0);
  for (const kind of ["High jump", "Dive"]) {
    r.elapsed += 5;
    p.collect(r, deep, true);
    const spot = p.pickup!;
    assert.equal(spot.kind, kind);
    r.x = spot.x;
    r.z = spot.z;
    p.collect(r, deep, true);
    assert.ok(p.activate(r, deep, false));
    if (kind === "High jump") {
      r.air = 0;
      p.advance(r, 1 / 60, 0, deep);
    }
  }
  assert.equal(p.dive(r.elapsed), 0);
  r.elapsed += 1;
  assert.equal(p.dive(r.elapsed), 1);
  assert.equal(p.skill(r, deep, false), false);
  r.elapsed += 3;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.dive(r.elapsed), 0);
  assert.ok(r.air > 0 && r.vertical > 7);
});
