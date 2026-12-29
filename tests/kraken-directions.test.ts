import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { krakenAttacks } from "../src/surf/krakenAttacks";
import { riderScale } from "../src/surf/mapWater";
import { worldPoint } from "../src/surf/krakenPath";
import { kraken } from "../src/surf/kraken";
import { newRide, step } from "../src/surf/ride";
import { powerRun } from "../src/surf/powers";

test("ink tracks lock before impact and leave a navigable lane", () => {
  for (const dodge of [true, false]) {
    const r = newRide(0, 0, 0),
      a = krakenAttacks();
    a.reset(0);
    r.elapsed = 12;
    a.update(r, 70, 0, 10, false, false);
    r.elapsed = a.at - 1;
    a.update(r, 70, 0, 10, false, false);
    assert.equal(a.kind, "ink");
    assert.ok(a.warning);
    const theta = dodge ? Math.PI / 8 : 0;
    r.elapsed = a.at + 1.6;
    const result = a.update(
      r,
      70,
      10 * Math.sin(theta),
      10 * Math.cos(theta),
      false,
      false,
    );
    assert.equal(result, dodge ? "Clear lane" : "Ink drag");
    assert.equal(a.update(r, 70, 0, 10, false, false), undefined);
  }
});

test("undertow pulls inward but leaves riders on the arm alone", () => {
  const a = krakenAttacks(),
    r = newRide(0, 10, 0);
  a.reset(0);
  r.elapsed = 12;
  a.update(r, 32, 0, 10, false, false);
  assert.equal(a.kind, "undertow");
  r.elapsed = a.at - 0.8;
  a.update(r, 32, 0, 10, true, false);
  assert.equal(r.z, 10);
  r.elapsed += 1 / 60;
  a.update(r, 32, 0, 10, false, false);
  assert.ok(r.z < 10);
});

test("losing keeps the Kraken alive and retry available until retreat", () => {
  const b = kraken(new Group()),
    r = newRide(0, 0, 0),
    p = powerRun();
  b.enter(r);
  for (let i = 0; i < 3600; i++) {
    r.elapsed = i / 60;
    b.update(r, p, false);
  }
  assert.equal(b.state?.hearts, 0);
  assert.equal(b.finale(r.elapsed), -1);
  assert.equal(b.water.x, 0);
  r.x += 300;
  b.update(r, p, false);
  assert.equal(b.state, undefined);
});

test("victory cancels attacks and returns to open water after the finale", () => {
  const b = kraken(new Group()),
    r = newRide(0, 0, 0),
    p = powerRun();
  b.enter(r);
  for (let i = 0; i < 8; i++) {
    // Account for recovery between shots without moving the test rider.
    r.recovery = Math.max(0, r.recovery - (i * 2.2 - r.elapsed));
    r.elapsed = i * 2.2;
    b.update(r, p, false);
    b.shoot(r);
    r.elapsed += 0.4;
    b.update(r, p, false);
  }
  // Ranged attacks can expose the crown, never sink the Kraken.
  assert.equal(b.state?.vulnerable, true);
  assert.equal(b.state?.hp, 2);
  assert.equal(b.water.x, 0);
  assert.equal(b.finale(r.elapsed), -1);
  const tip = worldPoint(0, 14.3);
  r.x = tip.x / riderScale;
  r.z = tip.z / riderScale;
  b.update(r, p, true);
  assert.equal(b.path.mounted, true);
  for (let i = 0; i < 300 && !b.path.crown; i++) {
    r.elapsed += 1 / 60;
    b.rideRail(r, 1 / 60, 0, true, false);
    b.update(r, p, true);
  }
  assert.equal(b.path.crown, true);
  assert.equal(b.state?.hp, 0);
  assert.equal(b.water.x, 0);
  assert.equal(b.finale(r.elapsed), 0);
  r.elapsed += 4;
  b.update(r, p, false);
  assert.match(b.state?.cue ?? "", /Channel clear/);
  const old = worldPoint(0, 19);
  r.elapsed += 3.1;
  b.update(r, p, false);
  assert.equal(b.state, undefined);
  const next = worldPoint(0, 19);
  assert.notDeepEqual(next, old);
  b.enter(r);
  assert.equal(r.x, next.x / riderScale);
  assert.equal(r.z, next.z / riderScale);
  b.update(r, p, false);
  assert.equal(b.state?.hp, 100);
  assert.deepEqual(worldPoint(0, 19), next);
});

