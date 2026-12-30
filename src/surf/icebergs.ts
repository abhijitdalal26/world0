import { iceChannel } from "./wildCoasts";
import * as T from "three";
import type { Island } from "../layout";
import { mapBounds } from "../navigation";
import { dens } from "./krakenPath";
import { riderScale as unit } from "./mapWater";
import { polarWeight, inRun, thaw, west, east } from "./polar";
import { resolveIslandContact, type Ride, type RideEvent } from "./ride";

function noise(seed: number) {
  return () =>
    ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// Build the faces between irregular contours. The cut-in turquoise band
// at the waterline sits underneath a lip of older, paler ice.
function sculpture(shape: number) {
  const random = noise(1842 + shape);
  const floe = shape === 3;
  const count = floe ? 9 : 23;
  const positions: number[] = [],
    colors: number[] = [];
  const color = new T.Color();
  function triangle(
    a: T.Vector3,
    b: T.Vector3,
    c: T.Vector3,
    tint: number,
    shade: number,
  ) {
    color.setHex(tint).multiplyScalar(shade * (0.91 + 0.14 * random()));
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(color.r, color.g, color.b);
    }
  }
  const rim = Array.from({ length: count }, (_, i) => {
    const angle = ((i + random() * 0.51) * 2 * Math.PI) / count;
    const radius = 0.82 + 0.17 * random();
    const x = radius * Math.cos(angle);
    const z = radius * Math.sin(angle);
    const ridge =
      shape === 0
        ? 0.65 + 0.44 * x + 0.12 * Math.sin(4 * angle)
        : shape === 1
          ? 0.7 + 0.25 * Math.cos(2 * angle) + 0.19 * z
          : 0.67 + 0.08 * x + 0.08 * Math.sin(4 * angle);
    return { x, z, ridge, shade: 0.72 + 0.28 * random() };
  });
  let lower: T.Vector3[] = [];
  function contour(
    radius: number,
    height: number,
    tint: number,
    roughness: number,
    peaks = false,
  ) {
    const upper = rim.map(({ x, z, ridge }) => {
      const size = radius * (0.96 + random() * 0.04);
      const y = height * (peaks ? ridge : 1) + roughness * random();
      return new T.Vector3(x * size + (peaks ? 0.11 : 0), y, z * size);
    });
    if (lower.length)
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        const shade = peaks ? 0.93 : rim[i].shade;
        triangle(lower[i], upper[i], lower[j], tint, shade);
        triangle(upper[i], upper[j], lower[j], tint, shade);
      }
    lower = upper;
  }
  contour(0.78, -0.86, 0, 0);
  contour(1, -0.1, 0x197597, 0.04);
  contour(0.94, 0.055, 0x46ccd9, 0.04);
  contour(1, 0.115, 0x9eecf3, 0.06);
  if (!floe) {
    contour(0.86, 0.25, 0x67c1e2, 0.085);
    contour(0.83, 0.29, 0xc2eff7, 0.1);
    contour(0.78, 0.74, 0x91ceea, 0.13, true);
    contour(0.64, 0.9, 0xbce2f6, 0.14, true);
  }
  contour(floe ? 0.79 : 0.52, floe ? 0.18 : 1.01, 0xe0f8ff, 0.05, !floe);
  const summit = new T.Vector3(
    0.12,
    floe ? 0.21 : shape === 1 ? 0.53 : 0.86,
    0,
  );
  for (let i = 0; i < count; i++)
    triangle(lower[i], summit, lower[(i + 1) % count], 0xf3fcff, 1);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

type Ice = {
  x: number;
  z: number;
  r: number;
  h: number;
  shape: number;
  yaw: number;
  phase: number;
  solid: { x: number; z: number; r: number };
};

