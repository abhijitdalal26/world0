import test from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { krakenAttacks } from "../src/surf/krakenAttacks";
import { kraken } from "../src/surf/kraken";
import { newRide } from "../src/surf/ride";
import { powerRun } from "../src/surf/powers";

test("ink tracks lock before impact and leave a navigable lane", () => {
  for (const dodge of [true, false]) {
    const r = newRide(0, 0, 0),
      a = krakenAttacks();
    a.reset(0);
    r.elapsed = 11;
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
  r.elapsed = 11;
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
    r.elapsed = i * 2.2;
    b.update(r, p, false);
    b.shoot(r);
    r.elapsed += 0.4;
    b.update(r, p, false);
  }
  assert.equal(b.state?.hp, 0);
  assert.equal(b.water.x, 0);
  assert.equal(b.finale(r.elapsed), 0);
  r.elapsed += 4;
  b.update(r, p, false);
  assert.match(b.state?.cue ?? "", /Channel clear/);
  r.elapsed += 3.1;
  b.update(r, p, false);
  assert.equal(b.state, undefined);
});
