import { Vector4 } from "three";
import type { Ride } from "./ride";
import { riderScale } from "./mapWater";

export type Attack = "slam" | "ink" | "undertow";

// One simulation clock for limb anticipation, shader tracks and collision.
// Lock the ink lanes on the warning frame so steering can beat the attack.
export function krakenAttacks() {
  const water = new Vector4(0, 0, 0, 0);
  let at = Infinity,
    count = 0,
    kind: Attack = "slam",
    angle = 0,
    passed = false,
    warned = false,
    radius = 0;
  let previous = 0,
    phase = 1;
  // Lock each warning to a single attack. Health changes select the next
  // pattern only after the current wave has crossed the entire basin.
  const patterns: Attack[][] = [
    ["slam"],
    ["ink", "slam"],
    ["undertow", "slam", "ink", "undertow"],
  ];
  function reset(t = Infinity) {
    previous = t;
    phase = 1;
    at = t + 6;
    kind = "slam";
    count = radius = 0;
    passed = warned = false;
    water.set(0, 0, 0, 0);
  }
  function update(
    r: Ride,
    hp: number,
    x: number,
    z: number,
    safe: boolean,
    guard: boolean,
  ) {
    const t = r.elapsed,
      dt = Math.min(0.08, t - previous);
    previous = t;
    if (t > at + 4.7) {
      const nextPhase = hp <= 40 ? 3 : hp <= 70 ? 2 : 1;
      if (phase !== nextPhase) count = 0;
      phase = nextPhase;
      const pattern = patterns[phase - 1];
      kind = pattern[count++ % pattern.length];
      at = t + (phase === 3 ? 2.4 : phase === 2 ? 3 : 3.6);
      passed = false;
    }
    const lead = kind === "undertow" ? 2.3 : 1.8;
    const age = t - at;
    if (!warned && age >= -lead) angle = Math.atan2(x, z);
    warned = age >= -lead && age < 0;
    radius = age >= 0 ? 2.7 + age * 5 : 0;
    const distance = Math.hypot(x, z);
    water.set(
      warned || radius ? (kind === "slam" ? 1 : kind === "ink" ? 2 : 3) : 0,
      radius,
      angle,
      age,
    );
    const exposed = !safe && !guard && r.air < 0.68;
    if (warned && kind === "undertow" && exposed && distance > 4) {
      const pull = (dt * 2.8 * (1 + age / lead)) / (distance * riderScale);
      r.x -= x * pull;
      r.z -= z * pull;
    }
    if (passed || !radius || distance > radius) return;
    passed = true;
    if (safe) return;
    if (guard) return "Blocked";
    if (!exposed) return "Cleared";
    // Match the eight open channels between the painted ink streaks.
    if (kind === "ink") {
      if (Math.cos(8 * (Math.atan2(x, z) - angle)) < 0.38) return "Clear lane";
      r.speed *= 0.34;
      return "Ink drag";
    }
    return "Wave hit";
  }
  return {
    water,
    reset,
    update,
    get kind() {
      return kind;
    },
    get warning() {
      return warned;
    },
    get at() {
      return at;
    },
    get radius() {
      return radius;
    },
    get cue() {
      if (!warned && (!radius || passed)) return "";
      if (kind === "ink") return "Ink fan · Steer between streaks";
      if (kind === "undertow" && warned)
        return "Undertow · Carve across the pull";
      return warned ? "Slam · Charge your jump" : "Jump the orange ring";
    },
  };
}
