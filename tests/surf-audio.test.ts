import test from "node:test";
import assert from "node:assert/strict";
import { soundtrack } from "../src/surf/rideMusic";
import { encounterAudio } from "../src/surf/encounterAudio";

const boss = { hp: 100, hearts: 3, seconds: 1, cue: "", returning: false };

test("combat overrides daylight until victory, wipeout or leaving the basin", () => {
  assert.equal(soundtrack(0), "island-current");
  assert.equal(soundtrack(1), "night-drift");
  assert.equal(soundtrack(1, boss), "undertow");
  assert.equal(soundtrack(0, { ...boss, hp: 0 }), "beacon");
  assert.equal(soundtrack(1, { ...boss, hearts: 0 }), null);
});

test("play one cue per attack change and restart after leaving", () => {
  const log: string[] = [];
  const record = (name: string) => {
    log.push(name);
  };
  const audio = encounterAudio(record, record);
  audio.update(boss, false);
  audio.update(boss, true);
  audio.update(boss, true);
  audio.update(boss, false);
  audio.update({ ...boss, hearts: 2 }, false);
  audio.update({ ...boss, hearts: 2, hp: 14 }, false);
  audio.update({ ...boss, hp: 0 }, false);
  audio.update({ ...boss, hp: 0 }, false);
  audio.update(undefined, false);
  audio.update(boss, false);
  assert.deepEqual(log, [
    "roar",
    "warning",
    "slam",
    "crash",
    "impact",
    "submerge",
    "roar",
  ]);
});

test("footfalls follow steps rather than frame rate", () => {
  const steps: string[] = [];
  const audio = encounterAudio(
    (cue) => steps.push(cue),
    () => {},
  );
  for (let phase = 0; phase < 7; phase += 0.1) audio.walk(phase);
  assert.deepEqual(steps, ["step", "step"]);
});
