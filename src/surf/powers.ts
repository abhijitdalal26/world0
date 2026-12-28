import type { BoardId } from "./loadout";
import type { Ride } from "./ride";

export const boardSkills: Record<
  BoardId,
  { name: string; description: string }
> = {
  compass: {
    name: "Wave guard",
    description: "Block shockwaves and steady landings for 5 seconds.",
  },
  manta: {
    name: "Fin dash",
    description: "Sprint and carve tighter for 3 seconds.",
  },
  aurora: {
    name: "Sky sail",
    description: "Steer above the waves for 5 seconds.",
  },
  daybreak: {
    name: "Spring tide",
    description: "Launch extra high for more airtime.",
  },
  vector: { name: "Rodeo rush", description: "Leap into a spinning attack." },
};

export const powers = ["High jump", "Glide", "Surge"] as const;
export type Power = (typeof powers)[number];
type Depth = (x: number, z: number) => number;
type Pickup = { x: number; z: number; kind: Power; born: number };

// All distances here use the same units as step(), including the lookahead
// that checks the channel before committing to a takeoff.
function clearRun(r: Ride, wet: Depth, length: number, heading = r.heading) {
  const dx = Math.sin(heading),
    dz = Math.cos(heading);
  for (let d = 0; d <= length; d += 0.75)
    if (wet(r.x + d * dx, r.z + d * dz) < 0.64) return false;
  return true;
}

export function powerRun() {
  let pickup: Pickup | undefined;
  let stored: Power | undefined;
  let active: Power | undefined;
  let end = 0,
    next = 0,
    slot = 0;
  let warning = 0;
  let skillId: BoardId | undefined;
  let skillEnd = 0,
    readyAt = 0;
  function reset() {
    pickup = stored = active = undefined;
    skillId = undefined;
    readyAt = skillEnd = 0;
    end = slot = warning = 0;
    next = 4.5;
  }
  reset();
  function beach(time: number) {
    active = pickup = undefined;
    skillId = undefined;
    next = Math.max(4.5, time + 2);
    warning = 0;
  }
  function collect(r: Ride, wet: Depth, enabled: boolean) {
    if (!enabled) {
      pickup = undefined;
      return;
    }
    if (stored || active || r.recovery) return;
    if (pickup) {
      const dx = pickup.x - r.x,
        dz = pickup.z - r.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 2.45 && r.air < 1.8) {
        stored = pickup.kind;
        pickup = undefined;
        slot = (slot + 1) % powers.length;
        return true;
      }
      // Missed tokens stay anchored to the swell until well behind the rider.
      if (
        distance > 41 ||
        dx * Math.sin(r.heading) + dz * Math.cos(r.heading) < -7
      ) {
        pickup = undefined;
        next = r.elapsed + 1.5;
      }
    } else if (r.elapsed >= next && r.speed > 4) {
      next = r.elapsed + 0.65;
      for (const angle of [0, 0.24, -0.24, 0.45, -0.45]) {
        const heading = r.heading + angle;
        if (!clearRun(r, wet, 30, heading)) continue;
        pickup = {
          kind: powers[slot],
          born: r.elapsed,
          x: r.x + Math.sin(heading) * 30,
          z: r.z + Math.cos(heading) * 30,
        };
        break;
      }
    }
    return false;
  }

  function launch(
    r: Ride,
    wet: Depth,
    covered: boolean,
    impulse: number,
    glide: boolean,
  ) {
    const speed = glide ? Math.max(11, r.speed) : r.speed;
    const run = speed * (glide ? 1.5 : impulse / 5 + 0.35);
    if (covered || !clearRun(r, wet, run)) {
      warning = r.elapsed + 1.6;
      return false;
    }
    r.charge = r.turn = r.direction = r.lastArc = r.neutralTime = r.spin = 0;
    r.grab = false;
    r.air = 0.01;
    r.vertical = impulse;
    r.speed = speed;
    return true;
  }

  function skill(r: Ride, wet: Depth, covered: boolean) {
    if (r.elapsed < readyAt || r.recovery || r.air) return false;
    const id = r.boardId;
    if (id !== "compass" && id !== "manta") {
      const impulse = id === "daybreak" ? 11.5 : id === "vector" ? 8.8 : 7.5;
      if (!launch(r, wet, covered, impulse, id === "aurora")) return false;
    }
    warning = 0;
    skillId = id;
    skillEnd = r.elapsed + (id === "manta" ? 3 : 5);
    readyAt = r.elapsed + 10;
    return true;
  }

  function activate(r: Ride, wet: Depth, covered: boolean) {
    if (!stored || r.air || r.recovery) return false;
    if (stored !== "Surge") {
      if (
        !launch(
          r,
          wet,
          covered,
          stored === "High jump" ? 10.5 : 7.5,
          stored === "Glide",
        )
      )
        return false;
    }
    warning = 0;
    active = stored;
    end = r.elapsed + (active === "Surge" ? 4 : active === "Glide" ? 3.6 : 0);
    stored = undefined;
    return true;
  }

  // Apply lift before gravity. A spring settles at cruising height. Releasing
  // lift restores ordinary flight and the same water-contact solver as a jump.
  function advance(r: Ride, dt: number, steer: number, wet: Depth) {
    if (
      active &&
      (r.recovery || (active === "Surge" ? r.elapsed >= end : !r.air))
    ) {
      active = undefined;
      next = r.elapsed + 1.5;
    }
    const timed = skillId === "manta" || skillId === "compass";
    if (r.recovery || (timed ? r.elapsed >= skillEnd : !r.air))
      skillId = undefined;
    if (!r.air && (skillId === "manta" || active === "Surge")) {
      r.speed = Math.min(17, r.speed + dt * (skillId === "manta" ? 20 : 13));
    }
    const sailing = skillId === "aurora";
    if (
      sailing ? r.elapsed < skillEnd : active === "Glide" && r.elapsed < end
    ) {
      r.heading += steer * dt * 1.08;
      if (!clearRun(r, wet, r.speed * 1.3)) {
        if (sailing) skillEnd = r.elapsed;
        else end = r.elapsed;
        return;
      }
      const lift = (4.8 - r.air) * 6 - 4 * r.vertical;
      r.vertical += dt * (10 + Math.min(9, Math.max(-12, lift)));
    }
  }
  return {
    reset,
    beach,
    collect,
    activate,
    skill,
    advance,
    get skillId() {
      return skillId;
    },
    cooldown(time: number) {
      return Math.max(0, Math.ceil(readyAt - time));
    },
    get pickup() {
      return pickup;
    },
    get active() {
      return active;
    },
    get stored() {
      return stored;
    },
    seconds(time: number) {
      return active ? Math.max(0, Math.ceil(end - time)) : 0;
    },
    blocked(time: number) {
      return warning > time;
    },
  };
}
