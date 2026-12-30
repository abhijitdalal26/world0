import { defaultLevels, type Levels } from "./audioLevels";
import { creatureSamples, type CreatureSound } from "./encounterAudio";
import type { WeatherFrame } from "./weather";
export type SurfSoundFrame = {
  weather?: WeatherFrame;
  snow?: number;
  speed: number;
  air: number;
  lean: number;
  recovery: number;
  crest: number;
  rise?: number;
  cover: number;
};
// Filter frequency, gain, onset, decay, optional ending frequency.
const effectsBank: Record<string, [number, number, number, number, number?]> = {
  splash: [920, 0.51, 0.018, 0.38],
  flyby: [760, 0.85, 0.62, 1.6, 135],
  rotor: [148, 0.54, 0.18, 1.9, 86],
  ignition: [210, 1.4, 0.04, 1.15, 62],
  takeoff: [1880, 0.3, 0.023, 0.16],
  cutback: [1250, 0.28, 0.032, 0.23],
  step: [510, 0.25, 0.009, 0.15],
  pickup: [1100, 0.39, 0.022, 0.32, 4900],
  depthCharge: [720, 0.86, 0.035, 0.59, 78],
  tidalGuard: [310, 0.62, 0.07, 0.65, 3100],
  ultimate: [1500, 1.24, 0.16, 1.3, 72],
  trident: [4600, 0.66, 0.034, 0.52, 110],
  harpoon: [3800, 0.35, 0.004, 0.18, 260],
  power: [380, 0.63, 0.08, 0.64, 3000],
  warning: [270, 0.85, 0.24, 1.24, 1650],
  slam: [670, 0.94, 0.03, 0.88, 94],
  impact: [1800, 0.92, 0.012, 0.48, 130],
  thunder: [340, 1.9, 0.055, 3.9, 49],
  crash: [940, 0.88, 0.035, 0.84, 260],
  grind: [2550, 0.49, 0.06, 0.69, 610],
  spin: [870, 0.37, 0.12, 0.48, 3100],
  combo: [1320, 0.32, 0.015, 0.34, 2640],
};
export type SurfSoundCue =
  | "flyby"
  | "rotor"
  | "ignition"
  | "takeoff"
  | "splash"
  | "cutback"
  | "step"
  | "pickup"
  | "harpoon"
  | "depthCharge"
  | "tidalGuard"
  | "ultimate"
  | "trident"
  | "power"
  | "warning"
  | "slam"
  | "impact"
  | "thunder"
  | "crash"
  | "grind"
  | "spin"
  | "combo";

const unit = (v: number) => Math.max(0, Math.min(1, v));

export function surfMix(frame: SurfSoundFrame) {
  const pace = unit((frame.speed - 2) / 15);
  const airborne = unit(frame.air * 2.5);
  const contact = frame.recovery > 0 ? 0.28 : 1 - airborne;
  const rail = Math.abs(frame.lean) * pace * contact;
  const tube = unit(frame.cover);
  const gust = frame.weather?.gust ?? 0;
  const snow = unit(frame.snow ?? 0);
  const dry = unit(snow / 0.26);
  const breaking = unit(frame.crest);
  const lift = unit(Math.abs(frame.rise ?? 0) / 1.6);
  return {
    wash:
      (0.046 + pace * 0.21 + breaking * 0.115 + rail * 0.13 + lift * 0.055) *
        contact +
      0.018,
    // Low water moving under the hull, strongest as the rider climbs a face.
    surge:
      contact * (0.14 * pace + 0.38 * lift + 0.29 * breaking + 0.48 * tube),
    // Leave the wind centered. Spray follows the loaded rail in stereo.
    washPan: -0.54 * frame.lean * pace * contact,
    washHz:
      (340 + pace * 470 + rail * 460 + breaking * 320) *
      (1 - tube * 0.35) *
      (frame.recovery ? 0.39 : 1),
    rain:
      (frame.weather?.strength ?? 0) *
      (1 - dry * dry * (3 - 2 * dry)) *
      (0.18 + 0.09 * gust) *
      (1 - tube * 0.6),
    wind:
      (0.018 + 0.045 * snow + 0.27 * gust + pace * 0.138 + airborne * 0.095) *
      (1 - tube * 0.64),
    windHz:
      (800 + 140 * snow - 370 * gust + pace * 1050 + airborne * 480) *
      (frame.recovery ? 0.26 : 1),
  };
}

// A deterministic noise bed (not a rhythm). Its stationary distribution has
// no distinct beginning/end; repeating it introduces no tonal seam.
export function surfNoise(frameCount: number) {
  const values = new Float32Array(frameCount);
  let state = 0xcac45f13;
  for (let i = 0; i < values.length; i++) {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    values[i] = ((state >>> 0) / 2147483648 - 1) * 0.8;
  }
  return values;
}

