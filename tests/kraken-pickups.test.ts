import { createRideScore } from "../src/surf/rideScore";
import { test } from "node:test";
import assert from "node:assert/strict";
import { newRide } from "../src/surf/ride";
import { powerRun } from "../src/surf/powers";
import { den, worldPoint } from "../src/surf/krakenPath";
import { riderScale } from "../src/surf/mapWater";

const deep = () => 1;
const at = (x: number, z: number) => {
  const p = worldPoint(x, z);
  return newRide(p.x / riderScale, p.z / riderScale, den.yaw + Math.PI);
};

test("the entrance and return current serve separate powers with independent timers", () => {
  const p = powerRun(),
    r = at(0, 19);
  assert.equal(p.collectArena(r, true), false);
  const [lightning, aegis, blast] = p.beacons;
  assert.equal(p.beacons.length, 3);
  assert.deepEqual(
    p.beacons.map((b) => b.kind),
    ["Lightning", "Aegis", "Blast"],
  );
  for (const s of p.beacons)
    assert.ok(s.ready && s.cooldown >= 8 && s.cooldown <= 12);
  const approach = at(0, 17.4);
  assert.ok(p.collectArena(approach, true));
  assert.equal(lightning.ready, false);
  assert.ok(aegis.ready && blast.ready);
  const current = at(-9, -0.6);
  assert.equal(p.collectArena(current, true), false);
  assert.equal(p.stored, "Lightning");
  assert.ok(p.activate(current, deep, false));
  current.elapsed = 1;
  p.advance(current, 1 / 60, 0, deep);
  assert.ok(p.collectArena(current, true));
  assert.equal(p.stored, "Aegis");
  assert.ok(p.activate(current, deep, false));
  current.elapsed = 5.999;
  p.advance(current, 1 / 60, 0, deep);
  assert.equal(p.active, "Aegis");
  current.elapsed = 6;
  p.advance(current, 1 / 60, 0, deep);
  assert.equal(p.active, undefined);
  current.elapsed = 10;
  assert.equal(p.collectArena(current, true, false), false);
  assert.ok(lightning.ready && !aegis.ready);
  current.elapsed = 13;
  assert.equal(p.collectArena(current, true, false), false);
  assert.equal(aegis.ready, true);
  assert.ok(p.collectArena(current, true));
  p.collectArena(current, false);
  assert.equal(p.stored, undefined);
  assert.equal(p.beacons.length, 0);
});

test("blast can fire in the air and recharges in place without resetting the ride", () => {
  const p = powerRun(),
    r = at(8.4, 11.6);
  r.elapsed = 12;
  assert.ok(p.collectArena(r, true));
  assert.equal(p.stored, "Blast");
  r.air = 3;
  r.vertical = 4;
  assert.ok(p.activate(r, deep, false));
  assert.equal(r.vertical, 4);
  assert.equal(p.active, "Blast");
  r.air = 0;
  r.elapsed = 19.99;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.collectArena(r, true), false);
  r.elapsed = 20;
  assert.ok(p.collectArena(r, true));
  assert.ok(p.activate(r, deep, false));
  p.collectArena(r, false);
  assert.equal(p.active, undefined);
});

test("entering the den carries only an unused ocean token", () => {
  const p = powerRun(),
    r = newRide(0, 0, 0);
  r.elapsed = 5;
  p.collect(r, deep, true);
  r.z = 30;
  assert.ok(p.collect(r, deep, true));
  p.enterArena();
  const start = at(0, 17);
  assert.equal(p.collectArena(start, true), false);
  assert.equal(p.stored, "High jump");
  assert.ok(p.activate(start, deep, false));
  start.air = 0;
  p.advance(start, 1 / 60, 0, deep);
  assert.ok(p.collectArena(start, true));
  p.enterArena();
  assert.equal(p.stored, undefined);
  assert.equal(p.beacons.length, 0);
});

test("Crown dive launches and keeps the shield after landing until five seconds", () => {
  const p = powerRun(),
    r = newRide(0, 0, 0, "abyss");
  assert.ok(p.skill(r, deep, false));
  assert.equal(r.vertical, 11.5);
  r.air = 0;
  r.elapsed = 4.99;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.skillId, "abyss");
  r.elapsed = 5;
  p.advance(r, 1 / 60, 0, deep);
  assert.equal(p.skillId, undefined);
});

test("only a victory unlocks the trophy and the next ride keeps it", () => {
  const hud = createRideScore();
  const boss = { hp: 1, hearts: 0, seconds: 60, cue: "", returning: false };
  hud.encounter(boss);
  assert.equal(hud.getSnapshot().trophy, false);
  hud.encounter({ ...boss, hp: 0, hearts: 1 });
  hud.reset();
  assert.equal(hud.getSnapshot().trophy, true);
});
