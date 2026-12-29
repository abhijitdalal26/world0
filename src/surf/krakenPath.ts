import { dens } from "./denSites";
export { dens };
import * as T from "three";
import type { Ride } from "./ride";
import { riderScale as unit } from "./mapWater";

// One active den for the surfing map. Keep the same orientation so that
// the arm strikes, water shader and return current share a local frame.
let site = 0;
export const den = { ...dens[site], yaw: -Math.PI / 2 };
export function advanceDen() {
  site = (site + 1) % dens.length;
  Object.assign(den, dens[site]);
}
const sin = Math.sin(den.yaw),
  cos = Math.cos(den.yaw);
export function worldPoint(x: number, z: number) {
  return { x: den.x + x * cos + z * sin, z: den.z + z * cos - x * sin };
}

const smooth = T.MathUtils.smoothstep;
const scratch = new T.Vector4();

// The mesh and board follow these same centerlines. The first three
// taper out into the ocean. The other five rise into arches and curls.
export function armSample(
  index: number,
  t: number,
  time: number,
  out: T.Vector4,
) {
  const sway = Math.sin(time * 1.32 + t * 4 + index * 1.75);
  const bend = Math.sin(t * Math.PI);
  if (index < 3) {
    const side = index === 0 ? 0 : index === 1 ? -1 : 1;
    const radius = 0.99 - 0.51 * t - 0.43 * smooth(t, 0.87, 1);
    const x = side ? side * (2.25 + t * 10.2 + 1.2 * bend) : 0;
    const z = side ? 0.15 + t * 7.3 - 1.4 * bend : 2.38 + 13.07 * t;
    const top =
      0.22 +
      (side
        ? 4.25 * (1 - smooth(t, 0.45, 0.94))
        : 1.57 * (1 - smooth(t, -0.23, 0.94))) +
      0.17 * bend * sway -
      0.43 * smooth(t, 0.89, 1);
    return out.set(
      x + 0.38 * bend * sway,
      top - radius,
      z + 0.44 * bend * sway,
      radius,
    );
  }
  const side = index % 2 ? -1 : 1;
  const radius = (1.32 - 0.88 * t) * (1 - 0.965 * smooth(t, 0.72, 1));
  if (index === 3 || index === 4) {
    // Leave a broad gap between the base and descending tip.
    const angle = Math.max(0, t - 0.69) * 14;
    return out.set(
      side *
        (2.28 +
          8.7 * smooth(t, 0, 0.77) +
          1.33 * Math.sin(angle) +
          0.5 * bend * sway),
      0.16 +
        (4.7 + 0.56 * sway) * Math.sin(Math.PI * Math.min(1, t / 0.82)) +
        1.28 * (1 - Math.cos(angle)),
      1.05 + 8.8 * t + 1.3 * bend,
      radius,
    );
  }
  if (index < 7) {
    const a = Math.max(0, t - 0.5) * 9;
    return out.set(
      side *
        (1.25 +
          7.15 * smooth(t, 0, 0.64) +
          1.83 * Math.sin(a) +
          0.5 * bend * sway),
      0.1 +
        (5.5 + 0.62 * sway) * smooth(t, 0.12, 0.66) +
        2.05 * (1 - Math.cos(a)),
      -1.1 - 3 * t + 1.2 * bend * sway,
      radius,
    );
  }
  return out.set(
    1 + 4.9 * bend + 1.45 * sway * t,
    0.2 + 4.3 * bend + 0.68 * sway + 2.8 * smooth(t, 0.79, 1),
    -1.1 - 12 * t,
    radius,
  );
}

