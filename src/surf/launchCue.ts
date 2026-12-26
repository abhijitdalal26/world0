// A read-only instrument, not a second jump simulation. The crest hint
// highlights extra lift; charging and popping on flat water still works.
type JumpState = {
  charge: number;
  air: number;
  recovery: number;
  grab: boolean;
  jumpInputConsumed: boolean;
};
const cues = {
  idle: "Hold + release",
  rearm: "Release + hold",
  loading: "Charging",
  loaded: "Release to pop",
  lip: "Lip! Release",
  air: "Hold for grab",
  grabbed: "Grab set",
  recovery: "Recovering",
} as const;

export function launchCue(state: JumpState, crest: number) {
  const phase =
    state.recovery > 0
      ? "recovery"
      : state.air > 0
        ? state.grab
          ? "grabbed"
          : "air"
        : state.jumpInputConsumed
          ? "rearm"
          : state.charge <= 0
            ? "idle"
            : state.charge > 0.25 && crest > 0.72
              ? "lip"
              : state.charge >= 1
                ? "loaded"
                : "loading";
  const loading = phase === "loading" || phase === "loaded" || phase === "lip";
  return {
    phase,
    label: cues[phase],
    fill: loading ? Math.min(1, state.charge) : 0,
  };
}
