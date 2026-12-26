// Scenery only. None of the data here enters the rider simulation, radar or scoring.
import { surface } from "./ride";

type Point = { x: number; z: number };
export type AmbientIsland = Point & { r: number; dockZ: number; id: string };
export type BarrelSite = Point & { angle: number };
export type AmbientKind = "sky" | "boat" | "rider";
export type AmbientPose = Point & {
  y: number;
  heading: number;
  bank: number;
  presence: number;
  seed: number;
};
export type AmbientRoute = Point & {
  kind: AmbientKind;
  seed: number;
  ax: number;
  az: number;
  major: number;
  minor: number;
  phase: number;
  rate: number;
};
const TAU = Math.PI * 2;
const kinds: readonly AmbientKind[] = ["boat", "rider", "sky"];
const emptyPose = (): AmbientPose => ({
  x: 0,
  y: 0,
  z: 0,
  heading: 0,
  bank: 0,
  seed: 0,
  presence: 0,
});
const ramp = (v: number) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
function laneGap(
  x: number,
  z: number,
  sx: number,
  sz: number,
  vx: number,
  vz: number,
  len: number,
) {
  const t = Math.max(0, Math.min(len, (x - sx) * vx + (z - sz) * vz));
  return Math.hypot(x - sx - t * vx, z - sz - t * vz);
}
export function sampleRoute(r: AmbientRoute, time: number, pose: AmbientPose) {
  const phase = r.phase + time * r.rate,
    c = Math.cos(phase),
    s = Math.sin(phase);
  pose.x = r.x + r.major * c * r.ax + r.minor * s * r.az;
  pose.z = r.z + r.major * c * r.az - r.minor * s * r.ax;
  const dx = -r.major * s * r.ax + r.minor * c * r.az;
  const dz = -r.major * s * r.az - r.minor * c * r.ax;
  pose.heading = Math.atan2(dx * r.rate, dz * r.rate);
  pose.y =
    r.kind === "sky"
      ? 11.5 + 1.4 * Math.sin(phase + 0.53)
      : surface(pose.x, pose.z, time).height;
  pose.bank =
    Math.sign(r.rate) *
    (r.kind === "sky" ? 0.19 : r.kind === "boat" ? 0.07 : 0.16) *
    (0.4 + 0.6 * c * c);
  pose.seed = r.seed;
}
// Make small, continuous ovals OFF the nominal departure heading. Their bounding
// disks clear all land, harbour buoys and the barrel line, even between samples.
export function planAmbientRoutes(
  islands: readonly AmbientIsland[],
  tube: BarrelSite,
) {
  const routes: AmbientRoute[] = [];
  const tx = Math.sin(tube.angle),
    tz = Math.cos(tube.angle);
  for (const island of islands) {
    const others = islands.filter((i) => i !== island);
    if (!others.length) continue;
    const next = others.reduce((a, b) =>
      Math.hypot(a.x - island.x, a.z - island.dockZ) <=
      Math.hypot(b.x - island.x, b.z - island.dockZ)
        ? a
        : b,
    );
    const heading = Math.max(
      -1.48,
      Math.min(1.48, Math.atan2(next.x - island.x, next.z - island.dockZ)),
    );
    const lx = Math.sin(heading),
      lz = Math.cos(heading);
    for (const kind of kinds) {
      const seed = hash(island.id + ":" + kind),
        sky = kind === "sky";
      const major = sky ? 9 : kind === "boat" ? 12.5 : 8.5;
      const minor = sky ? 6 : kind === "boat" ? 8.0 : 5.8;
      const side =
        kind === "rider" ? -1 : kind === "boat" ? 1 : seed & 1 ? 1 : -1;
      let best = -Infinity,
        route: AmbientRoute | undefined;
      const forward = sky ? 63 : kind === "boat" ? 57 : 46;
      for (const d of [
        forward,
        forward + 18,
        forward + 35,
        ...(sky ? [36, 44] : []),
      ]) {
        for (let turn = 0; turn < 64; turn++) {
          const delta = (side * (turn + 1) * TAU) / 64;
          const ax = Math.sin(heading + delta),
            az = Math.cos(heading + delta);
          const x = island.x + ax * d,
            z = island.dockZ + 3 + az * d;
          const margin = sky ? 2 : 7.5; // entire boat length plus foam width
          if (
            islands.some(
              (i) =>
                Math.hypot(x - i.x, z - i.z) < i.r + major + margin ||
                Math.hypot(x - i.x, z - i.dockZ) < major + 14,
            )
          )
            continue;
          if (
            laneGap(x, z, tube.x - tx * 18, tube.z - tz * 18, tx, tz, 102) <
            18 + major
          )
            continue;
          if (
            !sky &&
            laneGap(x, z, island.x, island.dockZ + 3, lx, lz, 52) < major + 7.5
          )
            continue;
          if (
            !sky &&
            routes.some(
              (r) =>
                r.kind !== "sky" &&
                Math.hypot(x - r.x, z - r.z) < r.major + major + 7,
            )
          )
            continue;
          // Prefer actors ahead and just to one side so they frame, not occlude, a free ride.
          // The portrait chase camera looks slightly across the rider's shoulder.
          // Choose a natural phase on the safe oval, not merely a near island:
          // in a crowded harbour the opposite side of an oval can be off-screen.
          const preferred = sky ? -0.06 : kind === "rider" ? -0.16 : 0.1;
          const rate =
            (seed & 8 ? 1 : -1) * (sky ? 0.18 : kind === "boat" ? 0.46 : 0.35);
          let phase = 0,
            score = -Infinity;
          for (let j = 0; j < 8; j++) {
            const p = ((seed % 1024) / 1024 + j / 8) * TAU;
            let error = 0;
            // Two snapshots reward travel along the view rather than a fly-by
            // which only happens to cross one pixel at t=0.
            for (const t of [0, 2]) {
              const c = Math.cos(p + t * rate),
                s = Math.sin(p + t * rate);
              const px = x + major * c * ax + minor * s * az - island.x;
              const pz = z + major * c * az - minor * s * ax - island.dockZ - 3;
              const offset = Math.atan2(px * lz - pz * lx, px * lx + pz * lz);
              error += Math.abs(offset - preferred);
            }
            const merit = -error * 68 - Math.abs(d - forward) * 0.08;
            if (merit > score) {
              score = merit;
              phase = p;
            }
          }
          if (score <= best) continue;
          best = score;
          route = {
            x,
            z,
            kind,
            seed,
            ax,
            az,
            major,
            minor,
            phase,
            rate,
          };
        }
      }
      if (route) routes.push(route); // a crowded coastline may legitimately have no water actor
    }
  }
  return routes;
}

