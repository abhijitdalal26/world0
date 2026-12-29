import test from "node:test";
import assert from "node:assert/strict";
import { battleMix, rideMusic, soundtrack } from "../src/surf/rideMusic";
import { defaultLevels, audioLevels, mixKey } from "../src/surf/audioLevels";
import { createRideScore } from "../src/surf/rideScore";
import { encounterAudio } from "../src/surf/encounterAudio";

const boss = { hp: 100, hearts: 3, seconds: 1, cue: "", returning: false };

test("combat overrides daylight until victory, wipeout or leaving the basin", () => {
  assert.equal(soundtrack(0), "island-current");
  assert.equal(soundtrack(1), "night-drift");
  assert.equal(soundtrack(1, boss), "undertow");
  assert.equal(soundtrack(1, undefined, true), "exploration");
  assert.equal(soundtrack(1, boss, true), "undertow");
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
    output = param(),
    gain = param();
  let gains = 0;
  let starts = 0,
    stops = 0;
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
        stop() {
          stops++;
        },
        start() {
          starts++;
        },
      };
    }
    createGain() {
      return { ...node, gain: gains++ === 0 ? output : gain };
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
    music.setVolume(0);
    assert.equal(output.ramps.at(-1), 0);
    update(38, true);
    assert.ok(gain.ramps.at(-1)! < 0.12);
    update(38);
    assert.equal(gain.ramps.at(-1), battleMix(38).volume);
    music.setVolume(50);
    assert.equal(output.ramps.at(-1), 0.875);
    assert.equal(gain.ramps.at(-1), battleMix(38).volume);
    update(1);
    update(1);
    assert.deepEqual(rate.ramps, [battleMix(38).rate, battleMix(1).rate]);
    assert.equal(starts, 1);
    // Keep the boss score playing during a pending transition. Reversing
    // direction while loading should not rewind the battle.
    music.update(1, 0, false, false);
    assert.equal(stops, 0);
    update(1);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(starts, 1);
    assert.equal(stops, 0);
    music.update(1, 0, false, false);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(starts, 2);
    assert.equal(stops, 1);
    assert.equal(gain.ramps.at(-1), 0.165);
  } finally {
    music.stop();
    Object.assign(globalThis, previous);
    if (!previous.AudioContext)
      Reflect.deleteProperty(globalThis, "AudioContext");
  }
});

test("volume percentages clamp without losing independent mute settings", () => {
  assert.deepEqual(audioLevels({ music: 105, surf: -3, effects: NaN }), {
    music: 100,
    surf: 0,
    effects: defaultLevels.effects,
  });
  assert.deepEqual(audioLevels(null), defaultLevels);
});

test("mix survives a new ride and reload, including zero, and tolerates broken storage", () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const data = new Map([[mixKey, "corrupted"]]);
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
      },
    });
    const hud = createRideScore();
    assert.deepEqual(hud.getSnapshot().levels, defaultLevels);
    const mix = { music: 61, surf: 0, effects: 40 };
    hud.setLevels(mix);
    hud.reset();
    assert.deepEqual(hud.getSnapshot().levels, mix);
    assert.deepEqual(createRideScore().getSnapshot().levels, mix);
  } finally {
    if (previous) Object.defineProperty(globalThis, "localStorage", previous);
    else Reflect.deleteProperty(globalThis, "localStorage");
  }
});
