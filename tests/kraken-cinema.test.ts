import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { encounterAudio } from "../src/surf/encounterAudio";
import { den, worldPoint } from "../src/surf/krakenPath";
import { mapCamera } from "../src/surf/mapCamera";
import { riderScale } from "../src/surf/mapWater";

const boss = { hp: 100, hearts: 3, seconds: 0, cue: "", returning: false };

test("the den reveal keeps both the rider and rising mantle in frame", () => {
  for (const aspect of [390 / 844, 844 / 390]) {
    const lens = mapCamera();
    const entry = worldPoint(0, 19);
    const rider = {
      ...entry,
      height: 0,
      heading: den.yaw + Math.PI,
      speed: 5,
      lean: 0,
      wet: true,
      size: riderScale,
      encounter: true,
      air: 0,
      compression: 0,
      cover: 0,
      boosting: false,
      boss,
    };
    for (let i = 0; i < 240; i++) {
      lens.follow(rider, aspect, 1 / 60, i === 0, false, []);
      const board = new Vector3(entry.x, 0, entry.z).project(lens.camera);
      const crown = new Vector3(den.x, 6.6, den.z).project(lens.camera);
      assert.ok(Math.abs(board.x) < 0.4 && board.y < 0 && board.y > -0.76);
      assert.ok(Math.abs(crown.x) < 0.65 && crown.y < 0.9);
    }
    lens.follow(rider, aspect, 1 / 60, true, true, []);
    const position = lens.camera.position.clone();
    for (let i = 0; i < 72; i++)
      lens.follow(rider, aspect, 1 / 60, false, true, []);
    assert.ok(position.distanceTo(lens.camera.position) < 1e-6);
    lens.dispose();
  }
});
test("the two transformations and broken crown each have a single audio cue", () => {
  const log: string[] = [];
  const note = (name: string) => {
    log.push(name);
  };
  const audio = encounterAudio(note, note);
  for (const hp of [100, 70, 70, 40, 40, 11, 11, 0, 0]) {
    audio.update({ ...boss, hp, vulnerable: hp === 11 }, false);
  }
  assert.deepEqual(log, [
    "roar",
    "impact",
    "snarl",
    "impact",
    "bellow",
    "power",
    "submerge",
  ]);
});