function field(islands: Island[]) {
  const sites: Ice[] = [];
  const random = noise(29382);
  const bounds = mapBounds(islands);
  function place(
    x: number,
    z: number,
    r: number,
    shape: number,
    height: number,
    margin: number,
  ) {
    if (
      x - r < bounds.minX ||
      x + r > bounds.maxX ||
      z - r < bounds.minZ ||
      z + r > bounds.maxZ ||
      polarWeight(x, z) < 0.5 ||
      iceChannel(x, z, r) ||
      inRun(x, z, r)
    )
      return;
    if (dens.some((d) => Math.hypot(x - d.x, z - d.z) < 37 + r)) return;
    if (
      islands.some((i) => Math.hypot(x - i.x, z - i.z) < i.outer + r + margin)
    )
      return;
    if (
      sites.some(
        (s) => Math.hypot(x - s.x, z - s.z) < s.r + r + (shape === 3 ? 1.4 : 8),
      )
    )
      return;
    sites.push({
      x,
      z,
      r,
      h: height,
      shape,
      yaw: random() * Math.PI * 2,
      phase: random() * Math.PI * 2,
      solid: { x: x / unit, z: z / unit, r: (0.9 * r) / unit },
    });
  }
  // Leave an open northbound lane between ExxonMobil and PetroChina.
  place(-29, -592, 2.05, 0, 3.45, 1.25);
  place(-42, -574, 0.91, 1, 1.18, 2);
  place(-30, -578, 1.2, 2, 1.7, 1);
  place(-32, -582, 0.61, 3, 0.58, 1);
  // A jittered grid avoids walls of ice. Keep a full launch area around
  // each coast and test for clearance before placing the broken-off slabs.
  for (let z = bounds.minZ + 7; z < -thaw && z < bounds.maxZ; z += 17) {
    for (let x = bounds.minX + 8; x < bounds.maxX; x += 18) {
      if (random() < 0.24) continue;
      const cx = x + random() * 10 - 5,
        cz = z + random() * 9 - 4;
      const r = 1.1 + random() * 1.95;
      place(
        cx,
        cz,
        r,
        Math.floor(random() * 3),
        r * (0.73 + random() * 0.8),
        5,
      );
    }
  }
  const total = sites.length;
  for (let i = 0; i < total; i++) {
    const site = sites[i];
    if (site.shape === 3) continue;
    for (let n = 0; n < 4; n++) {
      const angle = random() * Math.PI * 2,
        d = site.r + 2.1 + random() * 3.8;
      const x = site.x + Math.cos(angle) * d,
        z = site.z + Math.sin(angle) * d;
      const r = 0.33 + random() * 0.58;
      place(x, z, r, 3, r, 4.4);
    }
  }
  return sites;
}

export function icebergs(
  islands: Island[],
  heightAt: (x: number, z: number) => number = () => 0,
) {
  const sites = field(islands);
  const group = new T.Group();
  group.name = "Drift ice";
  group.visible = false;
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.62,
  });
  const batches = Array.from({ length: 4 }, (_, i) => {
    const count = sites.filter((s) => s.shape === i).length;
    const batch = new T.InstancedMesh(sculpture(i), material, count);
    batch.frustumCulled = false;
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(batch);
    return batch;
  });
  const dummy = new T.Object3D();
  function update(x: number, z: number, time: number) {
    group.visible = false;
    if (z > -thaw + 46 || x < west - 46 || x > east + 46) return;
    for (const b of batches) b.count = 0;
    for (const site of sites) {
      const dx = site.x - x,
        dz = site.z - z;
      if (dx * dx + dz * dz > 46 * 46) continue;
      const floe = site.shape === 3;
      const phase = site.phase + time * (floe ? 1.64 : 0.66);
      const y =
        heightAt(site.x, site.z) * (floe ? 0.94 : 0.18) +
        0.039 * Math.sin(phase);
      dummy.position.set(site.x, y, site.z);
      const tilt = floe ? 0.083 : 0.018;
      dummy.rotation.set(
        tilt * Math.sin(phase),
        site.yaw,
        tilt * Math.cos(phase),
        "YXZ",
      );
      dummy.scale.set(site.r, site.h, site.r);
      dummy.updateMatrix();
      const batch = batches[site.shape];
      batch.setMatrixAt(batch.count++, dummy.matrix);
      group.visible = true;
    }
    for (const b of batches) {
      b.visible = b.count > 0;
      if (b.visible) b.instanceMatrix.needsUpdate = true;
    }
  }
  function clearance(x: number, z: number) {
    let distance = Infinity;
    for (const site of sites) {
      const dx = site.x - x,
        dz = site.z - z;
      if (Math.abs(dx) > distance + site.r || Math.abs(dz) > distance + site.r)
        continue;
      distance = Math.min(distance, Math.sqrt(dx * dx + dz * dz) - site.r);
    }
    return distance;
  }
  function collide(r: Ride, event?: RideEvent) {
    if (r.z * unit > -thaw + 4) return false;
    for (const site of sites) {
      if (
        Math.abs(site.x - r.x * unit) > site.r + 0.3 ||
        Math.abs(site.z - r.z * unit) > site.r + 0.3
      )
        continue;
      if (r.air * unit > site.h * (site.shape === 3 ? 0.23 : 1.23) + 0.06)
        continue;
      if (resolveIslandContact(r, site.solid, event)) {
        if (r.notice > 0) r.message = "Ice ahead · carve into open water";
        return true;
      }
    }
    return false;
  }
  return { group, update, clearance, collide };
}