test("phase changes preserve active warnings, then switch patterns", () => {
  const a = krakenAttacks(),
    r = newRide(0, 0, 0);
  a.reset(0);
  const advance = (at: number, hp: number) => {
    r.elapsed = at;
    a.update(r, hp, 0, 10, false, false);
    return a.kind;
  };
  assert.equal(advance(12, 71), "slam");
  assert.equal(advance(a.at - 0.5, 70), "slam");
  assert.equal(advance(a.at + 5.7, 70), "ink");
  assert.equal(advance(a.at + 4.8, 41), "slam");
  assert.equal(advance(a.at + 5.7, 40), "undertow");
  assert.equal(advance(a.at + 4.8, 40), "slam");
  assert.equal(advance(a.at + 5.7, 40), "ink");
});

test("arena weapons hit from any bearing and Aegis intercepts the slam", () => {
  const b = kraken(new Group()),
    r = newRide(0, 0, 0),
    p = powerRun();
  b.enter(r);
  b.update(r, p, false);
  r.heading += Math.PI;
  b.shoot(r);
  r.elapsed = 0.4;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 100);
  b.shoot(r, "Lightning");
  r.elapsed = 0.6;
  b.render(r);
  r.elapsed = 0.8;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 78);
  r.elapsed = 2;
  b.shoot(r, "Blast");
  r.elapsed = 2.2;
  b.render(r);
  r.elapsed = 2.4;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 60);
  r.elapsed = 9.5;
  b.update(r, { ...p, active: "Aegis" }, false);
  assert.equal(b.state?.cue, "Blocked");
  assert.equal(b.state?.hearts, 3);
});

test("a continuous assisted ride reaches every phase and sinks the Kraken by crown", () => {
  const b = kraken(new Group()),
    r = newRide(0, 0, 0),
    p = powerRun();
  b.enter(r);
  const hp = new Set<number>();
  let exposed = false;
  const tick = 1 / 60;
  for (let i = 0; i < 110 * 60; i++) {
    if (b.path.mounted) {
      r.elapsed += tick;
      b.rideRail(r, tick, 0, true, false);
    } else step(r, tick, true, 0, false, false);
    b.follow(r, 0, tick);
    b.update(r, p, true);
    assert.ok(b.state && b.state.hearts > 0);
    hp.add(b.state.hp);
    exposed ||= !!b.state.vulnerable;
    if (!b.state.hp) break;
  }
  assert.ok(exposed);
  assert.deepEqual([...hp], [100, 72, 44, 16, 1, 0]);
  assert.ok(r.elapsed > 75 && r.elapsed < 100);
});

test("a station shot follows a board shot even when triggered in quick succession", () => {
  const b = kraken(new Group()),
    r = newRide(0, 0, 0),
    p = powerRun();
  b.enter(r);
  b.update(r, p, false);
  b.shoot(r);
  r.elapsed = 0.15;
  b.shoot(r, "Lightning");
  r.elapsed = 0.42;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 86);
  r.elapsed = 0.85;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 64);
});

test("the first impact front rewards jumping or threading a gap once per slam", () => {
  for (const action of ["jump", "surf", "miss", "guard"]) {
    const attack = krakenAttacks(),
      r = newRide(0, 0, 0);
    attack.reset(0);
    r.elapsed = 4.4;
    attack.update(r, 100, -19, 0, false, false);
    assert.ok(attack.warning);
    const a = action === "surf" ? Math.PI / 8 : 0;
    const x = -19 * Math.cos(a),
      z = 19 * Math.sin(a);
    const results: string[] = [];
    const before = r.speed;
    for (let i = 0; i <= 300; i++) {
      r.elapsed = 6 + i / 60;
      if (action === "jump" && attack.launchWindow) r.air = 1;
      const event = attack.update(r, 100, x, z, false, action === "guard");
      if (!i) assert.equal(attack.water.x, 1);
      if (event) results.push(event);
    }
    assert.deepEqual(results, [
      action === "jump"
        ? "Cleared"
        : action === "surf"
          ? "Surfed through"
          : action === "guard"
            ? "Blocked"
            : "Wave hit",
    ]);
    if (action === "surf") assert.ok(r.speed > before);
  }
});
