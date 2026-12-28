import test from "node:test";
import assert from "node:assert/strict";
import { weatherCycle, stormDuration, swellScale } from "../src/surf/weather";
import { surfMix } from "../src/surf/sound";

test("storms build, subside, and leave several minutes of calm", () => {
  for (const roll of [0, 0.5, 0.999]) {
    const { update, frame, reset } = weatherCycle(() => roll);
    update(89 + 60 * roll, 0);
    assert.equal(frame.active, false);
    assert.equal(update(6, 0).strength, 0.5);
    assert.equal(update(5, 0).strength, 1);
    assert.equal(swellScale(frame.strength), 1.54);
    assert.equal(update(31, 0).strength, 0.5);
    update(stormDuration - 41, 0);
    assert.equal(frame.active, false);
    assert.equal(swellScale(frame.strength), 1);
    assert.equal(update(149 + 120 * roll, 0).active, false);
    assert.equal(update(2, 0).active, true);
    reset();
    assert.equal(frame.time, 0);
    assert.equal(frame.thunder, 0);
  }
});

test("preview cannot retrigger an active storm and thunder trails each bolt", () => {
  const { update, preview, frame } = weatherCycle(() => 0);
  preview();
  update(5, 2);
  preview();
  update(5, 2);
  assert.equal(frame.flash, 1);
  assert.equal(frame.bolt, 1);
  assert.equal(update(1, 2).thunder, 0);
  assert.equal(update(0.4, 2).thunder, 1);
  for (let i = 0; i < 400; i++) {
    update(0.1, 2, true);
    assert.equal(frame.flash, 0);
    assert.ok(frame.gust >= 0 && frame.gust <= frame.strength);
    assert.ok(frame.bolt - frame.thunder <= 1);
  }
  assert.ok(frame.bolt >= 4);
  assert.equal(frame.bolt, frame.thunder);
  assert.equal(frame.active, false);
});

test("gusts bring wind and rain, muffled inside a barrel", () => {
  const cycle = weatherCycle(() => 0);
  const ride = { speed: 7, air: 0, lean: 0, recovery: 0, crest: 0, cover: 0 };
  const calm = surfMix(ride);
  cycle.preview();
  const weather = cycle.update(12, 0);
  const storm = surfMix({ ...ride, weather });
  const tube = surfMix({ ...ride, weather, cover: 1 });
  assert.equal(calm.rain, 0);
  assert.ok(storm.wind > calm.wind);
  assert.ok(storm.rain > tube.rain && tube.rain > 0);
  assert.ok(storm.wind > tube.wind);
});

test("a win clears the storm without restarting lightning", () => {
  const weather = weatherCycle(() => 0);
  weather.preview();
  weather.update(10, 0);
  weather.calm();
  assert.equal(weather.update(2.5, 0).strength, 0.5);
  assert.equal(weather.update(2.5, 0).active, false);
  assert.equal(weather.update(15, 0).bolt, 1);
});
