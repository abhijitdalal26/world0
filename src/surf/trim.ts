// Render attitude only. Travel and scoring stay in ride.ts. The deck follows
// the local surface under load; above the lip the rider can actually unweight
// the rail and pitch the nose along the flight rather than copy water below.
import { boardYaw, type Ride } from "./ride";

const clamp = (x: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function smooth(lo: number, hi: number, x: number) {
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
}
export function deckAttitude() {
  let wasAir = false,
    yawOffset = 0,
    lastTime = -1;
  const pose = { pitch: 0, yaw: 0, roll: 0 };
  return (
    r: Ride,
    wave: { dx: number; dz: number },
    dt: number,
    gripHeld = false,
  ) => {
    const yaw = boardYaw(r);
    const inAir = r.air > 0,
      stance = r.switchStance ? -1 : 1;
    const reset = lastTime < 0 || r.elapsed < lastTime || r.recovery > 0;
    if (reset) yawOffset = 0;
    else if (wasAir && !inAir) {
      // A slightly off-axis but scored landing shouldn't rotate 40–50°
      // in one display frame. Keep the last direction, then seat the fins.
      const gap = pose.yaw - yaw;
      yawOffset = clamp(Math.atan2(Math.sin(gap), Math.cos(gap)), -0.95, 0.95);
    }
    yawOffset *= Math.exp(-14 * dt);
    pose.yaw = yaw + yawOffset;
    const free = smooth(0.015, 0.42, r.air);
    const x = Math.sin(pose.yaw),
      z = Math.cos(pose.yaw);
    const along = x * wave.dx + z * wave.dz,
      across = z * wave.dx - x * wave.dz;
    // The board can be pointing across or against its velocity while spinning.
    // Project flight trim onto its nose rather than flipping it on switch landings.
    const flight = Math.atan2(r.vertical, Math.max(3, r.speed));
    const nose = -clamp(flight * 0.85, -0.28, 0.42) * Math.cos(yaw - r.heading);
    const pitch = mix(-Math.atan(along), nose, free);
    const roll = mix(
      Math.atan(across) - stance * r.lean * 0.31,
      (gripHeld ? 0.2 : 0) - stance * r.lean * 0.14,
      free,
    );
    const response = reset || !inAir ? 1 : -Math.expm1(-dt * 17);
    pose.pitch = mix(pose.pitch, pitch, response);
    pose.roll = mix(pose.roll, roll, response);
    wasAir = inAir;
    lastTime = r.elapsed;
    return pose;
  };
}
