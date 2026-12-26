import test from "node:test";
import assert from "node:assert/strict";
import { newRide, step } from "../src/surf/ride";
import { launchCue } from "../src/surf/launchCue";

test("charge follows the actual hold; a crest is a bonus, not a requirement to jump", () => {
  const r = newRide(0, 0, 0);
  assert.equal(launchCue(r, 1).phase, "idle");
  for (let i = 0; i < 10; i++) step(r, 1 / 90, false, 0, true, false);
  assert.equal(launchCue(r, 0).phase, "loading");
  assert.equal(launchCue(r, 0).fill, r.charge);
  assert.equal(launchCue(r, 0.73).phase, "lip");
  for (let i = 0; i < 40; i++) step(r, 1 / 90, false, 0, true, false);
  assert.equal(launchCue(r, 0).phase, "loaded");
  step(r, 1 / 90, false, 0, false, true);
  assert.equal(launchCue(r, 1).phase, "air");
  step(r, 1 / 90, false, 0, true, false);
  assert.equal(launchCue(r, 1).phase, "grabbed");
  assert.equal(launchCue(r, 1).fill, 0);
});
test("recovering or paused-cleared riders never get a false release signal", () => {
  const r = newRide(0, 0, 0);
  assert.equal(
    launchCue({ ...r, charge: 1, recovery: 0.3 }, 1).phase,
    "recovery",
  );
  assert.equal(launchCue({ ...r, charge: 0.1 }, 1).phase, "loading");
  assert.equal(launchCue(r, 1).fill, 0);
});
test("an aerial input held through landing asks to release before recharging", () => {
  const r = newRide(0, 0, 0);
  const held = { ...r, jumpInputConsumed: true, charge: 0 };
  assert.deepEqual(launchCue(held, 1), {
    phase: "rearm",
    label: "Release + hold",
    fill: 0,
  });
  assert.equal(launchCue({ ...held, air: 1 }, 1).phase, "air");
  assert.equal(launchCue({ ...held, air: 1, grab: true }, 1).phase, "grabbed");
  assert.equal(launchCue({ ...held, recovery: 0.1 }, 1).phase, "recovery");
  assert.equal(
    launchCue({ ...held, jumpInputConsumed: false }, 1).phase,
    "idle",
  );
});
