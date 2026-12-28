import test from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";
import { lipMove, waveTricks } from "../src/surf/waveTricks";
import { createRideScore } from "../src/surf/rideScore";

const wave = {
  ...surface(0, 0, 0),
  height: 1,
  crest: 0.64,
  dx: 0,
  dz: 0.2,
  heightRate: 0,
};
const ramp = () => wave;
const deep = () => 1;
const ride = () => ({ ...newRide(0, 0, 0), speed: 10, elapsed: 2 });

test("speed, angle, and moving face select different lip moves", () => {
  const r = ride();
  assert.equal(lipMove(r, wave), "Air grab");
  assert.equal(lipMove({ ...r, speed: 8 }, wave), "Straight air");
  assert.equal(lipMove({ ...r, heading: Math.PI / 2 }, wave), "Floater");
  assert.equal(lipMove({ ...r, heading: Math.PI }, wave), undefined);
  assert.equal(lipMove(r, { ...wave, crest: 0 }), undefined);
  assert.equal(lipMove({ ...r, speed: 4 }, wave), undefined);
});

test("manual input, a closing tube and an obstructed landing suppress assisted takeoff", () => {
  const r = ride();
  const a = waveTricks();
  a.update(r, true, false, false, ramp, (_x, z) => (z >= 7 ? 0 : 1));
  a.update(r, false, false, false, ramp, deep);
  a.update(r, true, true, false, ramp, deep);
  r.elapsed += 2;
  a.update(r, true, false, true, ramp, deep);
  assert.equal(a.move, undefined);
  assert.equal(r.air, 0);
});

test("a grab follows the normal flight solver and banks only on touchdown", () => {
  const r = ride();
  const a = waveTricks();
  a.update(r, true, false, false, ramp, deep);
  assert.equal(a.move, "Air grab");
  assert.equal(r.score, 0);
  assert.ok(r.vertical > 4 && r.air > 0 && r.grab);
  for (let i = 0; i < 110 && r.air; i++)
    step(r, 1 / 60, true, 0, false, false, ramp);
  assert.equal(r.air, 0);
  assert.equal(r.score, 90);
  assert.equal(r.recovery, 0);
  a.land(r.elapsed);
  r.elapsed += 1.6;
  a.update(r, true, false, false, ramp, deep);
  assert.equal(a.move, undefined);
  assert.equal(r.air, 0);
});

test("floater loads and releases on the surface without commandeering the turn", () => {
  const a = waveTricks();
  const r = { ...ride(), heading: Math.PI / 2 };
  a.update(r, true, false, false, ramp, deep);
  assert.equal(a.move, "Floater");
  assert.equal(r.air, 0);
  assert.ok(a.floatPose(r.elapsed + 0.33) > 0.99);
  r.elapsed += 0.75;
  a.update(r, true, false, false, ramp, deep);
  assert.equal(a.move, undefined);
  assert.equal(r.heading, Math.PI / 2);
});

test("only a sustained ride through a barrel earns a clean exit", () => {
  const hud = createRideScore();
  for (let j = 0; j < 3; j++) hud.tube(j / 60, 1 / 60, 1, true);
  hud.tube(0.1, 0.01, 0, true);
  assert.equal(hud.getSnapshot().barrel, "");
  for (let j = 0; j < 45; j++) hud.tube(1 + j / 60, 1 / 60, 1, true);
  assert.equal(hud.getSnapshot().barrel, "In the barrel");
  hud.tube(2, 0.01, 0, true);
  assert.equal(hud.getSnapshot().barrel, "Barrel ride");
  hud.endChain();
  assert.equal(hud.getSnapshot().barrel, "");
});