export function buildSurfEffects(
  context: BaseAudioContext,
  levels: Levels = defaultLevels,
) {
  const buffer = context.createBuffer(
    1,
    context.sampleRate * 3,
    context.sampleRate,
  );
  buffer.copyToChannel(surfNoise(buffer.length), 0);
  const source = context.createBufferSource(),
    master = context.createGain();
  source.buffer = buffer;
  source.loop = true;
  master.gain.value = 0;
  const ocean = context.createGain(),
    actions = context.createGain();
  ocean.gain.value = levels.surf / 100;
  actions.gain.value = levels.effects / 100;
  ocean.connect(master);
  actions.connect(master);

  // Dynamics compressor prevents distortion when booms, thunder, and trident
  // strikes overlap during intense Kraken phases.
  const bus =
    typeof context.createDynamicsCompressor === "function"
      ? (() => {
          const comp = context.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.knee.value = 18;
          comp.ratio.value = 6;
          comp.attack.value = 0.008;
          comp.release.value = 0.16;
          master.connect(comp);
          return comp;
        })()
      : master;

  // Filter a shared noise loop. The synth has no worklet,
  // JavaScript audio callback or timer to run every sample or frame.
  const spray = context.createStereoPanner?.();
  spray?.connect(ocean);
  const layer = (
    frequency: number,
    q: number,
    destination: AudioNode = ocean,
  ) => {
    const tone = context.createBiquadFilter(),
      gain = context.createGain();
    tone.type = "bandpass";
    tone.frequency.value = frequency;
    tone.Q.value = q;
    gain.gain.value = 0;
    source.connect(tone).connect(gain).connect(destination);
    return { tone, gain };
  };
  const wash = layer(530, 0.53, spray),
    surge = layer(136, 0.83),
    wind = layer(1460, 0.67),
    rain = layer(4700, 0.55);
  let heard: number | undefined;
  const bursts = new Map<AudioBufferSourceNode, () => void>();
  let connected = false,
    audible = false,
    serial = 0,
    lastBurst = -Infinity;
  source.start();
  function set(param: AudioParam, value: number, slew = 0.07) {
    const now = context.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, slew);
  }
  function update(frame: SurfSoundFrame) {
    if (!audible) return;
    const m = surfMix(frame);
    set(wash.gain.gain, m.wash);
    set(surge.gain.gain, m.surge, 0.14);
    if (spray) set(spray.pan, m.washPan, 0.11);
    set(wash.tone.frequency, m.washHz);
    set(wind.gain.gain, m.wind);
    set(wind.tone.frequency, m.windHz);
    set(rain.gain.gain, m.rain);
    const thunder = frame.weather?.thunder;
    if (thunder && heard !== undefined && thunder > heard) cue("thunder");
    heard = thunder;
  }
  // Optional tonal voice helper: layers pitched sub-bass, chimes, electric
  // snaps, or boss horns over the noise transients on real Web Audio contexts.
  function toneVoice(
    type: OscillatorType,
    startHz: number,
    endHz: number,
    peak: number,
    attack: number,
    duration: number,
    delay = 0,
    channel = actions,
  ) {
    if (typeof context.createOscillator !== "function") return;
    const now = context.currentTime + delay;
    const osc = context.createOscillator(),
      env = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, startHz), now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(24, endHz),
      now + duration,
    );
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(peak, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env).connect(channel);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function cue(kind: SurfSoundCue, force = 1, pan = 0) {
    const now = context.currentTime;
    const priority = ["warning", "slam", "impact", "crash", "thunder"].includes(
      kind,
    );
    // Reserve headroom for warnings, heavy hits and successful chains.
    // A simultaneous splash must not swallow the landing reward.
    const accent = priority || kind === "combo";
    if (
      !audible ||
      bursts.size >= (accent ? 8 : 5) ||
      (!accent && now - lastBurst < 0.065)
    )
      return;
    lastBurst = now;
    const intensity =
      (0.45 + 0.55 * unit(force)) * (kind === "pickup" ? 0.62 : 1);
    const [freq, peak, attack, duration, end = freq * 0.52] = effectsBank[kind];
    const noise = context.createBufferSource(),
      tone = context.createBiquadFilter(),
      envelope = context.createGain();
    const panner =
      pan !== 0 && typeof context.createStereoPanner === "function"
        ? context.createStereoPanner()
        : null;
    if (panner) panner.pan.value = Math.max(-1, Math.min(1, pan));
    tone.type = "bandpass";
    tone.Q.value = kind === "pickup" || kind === "warning" ? 4 : 0.55;
    tone.frequency.setValueAtTime(freq, now);
    tone.frequency.exponentialRampToValueAtTime(end, now + duration);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(peak * intensity, now + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.buffer = buffer;
    if (kind === "flyby" || kind === "rotor") {
      noise.loop = true;
      if (kind === "flyby" && panner) {
        panner.pan.setValueAtTime(0.91, now);
        panner.pan.linearRampToValueAtTime(-0.91, now + 1.42);
      }
      if (kind === "rotor") {
        for (let i = 0; i < 19; i++) {
          const time = now + 0.18 + i * 0.084;
          envelope.gain.exponentialRampToValueAtTime(0.43 * intensity, time);
          envelope.gain.exponentialRampToValueAtTime(
            0.12 * intensity,
            time + 0.04,
          );
        }
      }
    }
    if (kind === "thunder") {
      noise.loop = true;
      noise.playbackRate.value = 0.45;
      tone.type = "lowpass";
      envelope.gain.exponentialRampToValueAtTime(0.95, now + 0.22);
      envelope.gain.exponentialRampToValueAtTime(1.36, now + 0.51);
      envelope.gain.exponentialRampToValueAtTime(0.52, now + 1.48);
    }
    noise.connect(tone).connect(envelope);
    const channel = kind === "splash" || kind === "thunder" ? ocean : actions;
    if (panner) envelope.connect(panner).connect(channel);
    else envelope.connect(channel);
    const done = () => {
      bursts.delete(noise);
      noise.disconnect();
      tone.disconnect();
      envelope.disconnect();
      panner?.disconnect();
    };
    bursts.set(noise, done);
    noise.onended = done;
    // Diversify the transients without another sound file/noise allocation.
    noise.start(now, (++serial * 0.618) % 1.65, duration);
    noise.stop(now + duration);

    // Short tonal accents sit underneath the noise transients.
    switch (kind) {
      case "pickup":
        toneVoice("triangle", 523.25, 659.25, 0.22 * intensity, 0.01, 0.16, 0);
        toneVoice("sine", 783.99, 1046.5, 0.2 * intensity, 0.015, 0.28, 0.055);
        break;
      case "power":
        toneVoice("triangle", 329.63, 659.25, 0.2 * intensity, 0.03, 0.36);
        toneVoice("sine", 493.88, 987.77, 0.16 * intensity, 0.04, 0.46, 0.05);
        break;
      case "tidalGuard":
        toneVoice("sine", 246.94, 493.88, 0.22 * intensity, 0.04, 0.45);
        toneVoice(
          "triangle",
          369.99,
          739.99,
          0.15 * intensity,
          0.05,
          0.5,
          0.04,
        );
        break;
      case "spin":
        toneVoice("sine", 260, 620, 0.12 * intensity, 0.04, 0.34);
        break;
      case "takeoff":
        toneVoice("sine", 190, 420, 0.11 * intensity, 0.015, 0.14);
        break;
      case "splash":
        toneVoice("sine", 118, 42, 0.22 * intensity, 0.01, 0.24, 0, channel);
        break;
      case "crash":
      case "slam":
        toneVoice("sine", 132, 32, 0.46 * intensity, 0.012, 0.55);
        toneVoice("triangle", 96, 28, 0.24 * intensity, 0.018, 0.45);
        break;
      case "depthCharge":
        toneVoice("sine", 160, 30, 0.48 * intensity, 0.015, 0.62);
        toneVoice("sawtooth", 140, 48, 0.14 * intensity, 0.02, 0.38);
        break;
      case "ultimate":
        toneVoice("sine", 180, 28, 0.54 * intensity, 0.04, 1.05);
        toneVoice("sawtooth", 220, 110, 0.14 * intensity, 0.08, 0.72);
        toneVoice("triangle", 440, 880, 0.12 * intensity, 0.1, 0.65, 0.12);
        break;
      case "impact":
        toneVoice("sine", 185, 52, 0.32 * intensity, 0.005, 0.18);
        toneVoice("triangle", 520, 140, 0.14 * intensity, 0.004, 0.09);
        break;
      case "harpoon":
        toneVoice("triangle", 390, 95, 0.16 * intensity, 0.003, 0.11);
        toneVoice("triangle", 760, 210, 0.12 * intensity, 0.003, 0.07);
        break;
      case "trident":
        toneVoice("triangle", 1120, 340, 0.13 * intensity, 0.004, 0.18);
        toneVoice("sine", 1840, 480, 0.055 * intensity, 0.003, 0.12, 0.03);
        toneVoice("sine", 140, 44, 0.24 * intensity, 0.01, 0.28);
        break;
      case "warning":
        // Ominous low brass swell for incoming Kraken attacks.
        toneVoice("sawtooth", 82.41, 77.78, 0.16 * intensity, 0.22, 1.15);
        toneVoice("sawtooth", 123.47, 116.54, 0.1 * intensity, 0.24, 1.08);
        break;
      case "flyby":
        toneVoice("triangle", 164, 82, 0.15 * intensity, 0.62, 1.55);
        break;
      case "rotor":
        toneVoice("sine", 67, 61, 0.1 * intensity, 0.26, 1.8);
        break;
      case "ignition":
        toneVoice("sine", 95, 290, 0.24 * intensity, 0.04, 0.65);
        break;
      case "cutback":
        toneVoice("sine", 340, 175, 0.11 * intensity, 0.012, 0.16);
        break;
      case "combo": {
        // Ascending harmonic stinger scaled by combo intensity (1x/2x/3x).
        const mult = 1 + 0.25 * Math.min(2, Math.max(0, Math.round(force) - 1));
        toneVoice(
          "triangle",
          523.25 * mult,
          523.25 * mult,
          0.18,
          0.01,
          0.22,
          0,
        );
        toneVoice(
          "sine",
          659.25 * mult,
          659.25 * mult,
          0.16,
          0.015,
          0.28,
          0.045,
        );
        toneVoice("sine", 783.99 * mult, 1046.5 * mult, 0.14, 0.02, 0.38, 0.09);
        break;
      }
    }
  }
  const samples = creatureSamples(context, actions);
  function mute() {
    samples.mute();
    audible = false;
    master.gain.cancelScheduledValues(context.currentTime);
    // Reset the intrinsic gain as well as its timeline before suspending.
    master.gain.value = 0;
    master.gain.setValueAtTime(0, context.currentTime);
    for (const [noise, done] of bursts) {
      noise.onended = null;
      try {
        noise.stop();
      } catch {}
      done();
    }
    lastBurst = -Infinity;
    heard = undefined;
    if (connected) {
      bus.disconnect(context.destination);
      connected = false;
    }
  }
  return {
    update,
    cue,
    sample: samples.play,
    setLevels(next: Levels) {
      set(ocean.gain, next.surf / 100, 0.025);
      set(actions.gain, next.effects / 100, 0.025);
    },
    play() {
      if (!connected) {
        bus.connect(context.destination);
        connected = true;
      }
      audible = true;
      const now = context.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(0, now);
      master.gain.setTargetAtTime(0.48, now, 0.045);
    },
    mute,
    dispose() {
      mute();
      try {
        source.stop();
      } catch {}
      source.disconnect();
      spray?.disconnect();
      wash.tone.disconnect();
      wash.gain.disconnect();
      surge.tone.disconnect();
      surge.gain.disconnect();
      wind.tone.disconnect();
      wind.gain.disconnect();
      rain.tone.disconnect();
      rain.gain.disconnect();
      ocean.disconnect();
      actions.disconnect();
      master.disconnect();
      if (bus !== master) bus.disconnect();
    },
  };
}

