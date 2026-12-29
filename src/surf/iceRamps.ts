import { riderScale as unit } from "./mapWater";
import { kickers } from "./polar";
import type { Ride } from "./ride";

type Ramp = (typeof kickers)[number];
const along = (a: Ramp, x: number, z: number) =>
  (x - a.x) * a.dx + (z - a.z) * a.dz;
const across = (a: Ramp, x: number, z: number) =>
  (x - a.x) * a.dz - (z - a.z) * a.dx;
export const slope = (a: Ramp) => (a.height + 0.25) / a.length;
const deck = (a: Ramp, d: number) => a.height + slope(a) * d;

// The rider checks both ends of a fixed step. Reject distant decks before
// projecting onto their local axes, even on a long diagonal approach.
export function rampAt(x: number, z: number, approach = 0) {
  for (const a of kickers) {
    const reach = a.length + approach + a.width / 2;
    if (Math.abs(x - a.x) > reach || Math.abs(z - a.z) > reach) continue;
    const d = along(a, x, z);
    if (
      d <= 0 &&
      d >= -a.length - approach &&
      Math.abs(across(a, x, z)) <= a.width / 2
    )
      return a;
  }
}

export function iceSurface(x: number, z: number, sea: number) {
  const a = rampAt(x, z);
  if (!a) return;
  const y = deck(a, along(a, x, z));
  if (y > sea) return { a, y };
}

// a.lift is the impulse on a straight approach at cruising speed.
// The stone face needs a clean line. Powered decks can help a slower rider.
const styles = {
  ice: { label: "Ice launch", alignment: 0.3, boost: 0 },
  bamboo: { label: "Bamboo spring", alignment: 0.18, boost: 0 },
  stone: { label: "Rock launch", alignment: 0.6, boost: 0 },
  neon: { label: "Pulse launch", alignment: 0.28, boost: 3 },
  rocket: { label: "Liftoff", alignment: 0.15, boost: 0 },
  wreck: { label: "Wreck launch", alignment: 0.24, boost: 1.5 },
};

function launch(r: Ride, a: Ramp) {
  const style = styles[a.style];
  const forward = Math.max(
    0,
    Math.sin(r.heading) * a.dx + Math.cos(r.heading) * a.dz,
  );
  const speedBonus = Math.min(1.2, (r.speed - 8) * 0.16);
  const impulse =
    (a.lift + speedBonus + r.charge * 0.9) *
    (1 - style.alignment * (1 - forward));
  r.vertical = Math.max(r.vertical, impulse);
  // Aim the extra rocket thrust upward. Keep even a boosted landing inside
  // the cleared run-out, using the same gravity as step() and aerials().
  const airTime =
    (r.vertical + Math.sqrt(r.vertical * r.vertical + 20 * r.air)) / 10;
  r.speed = Math.min(
    17,
    r.speed + style.boost * forward,
    13 / (unit * airTime),
  );
  r.message = style.label;
  r.notice = 0.85;
}

// Called after the fixed step. Transfer the height above the moving sea
// into the same ballistic arc used for normal jumps, exactly once.
export function slide(
  r: Ride,
  x: number,
  z: number,
  sea: number,
  grounded: boolean,
) {
  const nx = r.x * unit,
    nz = r.z * unit;
  const from = rampAt(x, z),
    to = rampAt(nx, nz);
  if (!from && !to) return false;
  if (to) {
    const y = deck(to, along(to, nx, nz)) - sea;
    if (!from && y > 0.18 + r.air * unit) {
      // The high back and sides are solid. Deflect along the edge.
      const back = along(to, x, z) > 0;
      const sign = back ? 1 : Math.sign(across(to, x, z));
      const ux = back ? to.dx : to.dz * sign,
        uz = back ? to.dz : -to.dx * sign;
      const tangent =
        Math.sign(Math.sin(r.heading) * uz - Math.cos(r.heading) * ux) || 1;
      r.x = x / unit;
      r.z = z / unit;
      r.heading = Math.atan2(
        0.36 * ux + tangent * uz,
        0.36 * uz - tangent * ux,
      );
      r.speed = Math.min(5, r.speed);
      return false;
    }
    // A descending rider can catch the deck. Also catch a shallow jump
    // when the rising slope overtakes it before the lip.
    if (!grounded && r.air > 0 && y >= r.air * unit) {
      r.air = r.spin = r.vertical = 0;
      r.compression = 0.45;
    }
    if (!r.air && !r.recovery && y > 0) r.speed = Math.max(6, r.speed);
  }
  if (!from || !grounded || r.recovery || (to && !r.air)) return false;
  const lip = along(from, nx, nz) > 0;
  const lift = deck(from, Math.min(0, along(from, nx, nz))) - sea;
  if (lift <= 0) return false;
  const manual = !!r.air;
  r.air = Math.max(0.01, r.air + lift / unit);
  if (lip || manual) launch(r, from);
  else r.vertical = 0;
  r.charge = r.spin = 0;
  r.grab = false;
  return true;
}
