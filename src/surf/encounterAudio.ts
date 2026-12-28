import type { BossState } from "./kraken";
import type { SurfSoundCue } from "./sound";

export type CreatureSound = "roar" | "submerge" | "snarl" | "bellow";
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
        else if (state.hp < previous.hp) {
          const exposed = state.vulnerable && !previous.vulnerable;
          cue(exposed ? "power" : "impact");
          // One call on the crossing, with a distinct timbre for each form.
          if (previous.hp > 70 && state.hp <= 70 && state.hp > 40)
            play("snarl");
          else if (previous.hp <= 70 && previous.hp > 40 && state.hp <= 40)
            play("bellow");
        } else if (warning && !warned) cue("warning");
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
      const source = name === "submerge" ? name : "roar";
      try {
        let clip = clips.get(source);
        if (!clip) {
          clip = fetch("./audio/" + source + ".mp3")
            .then((r) => r.arrayBuffer())
            .then((b) => context.decodeAudioData(b));
          clips.set(source, clip);
        }
        const data = await clip;
        if (turn !== generation || context.state !== "running") return;
        const voice = context.createBufferSource();
        voice.buffer = data;
        voice.playbackRate.value =
          name === "snarl" ? 1.27 : name === "bellow" ? 0.78 : 1;
        voice.connect(master);
        active.add(voice);
        voice.onended = () => {
          active.delete(voice);
          voice.disconnect();
        };
        voice.start();
      } catch {
        clips.delete(source);
      }
    },
    mute() {
      generation++;
      for (const voice of active) voice.stop();
      active.clear();
    },
  };
}
