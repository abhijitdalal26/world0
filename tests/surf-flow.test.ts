import test from "node:test";
import assert from "node:assert/strict";
import { Group, PerspectiveCamera } from "three";
import { railMoves } from "../src/surf/railMoves";
import { newRide, surface, step } from "../src/surf/ride";
import { krakenAttacks } from "../src/surf/krakenAttacks";
import { slamDistance } from "../src/surf/slamWave";
import { reefLife, passingWhale } from "../src/surf/seaLife";
import { photoCamera } from "../src/surf/photo";
import { mobileResolution } from "../src/surf/mobileResolution";

const face = {
  ...surface(0, 0, 0),
  height: 0.6,
  dx: 0,
  dz: 0,
  crest: 0.6,
  heightRate: 0,
};
test("reversal, rail release, face and speed select distinct moves", () => {
  for (const move of [
    "Snap",
    "Tail slide",
    "Layback",
    "Off the lip",
    "Roundhouse cutback",
  ]) {
    const r = newRide(0, 0, 0),
      moves = railMoves();
    Object.assign(r, { lean: 0.96, speed: 11, turn: 1.2 });
    moves.tick(r, 1, face, undefined, true);
    r.elapsed += 1 / 60;
    moves.tick(
      r,
      move === "Snap" ? -1 : move === "Tail slide" ? 0 : 1,
      {
        ...face,
        dz: move === "Layback" ? -0.2 : move === "Off the lip" ? 0.2 : 0,
      },
      move === "Roundhouse cutback"
        ? { kind: "cutback", points: 50 }
        : undefined,
      true,
    );
    const style = moves.pose(0.26);
    assert.equal(style.label, move);
    assert.ok(style.spray > 0);
    assert.ok(style.active);
    r.elapsed = 1.8;
    r.air = 1;
    moves.tick(r, 0, undefined, undefined, true);
    r.elapsed = 2.4;
    r.air = 0;
    moves.tick(
      r,
      0,
      undefined,
      { kind: "landing", grab: true, points: 90, halfTurns: 0 },
      true,
    );
    assert.equal(moves.pose(2.4).label, move + " → Landing");
    moves.reset();
    assert.equal(moves.pose(2.5).label, "");
  }
});
test("flat, low-speed or disabled turns cannot trigger stunts", () => {
  for (const [speed, crest, enabled] of [
    [10, 0, true],
    [4, 1, true],
    [10, 1, false],
  ] as const) {
    const r = newRide(0, 0, 0),
      moves = railMoves();
    Object.assign(r, { lean: 0.93, speed, turn: 0.8 });
    moves.tick(r, 0, { ...face, crest }, undefined, enabled);
    assert.equal(moves.pose(0.3).label, "");
  }
});
test("pumping requires compression against an uphill slope and releases on descent", () => {
  const r = newRide(0, 0, 0);
  r.lean = 1;
  r.speed = 8;
  for (const dz of [0, 0.22]) {
    step(r, 1 / 60, true, 1, false, false, () => ({ ...face, dz }));
    assert.equal(r.pumpLoad > 0, dz > 0);
  }
  const unloaded = { ...r, pumpLoad: 0 };
  for (const ride of [r, unloaded])
    step(ride, 1 / 60, true, 1, false, false, () => ({ ...face, dz: -0.2 }));
  assert.ok(r.speed > unloaded.speed);
});
test("a new cut near the impact beats a slam, a held turn does not", () => {
  for (const held of [false, true]) {
    const a = krakenAttacks(),
      r = newRide(0, 0, 0);
    a.reset(0);
    r.speed = 9;
    r.elapsed = 4.4;
    r.lean = held ? 0.8 : 0;
    a.update(r, 100, -19, 0, false, false);
    r.elapsed = 6 + slamDistance(-19, 0) / 6 + 0.001;
    r.lean = 0.8;
    assert.equal(
      a.update(r, 100, -19, 0, false, false),
      held ? "Wave hit" : "Perfect dodge",
    );
    assert.equal(a.update(r, 100, -19, 0, false, false), undefined);
  }
});
test("a whale only breaches in a clear channel and leaves the scene", () => {
  const group = new Group();
  let depth = 0;
  const update = passingWhale(
    group,
    () => depth,
    () => 0,
  );
  update(14, 0, 0, 0, true);
  assert.equal(group.children.length, 0);
  depth = 1;
  update(19, 0, 0, 0, true);
  update(20.25, 0, 0, 0, true);
  assert.ok(group.children[0].visible && group.children[0].position.y > 0);
  update(22, 0, 0, 0, true);
  assert.equal(group.children[0].visible, false);
});
test("reef alternates sites without accumulating meshes", () => {
  const group = new Group(),
    life = reefLife(group, true);
  life.update(0, true, false);
  const first = group.children.filter((c) => c.visible);
  life.update(0, true, true);
  assert.ok(first.every((m) => !m.visible));
  assert.equal(group.children.length, 4);
  life.dispose();
});
test("photo orbit and zoom restore the original chase pose and sky", () => {
  const c = new PerspectiveCamera(),
    sky = new Group(),
    root = new Group();
  c.position.set(0, 1, 3);
  c.rotation.x = 0.2;
  const home = c.clone(),
    photo = photoCamera(c, sky, () => {});
  photo.begin(root);
  photo.change("PhotoOrbit:90");
  photo.change("PhotoZoom:200");
  assert.ok(Math.abs(c.position.x - 1.5) < 0.001);
  photo.close();
  assert.ok(
    home.position.equals(c.position) && home.quaternion.equals(c.quaternion),
  );
  assert.equal(sky.position.length(), 0);
});
test("desktop preserves normal resolution and scales down under sustained pressure", () => {
  const scale = mobileResolution(true),
    ratio = () => scale.ratio(1920, 1080, 1.5);
  assert.equal(ratio(), 1.5);
  scale.sample(900);
  assert.equal(ratio(), 1.5);
  for (let i = 0; i < 45; i++) scale.sample(40);
  assert.ok(ratio() < 1.5);
  for (let i = 0; i < 600; i++) scale.sample(16);
  assert.equal(ratio(), 1.5);
});
