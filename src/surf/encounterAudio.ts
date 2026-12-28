import type { BossState } from "./kraken";
import type { SurfSoundCue } from "./sound";

export type CreatureSound = "roar" | "submerge";
export function encounterAudio(
  cue: (kind: SurfSoundCue) => void,
  play: (name: CreatureSound) => void,
) {
  let previous: BossState | undefined,
    warned = false,
    lastStep = 0;
  return {
    reset() {
      previous = undefined;
      warned = false;
      lastStep = 0;
    },
    walk(phase: number) {
      const foot = Math.floor(phase / Math.PI);
      if (foot !== lastStep) cue("step");
      lastStep = foot;
    },
    update(state: BossState | undefined, warning: boolean) {
      if (state) {
        if (!previous || state.seconds < previous.seconds) play("roar");
        else if (!state.hp && previous.hp) play("submerge");
        else if (state.hearts < previous.hearts) cue("crash");
        else if (state.hp < previous.hp) cue("impact");
        else if (warning && !warned) cue("warning");
        else if (!warning && warned && state.hp && state.hearts) cue("slam");
      }
      previous = state;
      warned = warning;
    },
  };
}

// Short creature samples share the effects context, master bus and pause state.
export function creatureSamples(context: BaseAudioContext, master: GainNode) {
  const clips = new Map<CreatureSound, Promise<AudioBuffer>>();
  let generation = 0;
  const active = new Set<AudioBufferSourceNode>();
  return {
    async play(name: CreatureSound) {
      const turn = ++generation;
      try {
        let clip = clips.get(name);
        if (!clip) {
          clip = fetch("./audio/" + name + ".mp3")
            .then((r) => r.arrayBuffer())
            .then((b) => context.decodeAudioData(b));
          clips.set(name, clip);
        }
        const data = await clip;
        if (turn !== generation || context.state !== "running") return;
        const voice = context.createBufferSource();
        voice.buffer = data;
        voice.connect(master);
        active.add(voice);
        voice.onended = () => {
          active.delete(voice);
          voice.disconnect();
        };
        voice.start();
      } catch {
        clips.delete(name);
      }
    },
    mute() {
      generation++;
      for (const voice of active) voice.stop();
      active.clear();
    },
  };
}
