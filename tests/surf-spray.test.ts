import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { createSpray, sprayLimit } from "../src/surf/spray";
import { newRide } from "../src/surf/ride";

function setup() {
  const scene = new T.Scene(),
    spray = createSpray(scene, () => 0.6);
  const g = (scene.getObjectByName("Rail spray droplets") as T.Points).geometry;
  const { droplet, position, motion } = g.attributes;
  const active = () =>
    Array.from({ length: droplet.count }, (_, n) => droplet.getY(n) > 0).filter(
      Boolean,
    ).length;
  return { spray, droplet, position, motion, active };
}

test("same particle pool: a hard carve ejects more droplets than a slow ride", () => {
  const low = setup(),
    high = setup(),
    r = newRide(0, 0, 0);
  for (let n = 0; n < 45; n++) {
    r.elapsed += 1 / 90;
    low.spray.update({ ...r, speed: 3, lean: 0 }, 1 / 90);
    high.spray.update({ ...r, speed: 15, lean: 1 }, 1 / 90);
  }
  assert.ok(high.active() > low.active());
  assert.equal(high.droplet.count, sprayLimit);
  assert.ok(high.position.array.every(Number.isFinite));
  assert.ok(high.motion.array.every(Number.isFinite));
  assert.ok(high.droplet.array.every(Number.isFinite));
});

test("landing burst is bounded, no droplets are emitted on a jump or recovery", () => {
  const { spray, active } = setup(),
    r = newRide(0, 0, 0);
  r.speed = 14;
  r.air = 2;
  for (let n = 0; n < 90; n++) {
    r.elapsed += 1 / 90;
    spray.update(r, 1 / 90);
  }
  assert.equal(active(), 0);
  r.air = 0;
  r.recovery = 0.85;
  spray.update(r, 1 / 90, 1);
  assert.equal(active(), 42);
  for (let n = 0; n < 90; n++) {
    r.elapsed += 1 / 90;
    spray.update(r, 1 / 90);
  }
  assert.equal(active(), 0);
  r.recovery = 0;
  spray.update(r, 1 / 90, 0.7);
  assert.ok(active() >= 33);
  spray.clear();
  assert.equal(active(), 0);
});
