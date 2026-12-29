import assert from "node:assert/strict";
import test from "node:test";
import { createSurfSound, surfMix, surfNoise } from "../src/surf/sound";

const frame = {
  speed: 5,
  air: 0,
  lean: 0,
  recovery: 0,
  crest: 0,
  cover: 0,
};

test("surf effects track speed, rail pressure, airborne spray and tube cover", () => {
  const slow = surfMix(frame),
    fast = surfMix({ ...frame, speed: 17 });
  const carving = surfMix({ ...frame, speed: 17, lean: 0.9 });
  const crest = surfMix({ ...frame, speed: 17, crest: 1 });
  const air = surfMix({ ...frame, speed: 17, air: 2 });
  const pocket = surfMix({ ...frame, speed: 17, cover: 1 });
  const recovery = surfMix({ ...frame, speed: 17, recovery: 1 });
  assert.ok(surfMix({ ...frame, rise: 1.3 }).surge > slow.surge);
  assert.ok(crest.surge > fast.surge && air.surge === 0);
  assert.ok(pocket.surge > fast.surge);
  assert.ok(fast.wash > slow.wash * 2 && fast.wind > slow.wind * 2);
  assert.ok(fast.washHz > slow.washHz && fast.windHz > slow.windHz);
  assert.ok(carving.wash > fast.wash && crest.wash > fast.wash);
  assert.ok(carving.washPan < 0);
  assert.equal(
    surfMix({ ...frame, speed: 17, lean: -0.9 }).washPan,
    -carving.washPan,
  );
  assert.ok(surfMix({ ...frame, lean: 1, air: 2 }).washPan === 0);
  assert.ok(air.wash < fast.wash * 0.1 && air.wind > fast.wind);
  assert.ok(pocket.wind < fast.wind * 0.4 && pocket.washHz < fast.washHz);
  assert.ok(recovery.wash < fast.wash);
  assert.ok(recovery.windHz < fast.windHz && recovery.washHz < fast.washHz);
});

test("original synthetic noise is deterministic, broadband, and bounded", () => {
  const a = surfNoise(48_000);
  assert.deepEqual(a, surfNoise(48_000));
  let mean = 0,
    energy = 0,
    adjacent = 0;
  for (let i = 0; i < a.length; i++) {
    assert.ok(Number.isFinite(a[i]) && Math.abs(a[i]) <= 0.801);
    mean += a[i];
    energy += a[i] ** 2;
    if (i > 0) adjacent += a[i] * a[i - 1];
  }
  assert.ok(Math.abs(mean / a.length) < 0.008);
  assert.ok(energy / a.length > 0.15 && energy / a.length < 0.26);
  assert.ok(Math.abs(adjacent / energy) < 0.015);
});

test("off by default, opt-in and mute do not allocate audio while paused", () => {
  let allocations = 0,
    failed = 0;
  const effects = createSurfSound({
    enabled: false,
    createContext() {
      allocations++;
      throw Error("test unavailable audio");
    },
    onFailure() {
      failed++;
    },
  });
  effects.update(frame);
  effects.cue("splash");
  effects.resume();
  effects.pause();
  effects.setEnabled(true);
  effects.update(frame);
  assert.equal(allocations, 0);
  effects.resume();
  assert.equal(allocations, 1);
  assert.equal(failed, 1);
  // A failed audio engine does not make the game fail or retry on each resume.
  effects.resume();
  effects.update(frame);
  assert.equal(allocations, 1);
  effects.setEnabled(false);
  effects.dispose();
});

test("saved preference still waits for the Ride or Resume gesture", () => {
  let allocations = 0;
  const effects = createSurfSound({
    enabled: true,
    createContext() {
      ++allocations;
      throw Error("test unavailable audio");
    },
  });
  effects.update(frame);
  effects.cue("takeoff");
  effects.pause();
  effects.dispose();
  assert.equal(allocations, 0);
  effects.resume();
  assert.equal(allocations, 1);
});
