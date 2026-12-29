import * as T from "three";
import type { Ride } from "./ride";

// A fixed history of rail contacts. Retain positions in map space through spins.
export function boardTrail(parent: T.Group, scale: number) {
  const count = 32,
    across = 7;
  const frames = Array.from({ length: count }, () => ({
    x: 0,
    y: 0,
    z: 0,
    t: -100,
    dx: 0,
    dz: 0,
    strength: 0,
    submerged: false,
    ink: new T.Color(),
  }));
  const g = new T.BufferGeometry(),
    index: number[] = [];
  const pos = new T.Float32BufferAttribute(
    new Float32Array(2 * count * across * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const rgba = new T.Float32BufferAttribute(
    new Float32Array(2 * count * across * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  for (let rail = 0; rail < 2; rail++)
    for (let i = 1; i < count; i++)
      for (let k = 1; k < across; k++) {
        const j = (rail * count + i) * across + k;
        index.push(j - across - 1, j - 1, j, j - across - 1, j, j - across);
      }
  g.setIndex(index);
  g.setAttribute("position", pos);
  g.setAttribute("color", rgba);
  const mat = new T.MeshBasicMaterial({
    transparent: true,
    vertexColors: true,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(g, mat);
  mesh.name = "Rail mist";
  mesh.visible = false;
  mesh.frustumCulled = false;
  parent.add(mesh);
  const edge = [0, 0.055, 0.23, 0.78, 0.23, 0.055, 0],
    foam = new T.Color(0xc7faff);
  let head = 0,
    live = 0,
    last = -100,
    committed = -100;
  return (
    r: Ride,
    height: number,
    color: T.Color | undefined,
    dive: boolean,
    disabled: boolean,
  ) => {
    const t = r.elapsed,
      x = r.x * scale,
      z = r.z * scale,
      prev = frames[head];
    const gap = Math.hypot(x - prev.x, z - prev.z);
    if (
      disabled ||
      r.recovery ||
      last > t ||
      t - last > 0.25 ||
      gap > 1.55 ||
      prev.submerged !== dive
    ) {
      live = 0;
      committed = -100;
      mesh.visible = false;
    }
    last = t;
    if (disabled || r.recovery) return;
    const strength =
      (color ? 1 : T.MathUtils.smoothstep(r.air, 0.01, 0.38) * 0.74) *
      T.MathUtils.smoothstep(r.speed, 1, 6);
    if (!strength && !live) return;
    if (t - committed >= 1 / 75) {
      head = (head + 1) % count;
      committed = t;
      live = Math.min(live + 1, count);
    }
    const f = frames[head];
    f.dx = Math.sin(r.heading);
    f.dz = Math.cos(r.heading);
    f.x = x;
    f.z = z;
    f.t = t;
    f.y = height;
    f.strength = strength;
    f.submerged = dive;
    f.ink.copy(color ?? foam).lerp(foam, dive ? 0.76 : 0.31);
    let used = 0,
      lit = false;
    for (let i = 0; i < live; i++) {
      const s = frames[(head - i + count) % count],
        age = t - s.t,
        u = age / (dive ? 0.46 : 0.36);
      if (u >= 1) break;
      used++;
      if (s.strength > 0.001) lit = true;
      for (let rail = 0; rail < 2; rail++) {
        const side = rail ? 1 : -1;
        const spread =
          0.058 +
          u * (dive ? 0.19 : 0.135) +
          0.018 * u * Math.sin(19 * s.t + side);
        const lift = dive ? 0.09 * u * u : 0;
        const alpha = (1 - u) ** 1.65 * s.strength * (dive ? 0.7 : 0.9);
        for (let k = 0; k < across; k++) {
          const j = (rail * count + i) * across + k,
            q = (k - 3) / 3;
          const width = q * (0.038 + 0.086 * u),
            offset = side * (spread + width);
          pos.setXYZ(
            j,
            s.x - 0.27 * s.dx + offset * s.dz,
            s.y + 0.024 + lift + width * 0.88,
            s.z - 0.27 * s.dz - offset * s.dx,
          );
          const bright = k === 3 ? 0.32 : 0;
          rgba.setXYZW(
            j,
            s.ink.r + bright,
            s.ink.g + bright,
            s.ink.b + bright,
            alpha * edge[k],
          );
        }
      }
    }
    // Collapse expired rows onto the last valid edge to keep both rails in one draw.
    if (!lit || used < 2) {
      mesh.visible = false;
      if (!lit) live = 0;
      return;
    }
    for (let rail = 0; rail < 2; rail++)
      for (let i = used; i < count; i++)
        for (let k = 0; k < across; k++) {
          const j = (rail * count + i) * across + k;
          pos.copyAt(j, pos, j - across);
          rgba.setXYZW(j, 0, 0, 0, 0);
        }
    mesh.visible = true;
    pos.needsUpdate = rgba.needsUpdate = true;
  };
}
