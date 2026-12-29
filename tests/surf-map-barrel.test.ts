import test from "node:test";
import assert from "node:assert/strict";
import { newRide, primaryPhase, swells } from "../src/surf/ride";
import { mapBarrel } from "../src/surf/mapBarrel";
import { riderScale, swellHeight } from "../src/surf/mapWater";
import { ShaderMaterial, Vector3 } from "three";

function wave(depth = 1, scale = 1, crest = 1) {
  const tube = mapBarrel(
    new ShaderMaterial({
      uniforms: { storm: { value: new Vector3(0, 0, scale) } },
    }),
    () => depth,
    riderScale,
    swellHeight,
    40,
    () => 0,
  );
  // Travel along a crest with the actual normal speed of the ocean.
  const [, kx, kz, omega] = swells[0];
  const k = Math.hypot(kx, kz);
  const heading = Math.atan2(kx, kz) - Math.acos(omega / (k * 10));
  const vx = 10 * Math.sin(heading),
    vz = 10 * Math.cos(heading);
  const ride = newRide(0, 0, heading);
  ride.speed = 10;
  let origin = 0,
    previousX = 0;
  function align(at: number, index: number) {
    const target = Math.PI / 2 + index * 2 * Math.PI;
    for (let i = 0; i < 10; i++)
      origin +=
        (target - primaryPhase((at + 2) * vx, origin + (at + 2) * vz, at + 2)) /
        kz;
  }
  const start = 18 - 1.35;
  align(18, crest);
  function advance(t: number, land = false) {
    t += start;
    ride.elapsed = t;
    ride.x += (t - previousX) * vx;
    previousX = t;
    ride.z = origin + t * vz;
    tube.update(ride, land);
    return tube.state.cover;
  }
  return { tube, ride, advance, align, start };
}

test("a moving island set rises, peels overhead, leaves a gap and returns", () => {
  const { tube, advance, align, start } = wave();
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
  align(start + 16.35, 2);
  advance(16.35);
  assert.equal(advance(18.3), 0);
  align(start + 47, 3);
  advance(47);
  assert.ok(advance(48.95) > 0.7);
  tube.reset();
  assert.equal(tube.state.cover, 0);
  assert.equal(tube.mesh.visible, false);
});

test("steering out leaves the wave behind and an aerial or beach clears cover", () => {
  const { tube, ride, advance } = wave();
  advance(1.35);
  assert.ok(advance(3.1) > 0.5);
  const positions = tube.mesh.geometry.attributes.section.array.slice();
  ride.x += 12;
  assert.equal(advance(3.1), 0);
  assert.deepEqual(tube.mesh.geometry.attributes.section.array, positions);
  ride.x -= 12;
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
  assert.equal(tube.mesh.visible, false);
  assert.equal(tube.state.approaching, false);
  ride.speed = 10;
  advance(1.35);
  assert.equal(tube.state.approaching, true);
  ride.speed = 4;
  advance(3.2);
  assert.equal(tube.mesh.visible, true);
});

test("every fourth crest carries a larger curl in the primary swell direction", () => {
  for (let n = -4; n <= 4; n++) {
    const { tube, advance } = wave(1, 1, n);
    advance(1.35);
    assert.equal(tube.state.big, n % 4 === 0);
    const { across, profile } = tube.mesh.material.uniforms;
    assert.ok(
      Math.abs(across.value.x / across.value.y - swells[0][1] / swells[0][2]) <
        1e-6,
    );
    if (n % 4 === 0) {
      assert.ok(profile.value.x > 1.2);
      assert.ok(profile.value.z > 16);
    }
  }
  const shallow = wave(0.8, 1, 0);
  shallow.advance(1.35);
  assert.equal(shallow.tube.state.big, false);
});

test("a clean sustained tube exit earns one short burst per wave", () => {
  for (const hz of [30, 60, 120]) {
    const { ride, advance, tube } = wave();
    for (let i = 0; i <= hz * 2; i++) advance(1.35 + i / hz);
    assert.ok(tube.state.cover > 0.35);
    assert.equal(tube.state.exitBoost, 0);
    ride.x += 12;
    advance(3.36);
    assert.equal(tube.state.exitBoost, 1);
    ride.x -= 12;
    for (let i = 1; i <= hz * 0.62; i++) advance(3.36 + i / hz);
    ride.x += 12;
    advance(4.01);
    assert.ok(tube.state.exitBoost > 0 && tube.state.exitBoost < 1);
    advance(5.1);
    assert.equal(tube.state.exitBoost, 0);
  }
});

test("aerials, interrupted lines and dismounts do not earn a tube burst", () => {
  for (const interruption of ["land", "air", "wipeout", "short"]) {
    const { ride, advance, tube } = wave();
    advance(1.35);
    for (let i = 0; i < (interruption === "short" ? 6 : 60); i++)
      advance(2.55 + i / 60);
    if (interruption === "air") ride.air = 1;
    if (interruption === "wipeout") ride.recovery = 0.5;
    ride.x += 12;
    advance(3.56, interruption === "land");
    assert.equal(tube.state.exitBoost, 0);
  }
});

test("storm sets lift the first open-water barrel while preserving the ride line", () => {
  const calm = wave(),
    storm = wave(1, 1.54);
  calm.advance(1.35);
  storm.advance(1.35);
  assert.equal(calm.tube.state.big, false);
  assert.ok(
    storm.tube.mesh.material.uniforms.profile.value.x >
      calm.tube.mesh.material.uniforms.profile.value.x,
  );
  assert.ok(storm.advance(3.2) > 0.6);
});

test("holding the tube for 1.5 seconds earns extended drive", () => {
  const { tube, ride, advance } = wave();
  for (let i = 0; i <= 190; i++) advance(1.35 + i / 60);
  assert.ok(tube.state.deep);
  ride.x += 12;
  advance(4.54);
  advance(6.3);
  assert.ok(tube.state.exitBoost > 0.7);
  advance(8);
  assert.equal(tube.state.exitBoost, 0);
});

test("a cinematic curl waits three minutes and a separate crest", () => {
  const { advance, tube, align, start } = wave();
  align(180, 3);
  advance(180 - start);
  assert.ok(tube.mesh.material.uniforms.profile.value.x > 1.9);
  align(203, 4);
  advance(203 - start);
  assert.equal(tube.state.approaching, false);
  align(226, 5);
  advance(226 - start);
  assert.ok(tube.mesh.material.uniforms.profile.value.x < 1.9);
});