export function ambientBudget(
  width: number,
  height: number,
  coarse: boolean,
  reduced: boolean,
) {
  return reduced ? 0 : coarse || Math.min(width, height) < 620 ? 1 : 2;
}
// Remain on a world-anchored route while visible. Never teleport a nearby actor
// to the next island: at the edge of the sea fog its slot can be reused.
export function createPosePool(
  routes: readonly AmbientRoute[],
  kind: AmbientKind,
  capacity: number,
) {
  const local = routes.filter((r) => r.kind === kind);
  const poses = Array.from({ length: capacity }, emptyPose);
  const assigned: (AmbientRoute | undefined)[] = Array(capacity);
  const joined = new Float64Array(capacity);
  let lastTime = -Infinity;
  const far = kind === "sky" ? 158 : kind === "boat" ? 139 : 116;
  return {
    poses,
    update(
      x: number,
      z: number,
      time: number,
      budget: number,
      gate?: Point,
      snap = false,
      heading?: number,
    ) {
      const reset = snap || time < lastTime || lastTime === -Infinity;
      if (reset) assigned.fill(undefined);
      lastTime = time;
      for (let i = 0; i < capacity; i++) {
        const pose = poses[i];
        if (i >= budget) {
          pose.presence = 0;
          assigned[i] = undefined;
          continue;
        }
        let route = assigned[i];
        if (
          route &&
          Math.hypot(route.x - x, route.z - z) >= far + route.major
        ) {
          route = assigned[i] = undefined;
        }
        if (!route) {
          let nearest = Infinity;
          for (const candidate of local) {
            if (assigned.includes(candidate)) continue;
            const d = Math.hypot(candidate.x - x, candidate.z - z);
            if (d > far) continue;
            let rank = d;
            if (heading !== undefined) {
              sampleRoute(candidate, time, pose);
              const vx = pose.x - x,
                vz = pose.z - z;
              const offset = Math.atan2(
                vx * Math.cos(heading) - vz * Math.sin(heading),
                vx * Math.sin(heading) + vz * Math.cos(heading),
              );
              rank += Math.min(2.3, Math.abs(offset + 0.08)) * 110;
            }
            if (rank >= nearest) continue;
            route = candidate;
            nearest = rank;
          }
          assigned[i] = route;
          joined[i] = reset ? time - 2 : time;
        }
        if (!route) {
          pose.presence = 0;
          continue;
        }
        sampleRoute(route, time, pose);
        const distance = Math.hypot(pose.x - x, pose.z - z);
        pose.presence =
          ramp((time - joined[i]) / 1.5) *
          ramp((far - distance) / 32) *
          ramp((distance - 5) / 10);
        if (gate && kind !== "sky")
          pose.presence *= ramp(
            (Math.hypot(pose.x - gate.x, pose.z - gate.z) - 6) / 9,
          );
      }
    },
  };
}
