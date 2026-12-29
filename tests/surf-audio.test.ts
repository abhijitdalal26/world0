import test from "node:test";
import assert from "node:assert/strict";
import { battleMix, rideMusic, soundtrack } from "../src/surf/rideMusic";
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

test("Undertow gains momentum on each hit, with bigger lifts at 70 and 40", () => {
  let previous = battleMix(100);
  for (let hp = 99; hp > 0; hp--) {
    const mix = battleMix(hp);
    assert.ok(mix.rate > previous.rate);
    assert.ok(mix.cutoff > previous.cutoff && mix.bass > previous.bass);
    assert.ok(mix.volume > previous.volume && mix.volume < 0.4);
    assert.equal(mix.rate - previous.rate > 0.02, hp === 70 || hp === 40);
    previous = mix;
  }
});

test("late unmute, phase transitions and warning ducks share a single battle source", async () => {
  const param = () => ({
    value: 0,
    ramps: [] as number[],
    setTargetAtTime(target: number) {
      this.ramps.push(target);
    },
  });
  const node = { connect: (target: unknown) => target };
  const rate = param(),
    gain = param();
  let starts = 0;
  class Audio {
    currentTime = 0;
    sampleRate = 44100;
    async resume() {}
    async close() {}
    async decodeAudioData() {
      return {};
    }
    createBufferSource() {
      return {
        ...node,
        playbackRate: rate,
        start() {
          starts++;
        },
      };
    }
    createGain() {
      return { ...node, gain };
    }
    createBiquadFilter() {
      return { ...node, frequency: param(), gain: param(), Q: param() };
    }
  }
  const previous = {
    AudioContext: globalThis.AudioContext,
    fetch: globalThis.fetch,
  };
  Object.assign(globalThis, {
    AudioContext: Audio,
    fetch: async () => new Response(""),
  });
  const music = rideMusic(() => {});
  const update = (hp: number, warning = false) =>
    music.update(0, 0, false, warning, { ...boss, hp });
  try {
    update(65);
    music.resume();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(rate.value, battleMix(65).rate);
    update(38, true);
    assert.ok(gain.ramps.at(-1)! < 0.12);
    update(38);
    assert.equal(gain.ramps.at(-1), battleMix(38).volume);
    update(1);
    update(1);
    assert.deepEqual(rate.ramps, [battleMix(38).rate, battleMix(1).rate]);
    assert.equal(starts, 1);
  } finally {
    music.stop();
    Object.assign(globalThis, previous);
    if (!previous.AudioContext)
      Reflect.deleteProperty(globalThis, "AudioContext");
  }
});
