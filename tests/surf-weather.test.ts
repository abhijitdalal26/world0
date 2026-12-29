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

test("the Kraken gathers clouds, rain and lightning as health falls", () => {
  const w = weatherCycle(() => 0);
  const phase = (hp: number) => ({ ...w.update(5, 0, false, hp) });
  const start = phase(100),
    ink = phase(70),
    storm = phase(40),
    final = phase(1);
  assert.ok(
    start.strength > 0 &&
      start.strength < ink.strength &&
      ink.strength < storm.strength,
  );
  assert.ok(start.darkness < ink.darkness && ink.darkness < storm.darkness);
  assert.equal(final.darkness, 1);
  assert.ok(final.bolt > 0 && final.thunder > 0);
  w.calm();
  assert.equal(w.update(2.5, 0).darkness, 0.5);
  assert.equal(w.update(2.5, 0).darkness, 0);
  assert.equal(w.frame.active, false);
});

test("retreat or defeat fades the den without clearing an existing squall", () => {
  const w = weatherCycle(() => 0);
  w.preview();
  w.update(10, 0, true, 20);
  for (let i = 0; i < 90; i++)
    assert.equal(w.update(0.1, 0, true, 20).flash, 0);
  assert.equal(w.frame.darkness > 0, true);
  w.update(6, 0);
  assert.equal(w.frame.darkness, 0);
  assert.equal(w.frame.strength, 1);
  w.update(23, 0);
  assert.equal(w.frame.active, false);
});

test("a long fight sustains its own storm without doubling lightning", () => {
  const w = weatherCycle(() => 0);
  let prev = -Infinity,
    bolt = 0;
  for (let i = 0; i < 1600; i++) {
    const f = w.update(0.1, 0, false, 10);
    if (i > 60) assert.equal(f.strength, 1);
    if (f.bolt > bolt) {
      assert.ok(f.time - prev >= 4);
      prev = f.time;
      bolt = f.bolt;
    }
    assert.ok(f.bolt - f.thunder <= 1);
  }
  assert.ok(bolt > 20);
  w.reset();
  assert.equal(w.frame.darkness, 0);
});

test("Kraken swell grows through every phase, even during an existing squall", () => {
  for (const storm of [false, true]) {
    const w = weatherCycle(() => 0);
    if (storm) {
      w.preview();
      w.update(10, 0);
    }
    let lastOpen = 1,
      lastRamp = 1;
    for (const hp of [100, 70, 40, 1]) {
      const { strength, darkness } = w.update(5, 0, false, hp);
      const open = swellScale(strength, darkness);
      const ramp = swellScale(strength, darkness, 1);
      assert.ok(open > lastOpen && ramp > lastRamp);
      assert.ok(open > swellScale(strength, darkness, 4));
      assert.ok(ramp < swellScale(strength, darkness, 4));
      lastOpen = open;
      lastRamp = ramp;
    }
    assert.equal(lastOpen, 2.1);
    assert.equal(lastRamp, 1.3);
    w.calm();
    for (let i = 0; i < 50; i++) {
      const { strength, darkness } = w.update(0.1, 0);
      const next = swellScale(strength, darkness);
      assert.ok(next <= lastOpen && lastOpen - next < 0.04);
      lastOpen = next;
    }
    assert.equal(lastOpen, 1);
  }
});

test("storm trains surge offshore and subside without swamping ramp tips", () => {
  const sea = Array.from({ length: 480 }, (_, i) =>
    swellScale(1, 0, Infinity, i / 10),
  );
  assert.ok(Math.max(...sea) > 2.25 && Math.min(...sea) <= 1.54);
  assert.ok(sea.every((v, i) => i === 0 || Math.abs(v - sea[i - 1]) < 0.09));
  assert.equal(swellScale(1, 0, 1, 2.35), 1.2);
});