function face(r: Ride, angle: number) {
  const delta = angle - r.heading;
  r.heading += Math.atan2(Math.sin(delta), Math.cos(delta));
}
export const crownHeight = 6.68;
export function krakenPath() {
  let across = false;
  let rail = -1,
    t = 0,
    floor = 0,
    tilt = 0,
    crown = false,
    offset = 0;
  const p = new T.Vector4(),
    q = new T.Vector4();
  let detached = -Infinity;
  function reset() {
    detached = -Infinity;
    across = false;
    rail = -1;
    crown = false;
    t = offset = floor = tilt = 0;
  }
  // Sample at the mesh ring spacing. At 60 Hz the fastest board moves
  // less than 0.1 world units per tick, well inside the narrowest catch.
  function catchTip(r: Ride, waterline = 0, drive = true) {
    if (rail >= 0 || r.elapsed - detached < 0.42) return;
    const x = r.x * unit - den.x,
      z = r.z * unit - den.z;
    const localX = x * cos - z * sin,
      localZ = x * sin + z * cos;
    const deck = waterline + r.air * unit;
    let nearest = Infinity;
    for (let i = 0; i < 3; i++) {
      for (let j = 36; j >= 1; j--) {
        const u = j / 36;
        armSample(i, u, r.elapsed, p);
        const d2 = (localX - p.x) ** 2 + (localZ - p.z) ** 2;
        const tip = u >= 0.83;
        const width = tip && drive ? 1.28 : p.w + 0.27;
        if (d2 >= nearest || d2 > width * width) continue;
        const top = p.y + p.w;
        // Keep overhead sections open. Catch descending jumps at deck
        // height and intercept side contact before the rider enters the arm.
        if (deck + 0.55 < p.y - p.w) continue;
        if (r.air && r.vertical > 0 && deck > top) continue;
        if (deck > top + (r.air ? 0.15 : 0.55) && !(tip && drive && !r.air))
          continue;
        armSample(i, u - 0.03, r.elapsed, q);
        const dir = den.yaw + Math.atan2(q.x - p.x, q.z - p.z);
        // Only assist distant tip approaches when aimed roughly inward.
        if (d2 > (p.w + 0.27) ** 2 && Math.cos(dir - r.heading) < 0.05)
          continue;
        nearest = d2;
        rail = i;
        t = Math.min(0.94, u);
        floor = Math.max(top, deck);
      }
    }
    if (rail < 0) return;
    offset = 0;
    r.air =
      r.vertical =
      r.spin =
      r.charge =
      r.turn =
      r.lastArc =
      r.recovery =
        0;
    r.switchStance = r.grab = false;
    r.speed = Math.max(8, r.speed);
  }
  // A board arriving from above continues across the head in its
  // original direction instead of turning back toward the shipwreck.
  function landCrown(r: Ride) {
    reset();
    across = crown = true;
    floor = crownHeight;
    r.air = r.vertical = r.spin = r.charge = 0;
    r.compression = 0.65;
    r.grab = false;
    r.speed = 12;
  }
  const origin = new T.Vector4();
  function course(u: number, time: number, out: T.Vector4) {
    if (u > 0) {
      armSample(rail, u, time, out);
      out.y += out.w;
      return;
    }
    armSample(rail, 0, time, scratch);
    const k = smooth(-u, 0.15, 0.37);
    // Vault from the shoulder to the crown, then clear the back spines.
    const progress = Math.min(1, -u / 0.58);
    const rise = Math.sin(Math.min(1, -u / 0.24) * Math.PI);
    out.x = scratch.x * (1 - k) + Math.sign(scratch.x) * 1.55 * rise;
    out.z =
      scratch.z * (1 - k) +
      (rail === 0 ? 1.46 * rise : 0) -
      4.65 * smooth(progress, 0.62, 1.13);
    out.y =
      T.MathUtils.lerp(
        scratch.y + scratch.w,
        crownHeight,
        smooth(-u, 0, 0.21),
      ) +
      0.94 * Math.sin(k * Math.PI) +
      0.84 * smooth(progress, 0.64, 0.9);
  }
  function rideRail(
    r: Ride,
    dt: number,
    steer: number,
    drive: boolean,
    drop: boolean,
  ) {
    if (across) {
      t += dt;
      r.compression *= Math.exp(-8 * dt);
      r.x += Math.sin(r.heading) * r.speed * dt;
      r.z += Math.cos(r.heading) * r.speed * dt;
      if (t >= 0.55 || drop) {
        r.air = floor / unit;
        r.vertical = drop ? 5 : 2;
        reset();
        detached = r.elapsed;
      }
      return;
    }
    const last = t;
    t -= dt * (drive ? 0.268 : 0.202);
    offset = t > 0.16 ? offset + steer * dt * 1.48 : offset * Math.exp(-dt * 6);
    course(t, r.elapsed, p);
    course(t - 0.015, r.elapsed, q);
    const angle =
      den.yaw + (t < 0 ? Math.PI : Math.atan2(q.x - p.x, q.z - p.z));
    const diff = angle - r.heading;
    face(
      r,
      r.heading +
        Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 7),
    );
    r.lean += (steer * 0.65 - r.lean) * dt * 7;
    const here = worldPoint(p.x, p.z);
    const follow = smooth(0.94 - t, 0, 0.078);
    r.x = T.MathUtils.lerp(
      r.x,
      (here.x + Math.cos(angle) * offset) / unit,
      follow,
    );
    r.z = T.MathUtils.lerp(
      r.z,
      (here.z - Math.sin(angle) * offset) / unit,
      follow,
    );
    floor = p.y;
    tilt = T.MathUtils.clamp(
      -Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)),
      -0.78,
      0.45,
    );
    if (last > -0.32 && t <= -0.32) crown = true;
    if (t < -0.58 || (t > 0.16 && (Math.abs(offset) > 0.86 || drop))) {
      const hit = crown;
      origin.copy(p);
      if (hit) face(r, den.yaw + Math.PI);
      else face(r, r.heading + Math.sign(offset || 1) * 1.09);
      r.air = Math.max(0.1, origin.y / unit);
      r.vertical = drop ? 5 : 1.1;
      r.speed = hit ? 12 : 10;
      reset();
      detached = r.elapsed;
    }
  }
  return {
    catchTip,
    landCrown,
    get across() {
      return across;
    },
    rideRail,
    reset,
    get mounted() {
      return across || rail >= 0;
    },
    get crown() {
      return crown;
    },
    get height() {
      return floor;
    },
    get tilt() {
      return tilt;
    },
    get blend() {
      return smooth(0.94 - t, 0, 0.095);
    },
  };
}
