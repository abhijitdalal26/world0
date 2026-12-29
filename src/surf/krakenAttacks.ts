import { slamDistance, slamGap } from "./slamWave";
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
    locked = false,
    passed = false,
    warned = false,
    radius = 0,
    arrival = Infinity,
    inGap = false;
  let steering = 0,
    flick = -10;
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
    steering = 0;
    flick = -10;
    phase = 1;
    at = t + 6;
    kind = "slam";
    count = radius = 0;
    arrival = Infinity;
    inGap = false;
    passed = warned = locked = false;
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
    if (t > at + (kind === "slam" ? 5.6 : 4.7)) {
      const nextPhase = hp <= 40 ? 3 : hp <= 70 ? 2 : 1;
      if (phase !== nextPhase) count = 0;
      phase = nextPhase;
      const pattern = patterns[phase - 1];
      kind = pattern[count++ % pattern.length];
      at = t + (phase === 3 ? 2.4 : phase === 2 ? 3 : 3.6);
      passed = locked = false;
    }
    const lead = kind === "undertow" ? 2.3 : 1.8;
    const age = t - at;
    if (!locked && age >= -lead) {
      angle = Math.atan2(x, z);
      locked = true;
    }
    warned = age >= -lead && age < 0;
    const slam = kind === "slam";
    radius = age >= 0 ? (slam ? age * 6 : 2.7 + age * 5) : 0;
    const distance = slam ? slamDistance(x, z) : Math.hypot(x, z);
    arrival = Infinity;
    inGap = false;
    if (slam && (warned || age >= 0) && !passed) {
      // Project a short distance along the actual course. A rider heading
      // into the crest needs the release cue sooner than one running away.
      const step = r.speed * riderScale * 0.15;
      const next = slamDistance(
        x + step * Math.sin(r.heading),
        z + step * Math.cos(r.heading),
      );
      const closing = Math.max(1, 6 - (next - distance) / 0.15);
      arrival = (distance - radius) / closing + Math.max(0, -age);
      inGap = slamGap(x, z, angle);
    }
    water.set(
      warned || age >= 0 ? (kind === "slam" ? 1 : kind === "ink" ? 2 : 3) : 0,
      radius,
      angle,
      age,
    );
    // A fresh turn just before contact can duck a ring. Holding a turn
    // continuously, following the assisted path, or gliding cannot retrigger it.
    const edge = Math.abs(r.lean) > 0.52 ? Math.sign(r.lean) : 0;
    if (
      edge &&
      edge !== steering &&
      !safe &&
      !guard &&
      !r.air &&
      !r.recovery &&
      r.speed > 5
    )
      flick = t;
    steering = edge;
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
    if (slam && inGap) {
      r.speed = Math.min(17, r.speed + 2.6);
      return "Surfed through";
    }
    if (
      kind !== "ink" &&
      edge &&
      t - flick < 0.26 &&
      t - r.evadeAt > 1.2 &&
      !r.recovery &&
      !r.air
    ) {
      r.evadeAt = t;
      r.evadeSide = edge;
      r.speed = Math.min(17, r.speed + 0.9);
      return "Perfect dodge";
    }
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
    get launchWindow() {
      return kind === "slam" && !passed && arrival <= 0.85 && arrival > 0;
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
      if (!water.x || passed) return "";
      if (kind === "slam") {
        if (inGap) return "Hold the teal line";
        if (arrival <= 0.75) return "Jump now!";
        if (warned) return "Tentacle slam \u00b7 Hold jump";
        return "Jump or ride the teal gap";
      }
      if (kind === "ink") return "Ink fan · Steer between streaks";
      if (kind === "undertow" && warned)
        return "Undertow · Carve across the pull";
      return "Jump the orange ring";
    },
  };
}