export type SurfSoundOptions = {
  levels?: Levels;
  enabled: boolean;
  createContext: () => AudioContext;
  onFailure?: () => void;
};

// The game calls resume only from its Ride/Resume controls. A saved opt-in
// never starts a context during initial rendering or from its animation loop.
export function createSurfSound(options: SurfSoundOptions) {
  let levels = options.levels ?? defaultLevels;
  let enabled = options.enabled,
    active = false,
    generation = 0;
  let context: AudioContext | null = null;
  let effects: ReturnType<typeof buildSurfEffects> | null = null;
  function pause() {
    active = false;
    generation++;
    effects?.mute();
    if (context && context.state !== "closed")
      void context.suspend().catch(() => {});
  }
  function dispose() {
    pause();
    effects?.dispose();
    effects = null;
    const old = context;
    context = null;
    if (old && old.state !== "closed") void old.close().catch(() => {});
  }
  function fail() {
    enabled = false;
    dispose();
    options.onFailure?.();
  }
  return {
    resume() {
      if (!enabled || active) return;
      active = true;
      const run = ++generation;
      try {
        context ??= options.createContext();
        effects ??= buildSurfEffects(context, levels);
        // Resume in the gesture's synchronous stack; don't await setup first.
        void context
          .resume()
          .then(() => {
            if (run === generation && active && enabled) effects?.play();
          })
          .catch(() => {
            if (run === generation) fail();
          });
      } catch {
        fail();
      }
    },
    pause,
    dispose,
    setLevels(next: Levels) {
      levels = next;
      effects?.setLevels(next);
    },
    setEnabled(value: boolean) {
      enabled = value;
      if (!enabled) dispose();
    },
    update(frame: SurfSoundFrame) {
      if (active && context?.state === "running") effects?.update(frame);
    },
    sample(name: CreatureSound) {
      if (active && context?.state === "running") void effects?.sample(name);
    },
    cue(kind: SurfSoundCue, force?: number, pan?: number) {
      if (active && context?.state === "running")
        effects?.cue(kind, force, pan);
    },
  };
}
