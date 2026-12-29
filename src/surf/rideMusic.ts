import { defaultLevels } from "./audioLevels";
import type { BossState } from "./kraken";

export type Track =
  "island-current" | "night-drift" | "undertow" | "beacon" | "exploration";
export function soundtrack(
  night: number,
  boss?: BossState,
  cruise = false,
): Track | null {
  if (boss) {
    if (!boss.hearts) return null;
    return boss.hp ? "undertow" : "beacon";
  }
  if (cruise) return "exploration";
  return night > 0.5 ? "night-drift" : "island-current";
}

// A single continuous performance. Ease in the percussion and low end as
// health drops, with an extra lift at each change of attack pattern.
export function battleMix(hp: number) {
  const damage = 1 - Math.min(100, Math.max(0, hp)) / 100;
  const intensity =
    damage * 0.68 + (hp <= 70 ? 0.13 : 0) + (hp <= 40 ? 0.19 : 0);
  return {
    rate: 0.95 + intensity * 0.17,
    cutoff: 3400 * 5 ** intensity,
    bass: -2 + 5.5 * intensity,
    volume: 0.235 + intensity * 0.145,
  };
}

function scoreFilter(
  context: AudioContext,
  source: AudioBufferSourceNode,
  gain: GainNode,
) {
  const air = context.createBiquadFilter(),
    drum = context.createBiquadFilter();
  air.type = "lowpass";
  air.Q.value = -3;
  drum.type = "lowshelf";
  drum.frequency.value = 155;
  source.connect(air).connect(drum).connect(gain);
  return (mix: ReturnType<typeof battleMix>, initial = false) => {
    const time = context.currentTime;
    // Set the very first values before playback, including a late unmute.
    // Later changes glide across the phrase, never restarting the loop.
    function steer(param: AudioParam, target: number, seconds: number) {
      if (initial) param.value = target;
      else param.setTargetAtTime(target, time, seconds);
    }
    steer(source.playbackRate, mix.rate, 0.92);
    steer(air.frequency, Math.min(mix.cutoff, context.sampleRate * 0.45), 0.52);
    steer(drum.gain, mix.bass, 0.44);
  };
}

// A context unlocked by the first ride input lets a wave or lighting transition
// change the score without a second user gesture. Only decode tracks on demand.
export function rideMusic(
  onChange: (playing: boolean) => void,
  level = defaultLevels.music,
) {
  // Apply user volume after adaptive fades so it also covers outgoing tracks.
  let output: GainNode | undefined;
  const masterLevel = () => (level * 1.75) / 100;
  let ctx: AudioContext | undefined, gain: GainNode | undefined;
  let playing: AudioBufferSourceNode | undefined;
  let audible: Track | undefined;
  let moodFilter: BiquadFilterNode | undefined;
  let target: Track | null = "island-current",
    volume = 0.26,
    paused = true;
  let generation = 0;
  let hp = 100,
    mix = battleMix(hp);
  let shape: ReturnType<typeof scoreFilter> | undefined;
  function stop() {
    enabled = false;
    generation++;
    paused = true;
    if (ctx) void ctx.close().catch(() => {});
    shape = undefined;
    moodFilter = undefined;
    audible = undefined;
    ctx = playing = gain = output = undefined;
    onChange(false);
  }
  async function change() {
    const context = ctx,
      track = target,
      request = ++generation;
    if (!context) return;
    // Keep the outgoing track alive during fetch/decode. Reversing a
    // pending change (e.g. a brief cruise) keeps the current playhead.
    if (track === audible) return;
    const fadeOut = () => {
      if (gain && playing) {
        gain.gain.setTargetAtTime(
          0,
          context.currentTime,
          track === "beacon" ? 0.07 : 0.38,
        );
        playing.stop(context.currentTime + 2);
      }
      audible = shape = moodFilter = gain = playing = undefined;
    };
    if (!track) return fadeOut();
    try {
      const res = await fetch(
        track === "exploration"
          ? "./exploration.mp3"
          : "./audio/" + track + ".mp3",
      );
      if (!res.ok) throw Error("Music unavailable");
      const data = await res.arrayBuffer();
      if (request !== generation) return;
      const buffer = await context.decodeAudioData(data);
      if (request !== generation) return;
      fadeOut();
      audible = track;
      playing = context.createBufferSource();
      gain = context.createGain();
      playing.buffer = buffer;
      playing.loop = track !== "beacon";
      gain.gain.value = 0;
      if (track === "undertow") {
        shape = scoreFilter(context, playing, gain);
        shape(mix, true);
        moodFilter = undefined;
      } else {
        // Muffle the score while the rider is inside the curl or submerged.
        const filter = context.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 18000;
        filter.Q.value = 0.7;
        playing.connect(filter).connect(gain);
        moodFilter = filter;
      }
      gain.connect(output!);
      gain.gain.setTargetAtTime(
        volume,
        context.currentTime,
        track === "beacon" ? 0.04 : 0.29,
      );
      playing.start();
    } catch {
      if (request === generation && (!playing || audible === track)) stop();
    }
  }
  let enabled = true;
  function resume() {
    if (!enabled || !paused || level === 0) return;
    if (!ctx) {
      try {
        ctx = new AudioContext();
        output = ctx.createGain();
        output.gain.value = masterLevel();
        output.connect(ctx.destination);
        void change();
      } catch {
        stop();
        return;
      }
    }
    paused = false;
    const audio = ctx;
    void audio.resume().catch(() => {
      if (audio === ctx) stop();
    });
  }
  return {
    setVolume(value: number) {
      level = value;
      if (ctx && output)
        output.gain.setTargetAtTime(masterLevel(), ctx.currentTime, 0.025);
    },
    toggle() {
      if (enabled) return stop();
      enabled = true;
      onChange(true);
      resume();
    },
    pause() {
      paused = true;
      if (ctx) void ctx.suspend().catch(() => {});
    },
    resume,
    stop,
    update(
      night: number,
      cover: number,
      land: boolean,
      warning: boolean,
      boss?: BossState,
      quiet = false,
      submerged = false,
      cruise = false,
    ) {
      const next =
        quiet && !cruise ? "night-drift" : soundtrack(night, boss, cruise);
      if (boss && next === "undertow" && hp !== boss.hp) {
        hp = boss.hp;
        mix = battleMix(hp);
        shape?.(mix);
      }
      if (ctx && moodFilter) {
        const cutoff = submerged
          ? 420
          : cover > 0.25
            ? 1400 + (1 - Math.min(1, cover)) * 2200
            : land
              ? 6800
              : 18000;
        moodFilter.frequency.setTargetAtTime(cutoff, ctx.currentTime, 0.14);
      }
      // Duck quickly before a hit and recover more slowly so the slam
      // remains distinct even with the final phase's stronger bass.
      const level = warning
        ? 0.105
        : next === "exploration"
          ? 0.39
          : quiet
            ? 0.16
            : next === "undertow"
              ? mix.volume
              : next === "night-drift"
                ? land
                  ? 0.11
                  : cover > 0.35
                    ? 0.085
                    : 0.165
                : land
                  ? 0.15
                  : cover > 0.35
                    ? 0.12
                    : 0.255;
      if (volume !== level) {
        volume = level;
        if (ctx && gain && next === audible)
          gain.gain.setTargetAtTime(
            volume,
            ctx.currentTime,
            warning ? 0.055 : 0.32,
          );
      }
      if (next !== target) {
        target = next;
        void change();
      }
    },
  };
}
