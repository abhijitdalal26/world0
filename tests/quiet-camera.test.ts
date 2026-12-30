import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { mapCamera } from "../src/surf/mapCamera";
import { sunsetHeading } from "../src/surf/quietRide";
import { riderScale } from "../src/surf/mapWater";

const ride = {
  x: 0,
  z: 0,
  heading: sunsetHeading,
  height: 0,
  speed: 6,
  lean: 0,
  air: 0,
  compression: 0,
  cover: 0,
  encounter: false,
  boosting: false,
  wet: true,
  size: riderScale,
};

test("the sunset and board share the frame through the cruise sweep on phone and desktop", () => {
  for (const aspect of [390 / 844, 16 / 9]) {
    const lens = mapCamera(aspect < 1);
    const player = { ...ride, cruise: 1 };
    const sun = new Vector3(-0.4, 0.052, 0.84).normalize().multiplyScalar(70);
    for (let i = 0; i < 600; i++) {
      player.heading += 0.012;
      lens.follow(player, aspect, 1 / 15, !i, false, []);
      const disc = sun.clone().add(lens.camera.position).project(lens.camera);
      const board = new Vector3().project(lens.camera);
      assert.ok(Math.abs(board.x) < 0.55 && board.y > -0.83 && board.y < -0.15);
      assert.ok(Math.abs(disc.x) < 0.85 && disc.y > 0.1 && disc.y < 0.78);
    }
    lens.dispose();
  }
});
test("seated orbit preserves dry lens clearance and releases smoothly into surfing", () => {
  const lens = mapCamera();
  const player = { ...ride, sit: 1, waterline: () => 0.77 };
  lens.follow(player, 1.6, 1 / 60, true, false, []);
  assert.equal(lens.seated, true);
  const start = lens.camera.position.clone();
  lens.lookAround(450, -48);
  for (let i = 0; i < 80; i++) {
    lens.follow(player, 1.6, 1 / 60, false, false, []);
    assert.ok(lens.camera.position.y > 0.97);
  }
  assert.ok(lens.camera.position.distanceTo(start) > 2);
  for (let i = 0; i < 150; i++) {
    player.sit *= Math.exp(-4 / 60);
    const last = lens.camera.position.clone();
    lens.follow(player, 1.6, 1 / 60, false, false, []);
    assert.ok(last.distanceTo(lens.camera.position) < 0.52);
  }
  assert.equal(lens.seated, false);
  lens.dispose();
});
test("paddle follows changing headings and reduced motion leaves the cruise lens still", () => {
  const lens = mapCamera();
  const paddling = { ...ride, paddle: 1 };
  for (let i = 0; i < 60; i++) {
    paddling.heading += 0.02;
    lens.follow(paddling, 0.5, 1 / 60, !i, false, []);
    for (const sign of [-1, 1]) {
      const tip = new Vector3(
        Math.sin(paddling.heading) * 0.42 * sign,
        0,
        Math.cos(paddling.heading) * 0.42 * sign,
      ).project(lens.camera);
      assert.ok(Math.abs(tip.x) < 0.9 && Math.abs(tip.y) < 0.85);
    }
  }
  const cruise = { ...ride, cruise: 1 };
  lens.follow(cruise, 1.7, 1 / 60, true, true, []);
  const position = lens.camera.position.clone();
  for (let i = 0; i < 120; i++)
    lens.follow(cruise, 1.7, 1 / 60, false, true, []);
  assert.ok(position.distanceTo(lens.camera.position) < 1e-6);
  lens.dispose();
});

test("mouse look keeps the surfer in view and recenters with no steering change", () => {
  for (const hz of [30, 120]) {
    const lens = mapCamera(false);
    const player = { ...ride, waterline: () => 0.1 };
    const frame = () => lens.follow(player, 16 / 9, 1 / hz, false, false, []);
    lens.follow(player, 16 / 9, 1 / hz, true, false, []);
    const start = lens.camera.position.clone();
    lens.glanceBy(450, 90);
    for (let i = 0; i < hz; i++) {
      frame();
      const board = new Vector3().project(lens.camera);
      assert.ok(Math.abs(board.x) < 0.8 && Math.abs(board.y) < 0.94);
    }
    assert.ok(start.distanceTo(lens.camera.position) > 3);
    assert.equal(player.heading, ride.heading);
    lens.releaseGlance();
    for (let i = 0; i < 2 * hz; i++) frame();
    assert.ok(start.distanceTo(lens.camera.position) < 0.001);
    lens.dispose();
  }
});
