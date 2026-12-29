import { test } from "node:test";
import assert from "node:assert/strict";
import { Group } from "three";
import { combatRig } from "../src/surf/combatRig";
import { createRideScore } from "../src/surf/rideScore";
import { kraken } from "../src/surf/kraken";
import { den } from "../src/surf/krakenPath";
import { riderScale } from "../src/surf/mapWater";
import { newRide } from "../src/surf/ride";
import { powerRun } from "../src/surf/powers";

test("trident keeps its damage and cooldown through a swap", () => {
  const b = kraken(new Group()),
    p = powerRun(),
    r = newRide(0, 0, 0);
  b.enter(r);
  b.update(r, p, false);
  assert.ok(b.fire(r, 0, "trident"));
  r.elapsed = 0.35;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 96);
  r.elapsed = 0.7;
  assert.equal(b.fire(r, 0, "gun"), false);
  r.elapsed = 1.25;
  assert.ok(b.fire(r, 0, "gun"));
  r.elapsed = 1.6;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 94);
  r.x = (den.x + 8) / riderScale;
  r.elapsed = 1.9;
  assert.ok(b.fire(r, 0, "trident"));
  r.x = (den.x + 18) / riderScale;
  r.elapsed = 2.3;
  b.update(r, p, false);
  assert.equal(b.state?.hp, 88);
});
test("trident can finish a Kraken with no pickups", () => {
  const b = kraken(new Group()),
    p = powerRun(),
    r = newRide(0, 0, 0);
  b.enter(r);
  let casts = 0;
  for (let i = 0; i < 2400; i++) {
    r.air = 1;
    r.elapsed = i / 60;
    b.update(r, p, false);
    if (!b.state?.hp) break;
    if (b.fire(r, 0, "trident")) casts++;
  }
  assert.equal(casts, 25);
  assert.equal(b.state?.hp, 0);
});
test("a fresh ride keeps the selected weapon and the rig draws only that model", () => {
  const hud = createRideScore(),
    parent = new Group(),
    hand = new Group(),
    gear = combatRig(parent);
  for (const weapon of ["gun", "trident"] as const) {
    hud.setWeapon(weapon);
    hud.reset();
    assert.equal(hud.getSnapshot().weapon, weapon);
    gear.update(weapon, true, 1, 1, true);
    hand.position.set(0.2, 1, 0.4);
    const tip = gear.grip(hand);
    assert.ok(tip.distanceTo(hand.position) > 0.5);
    assert.equal(
      parent.getObjectByName("Storm trident")!.visible,
      weapon === "trident",
    );
    assert.equal(
      parent.getObjectByName("Abyss harpoon gun")!.visible,
      weapon === "gun",
    );
    gear.update(weapon, false, 2, 0.016, false);
    assert.equal(parent.children[0].visible, false);
  }
});
