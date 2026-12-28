import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { railWake } from "../src/surf/coast";
import { createSpray, sprayLimit } from "../src/surf/spray";
import { newRide, surface } from "../src/surf/ride";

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

test("a loaded rail widens the outward trailing fan with positive lift relative to the moving swell", () => {
  for (const lean of [-1, 1]) {
    const mostlyOutside = () => 0.6;
    const measure = (speed: number, turn: number) => {
      const scene = new T.Scene(),
        r = { ...newRide(-14, 5, Math.PI / 4), speed, lean: turn };
      r.elapsed = 1.7;
      const spray = createSpray(scene, mostlyOutside);
      spray.update(r, 1 / 8);
      const g = (scene.getObjectByName("Rail spray droplets") as T.Points)
        .geometry;
      const { droplet, position, motion } = g.attributes;
      const dx = Math.sin(r.heading),
        dz = Math.cos(r.heading);
      const values = [];
      for (let i = 0; i < sprayLimit; i++) {
        if (!droplet.getY(i)) continue;
        const x = position.getX(i),
          z = position.getZ(i),
          vx = motion.getX(i),
          vz = motion.getZ(i);
        const wave = surface(x, z, r.elapsed);
        const normalLift =
          motion.getY(i) - wave.heightRate - wave.dx * vx - wave.dz * vz;
        values.push({
          outward: -lean * (dz * vx - dx * vz),
          forward: dx * vx + dz * vz,
          normalLift,
          front: dx * (x - r.x) + dz * (z - r.z),
        });
      }
      return values;
    };
    const straight = measure(15, 0);
    const carve = measure(15, lean);
    const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    assert.ok(carve.length > straight.length);
    assert.ok(Math.min(...carve.map((v) => v.outward)) > 3);
    assert.ok(
      average(carve.map((v) => v.front)) >
        average(straight.map((v) => v.front)) + 0.2,
    );
    assert.ok(
      carve.every(
        (v) => v.forward > 0 && v.forward < 15 * 0.25 && v.normalLift > 0.3,
      ),
    );
  }
});

test("atlas wipeouts spread around the rider while clean landings throw two rail fans", () => {
  function measure(recovery: number) {
    const root = new T.Group();
    const spray = createSpray(
      root,
      () => 0.75,
      () => 0.6,
      0.32,
    );
    const ride = { ...newRide(0, 0, 0), elapsed: 1.7, speed: 5, recovery };
    spray.update(ride, 1 / 60, 1);
    const { position, motion, droplet } = (root.children[0] as T.Points)
      .geometry.attributes;
    const active = Array.from({ length: droplet.count }, (_, i) => i).filter(
      (i) => droplet.getY(i) > 0,
    );
    for (const i of active) {
      const sea = surface(position.getX(i), position.getZ(i), ride.elapsed);
      assert.ok(Math.abs(position.getY(i) - sea.height * 0.6 - 0.08) < 1e-5);
    }
    return { count: active.length, forward: motion.getZ(0) };
  }
  const clean = measure(0),
    fall = measure(0.85);
  assert.ok(fall.count > clean.count && fall.count <= sprayLimit);
  assert.ok(fall.forward > clean.forward + 1);
});

test("atlas spray rises from the outside rail, collapses and leaves no sheet on dry ground", () => {
  const trace = (lean: number, compression: number, wet = 1) => {
    const scene = new T.Scene();
    const wake = railWake(scene, { value: 0 }, () => wet);
    const g = (scene.getObjectByName("Carved rail wash") as T.Mesh).geometry;
    for (let i = 0; i <= 12; ++i)
      wake(0, i * 0.75, i / 20, 0, 0, 15, lean, 0, compression);
    assert.equal(scene.children.length, 1);
    const lift = [0, 0];
    const measure = () => {
      lift.fill(0);
      for (let j = 0; j < g.drawRange.count; ++j) {
        const i = g.index!.getX(j);
        if (!g.attributes.detail.getZ(i)) continue;
        const side = Number(g.attributes.position.getX(i) > 0);
        lift[side] = Math.max(lift[side], g.attributes.lift.getX(i));
      }
      return [...lift];
    };
    const loaded = measure();
    wake(0, 22, 1.4, 0, 1, 15, 0, 0);
    assert.deepEqual(measure(), [0, 0]);
    return loaded;
  };
  const left = trace(1, 0);
  assert.ok(left[0] > 0.6 && left[1] === 0);
  assert.deepEqual(trace(-1, 0), left.reverse());
  assert.ok(trace(0, 1).every((value) => value > 0.6));
  assert.deepEqual(trace(1, 1, 0), [0, 0]);
});

test("dry sand absorbs new droplets even on a high-speed landing", () => {
  const scene = new T.Scene();
  const spray = createSpray(
    scene,
    () => 0.5,
    () => 0,
    0.32,
  );
  spray.update({ ...newRide(0, 0, 0), speed: 13 }, 1 / 60, 1);
  const g = (scene.children[0] as T.Points).geometry;
  assert.ok(g.attributes.droplet.array.every((v) => v === 0));
});
