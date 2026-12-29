import { paddlePhase } from "./paddlePhase";
import type { mapBounds } from "../navigation";
import { den } from "./krakenPath";
import { riderScale as unit } from "./mapWater";
import type { Ride } from "./ride";

export type QuietMode = "sit" | "paddle" | "cruise";
type Bounds = ReturnType<typeof mapBounds>;
type Wet = (x: number, z: number) => number;

// Same world-space azimuth as the sun in the sky shader.
export const sunsetHeading = Math.atan2(-0.4, 0.84);

const angleDelta = (a: number, b: number) =>
  Math.atan2(Math.sin(a - b), Math.cos(a - b));

// Keep some space around the edge of the atlas and the encounter trigger.
// A rider who started in the buffer can always head back into open water.
function margin(x: number, z: number, bounds: Bounds) {
  return Math.min(
    x - bounds.minX - 1,
    bounds.maxX - x - 1,
    z - bounds.minZ - 1,
    bounds.maxZ - z - 1,
    Math.hypot(x - den.x, z - den.z) - 26,
  );
}

function course(r: Ride, wet: Wet, bounds: Bounds, previous: number) {
  let best = -Infinity,
    heading = previous;
  const x = r.x * unit,
    z = r.z * unit;
  const space = margin(x, z, bounds);
  const depth = wet(r.x, r.z);
  // Scan a fan inside the active shoreline texture. Score the whole
  // passage, so even a narrow beach between us and the sun blocks it.
  for (let i = 0; i < 24; i++) {
    const yaw = sunsetHeading + (Math.PI * i) / 12;
    const dx = Math.sin(yaw),
      dz = Math.cos(yaw);
    let run = 0;
    for (let d = 0.5; d <= 12; d += 0.5) {
      const px = x + dx * d,
        pz = z + dz * d;
      if (margin(px, pz, bounds) < Math.min(0, space + d * 0.35)) break;
      if (wet(px / unit, pz / unit) < Math.min(0.77, depth + d * 0.18)) break;
      run = d;
    }
    const score =
      run + 4 * Math.cos(yaw - sunsetHeading) + 2 * Math.cos(yaw - previous);
    if (score > best) {
      heading = yaw;
      best = score;
    }
  }
  return heading;
}

export function quietRide() {
  let mode: QuietMode | undefined;
  let strokeTime = 0;
  let sit = 0,
    paddle = 0,
    cruise = 0;
  let route = sunsetHeading,
    nextCheck = 0;
  function stop() {
    mode = undefined;
    nextCheck = 0;
  }
  function reset() {
    stop();
    strokeTime = sit = paddle = cruise = 0;
  }
  function toggle(next: QuietMode) {
    if (mode === next) return stop();
    mode = next;
    route = sunsetHeading;
    nextCheck = 0;
  }
  function update(
    r: Ride,
    dt: number,
    steer: number,
    wet: Wet,
    bounds: Bounds,
    fast = false,
  ) {
    const cadence = fast && mode === "paddle" ? 1.55 : 1;
    strokeTime += dt * cadence;
    if (!mode && !sit && !paddle && !cruise) return false;
    const blend = -Math.expm1(-4 * dt);
    sit += (Number(mode === "sit") - sit) * blend;
    paddle += (Number(mode === "paddle") - paddle) * blend;
    cruise += (Number(mode === "cruise") - cruise) * blend;
    // Reach exact zero after easing so the normal camera and animation
    // fast paths can fully resume (including the next cruise's timer).
    if (sit < 0.001) sit = 0;
    if (paddle < 0.001) paddle = 0;
    if (cruise < 0.001) cruise = 0;
    if (!mode) return false;

    r.elapsed += dt;
    r.compression *= Math.exp(-8 * dt);
    r.notice = Math.max(0, r.notice - dt);
    r.turn = r.direction = r.lastArc = r.neutralTime = r.charge = 0;
    // Preserve the visible board orientation after an odd half-turn.
    if (r.switchStance) {
      r.heading += Math.PI;
      r.switchStance = false;
    }

    let turn: number, pace: number;
    if (mode === "cruise") {
      if (r.elapsed >= nextCheck) {
        route = course(r, wet, bounds, route);
        nextCheck = r.elapsed + 0.32;
      }
      const angle = angleDelta(route, r.heading);
      turn = Math.max(-1.08, Math.min(1.08, angle * 2.4));
      pace =
        (7.4 + 0.6 * Math.sin(r.elapsed * 0.86)) *
        (0.55 + 0.45 * Math.cos(angle));
    } else if (mode === "paddle") {
      // Match the two pulls per cycle in the prone upper-body animation.
      const stroke = Math.sin(paddlePhase(strokeTime));
      turn = steer * 1.12 + 0.075 * stroke;
      pace = cadence * (2.55 + 1.2 * Math.abs(stroke));
    } else {
      turn = steer * 0.72 + 0.025 * Math.sin(r.elapsed * 0.65);
      pace = 0.23 + 0.12 * Math.sin(r.elapsed);
    }

    r.heading += turn * dt;
    const bank = mode === "cruise" ? 0.49 : 0.1;
    r.lean += (turn * bank - r.lean) * blend;
    r.speed +=
      (pace - r.speed) * (mode === "paddle" ? -Math.expm1(-6 * dt) : blend);
    const x = r.x + r.speed * dt * Math.sin(r.heading);
    const z = r.z + r.speed * dt * Math.cos(r.heading);
    // While turning onto a new course the bow can still point ashore.
    // Stop short instead of walking off the board or entering combat.
    const room = margin(x * unit, z * unit, bounds);
    const depth = wet(x, z);
    if (
      (room < 0 && room < margin(r.x * unit, r.z * unit, bounds)) ||
      (depth < 0.45 && depth <= wet(r.x, r.z))
    ) {
      r.speed = 0;
    } else {
      r.x = x;
      r.z = z;
    }
    return true;
  }
  return {
    toggle,
    stop,
    reset,
    update,
    get mode() {
      return mode;
    },
    get strokeTime() {
      return strokeTime;
    },
    get sit() {
      return sit;
    },
    get paddle() {
      return paddle;
    },
    get cruise() {
      return cruise;
    },
  };
}
