import test from "node:test";
import assert from "node:assert/strict";
import { newRide } from "../src/surf/ride";
import { mapBarrel } from "../src/surf/mapBarrel";
import { riderScale, swellHeight } from "../src/surf/mapWater";
import { ShaderMaterial } from "three";

function wave(depth = 1) {
  const tube = mapBarrel(
    new ShaderMaterial(),
    () => depth,
    riderScale,
    swellHeight,
    40,
  );
  const ride = newRide(0, 0, 0);
  ride.speed = 10;
  function advance(t: number, land = false) {
    ride.elapsed = t;
    ride.z = (t - 1.35) * (t > 1.35 ? 11.85 : ride.speed);
    tube.update(ride, land);
    return tube.state.cover;
  }
  return { tube, ride, advance };
}

test("a moving island set rises, peels overhead, leaves a gap and returns", () => {
  const { tube, advance } = wave();
  assert.equal(advance(1), 0);
  assert.equal(tube.mesh.visible, false);
  advance(1.35);
  assert.equal(advance(1.55), 0);
  assert.ok(advance(3.2) > 0.7);
  assert.equal(tube.mesh.visible, true);
  assert.equal(tube.state.side, -1);
  const data = tube.mesh.geometry.attributes.section.array;
  const x = data[0];
  advance(3.7);
  assert.equal(tube.mesh.geometry.attributes.section.array, data);
  assert.ok(data[0] > x);
  assert.ok(data.every(Number.isFinite));
  assert.equal(advance(8), 0);
  assert.equal(tube.mesh.visible, false);
  advance(16.35);
  assert.ok(advance(18.3) > 0.7);
  tube.reset();
  assert.equal(tube.state.cover, 0);
  assert.equal(tube.mesh.visible, false);
});

test("steering out leaves the wave behind and an aerial or beach clears cover", () => {
  const { tube, ride, advance } = wave();
  advance(1.35);
  assert.ok(advance(3.1) > 0.5);
  const positions = tube.mesh.geometry.attributes.section.array.slice();
  ride.x = 8;
  assert.equal(advance(3.1), 0);
  assert.deepEqual(tube.mesh.geometry.attributes.section.array, positions);
  ride.x = 0;
  ride.air = 0.3;
  assert.equal(advance(3.1), 0);
  ride.air = 0;
  assert.ok(advance(3.1) > 0.5);
  assert.equal(advance(3.1, true), 0);
  assert.equal(tube.mesh.visible, false);
});

test("the barrel collapses in water too shallow to support it", () => {
  const { tube, advance } = wave(0.25);
  advance(1.35);
  assert.equal(advance(3.1), 0);
  assert.equal(tube.mesh.visible, false);
});

test("drifting does not trigger a barrel, but a launched set keeps moving", () => {
  const { tube, ride, advance } = wave();
  ride.speed = 4;
  advance(1.35);
  advance(3.1);
  assert.equal(tube.mesh.visible, false);
  assert.equal(tube.state.approaching, false);
  ride.speed = 10;
  advance(3.2);
  assert.equal(tube.state.approaching, true);
  ride.speed = 4;
  advance(4.8);
  assert.equal(tube.mesh.visible, true);
});
