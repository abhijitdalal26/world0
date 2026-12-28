import type { BossState } from "./kraken";

export type Track = "island-current" | "night-drift" | "undertow" | "beacon";
export function soundtrack(night: number, boss?: BossState): Track | null {
  if (boss) {
    if (!boss.hearts) return null;
    return boss.hp ? "undertow" : "beacon";
  }
  return night > 0.5 ? "night-drift" : "island-current";
}

// A context unlocked by the music button lets a wave or lighting transition
// change the score without a second user gesture. Only decode tracks on demand.
export function rideMusic(onChange: (playing: boolean) => void) {
  let ctx: AudioContext | undefined, gain: GainNode | undefined;
  let playing: AudioBufferSourceNode | undefined;
  let target: Track | null = "island-current",
    volume = 0.26,
    paused = true;
  let generation = 0;
  function stop() {
    generation++;
    paused = true;
    if (ctx) void ctx.close().catch(() => {});
    ctx = playing = gain = undefined;
    onChange(false);
  }
  async function change() {
    const context = ctx,
      track = target,
      request = ++generation;
    if (!context) return;
    const old = playing,
      previous = gain;
    if (previous && old) {
      previous.gain.setTargetAtTime(
        0,
        context.currentTime,
        track === "beacon" ? 0.07 : 0.28,
      );
      old.stop(context.currentTime + 1.6);
      gain = playing = undefined;
    }
    if (!track) return;
    try {
      const res = await fetch("./audio/" + track + ".mp3");
      if (!res.ok) throw Error("Music unavailable");
      const data = await res.arrayBuffer();
      if (request !== generation) return;
      const buffer = await context.decodeAudioData(data);
      if (request !== generation) return;
      playing = context.createBufferSource();
      gain = context.createGain();
      playing.buffer = buffer;
      playing.loop = track !== "beacon";
      gain.gain.value = 0;
      playing.connect(gain).connect(context.destination);
      gain.gain.setTargetAtTime(
        volume,
        context.currentTime,
        track === "beacon" ? 0.04 : 0.29,
      );
      playing.start();
    } catch {
      if (request === generation) stop();
    }
  }
  function resume() {
    if (!ctx || !paused) return;
    paused = false;
    const audio = ctx;
    void audio.resume().catch(() => {
      if (audio === ctx) stop();
    });
  }
  return {
    toggle() {
      if (ctx) return stop();
      try {
        ctx = new AudioContext();
        onChange(true);
        resume();
        void change();
      } catch {
        stop();
      }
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
    ) {
      const next = soundtrack(night, boss);
      const level = warning
        ? 0.115
        : land
          ? 0.15
          : cover > 0.35
            ? 0.12
            : boss?.vulnerable && boss.hp
              ? 0.16
              : boss?.hp && boss.hp <= 40
                ? 0.31
                : boss?.hp && boss.hp <= 70
                  ? 0.28
                  : 0.255;
      if (volume !== level) {
        volume = level;
        if (ctx && gain)
          gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.115);
      }
      if (next !== target) {
        target = next;
        void change();
      }
    },
  };
}
