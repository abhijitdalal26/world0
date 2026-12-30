import * as T from "three";
import { riderScale as unit } from "./mapWater";
import { resolveIslandContact, type Ride, type RideEvent } from "./ride";

// Endpoints in the chart's world coordinates. The tests check the entire
// approach, channel and exit against the current island and ramp layout.
function route(name: string, x: number, z: number, dx: number, bend = 0) {
  const dz = 1 - dx,
    length = bend ? 32 : 20;
  const point = (d: number, side = 0) => {
    const offset = side + bend * Math.sin((Math.PI * 2 * d) / length);
    return { x: x + d * dx + offset * dz, z: z + d * dz - offset * dx };
  };
  return {
    name,
    x,
    z,
    dx,
    dz,
    bend,
    length,
    point,
    gates: bend ? [0, 8, 16, 24, 32] : [0, 20],
  };
}

export const coastRoutes = [
  route("Sunstone Gates", 17, -43, 1),
  route("Coral Narrows", -188, -51, 0),
  route("Saffron S", 80, -148, 1, 2.7),
  route("Jade Switchbacks", -105, -272, 1, -3.4),
  route("Basalt Crossing", -280, -359, 1),
  route("Crescent Line", 15, -478, 1, 3),
  route("Dawn Passage", 191, -444, 1),
];
export const coastPins = coastRoutes.map(({ x, z, name, bend }) => ({
  x,
  z,
  name,
  tag: bend ? "Carve trail" : "Arch run",
}));

export const coastStarts = coastRoutes.map(({ name, x, z, dx, dz }, i) => ({
  tag: coastPins[i].tag,
  id: name.toLowerCase().replaceAll(" ", "-"),
  name,
  x: x - dx * 9,
  z: z - dz * 9,
  heading: Math.atan2(dx, dz),
}));

// Sweep irregular rock sections up two pillars and around a single vault.
// Keep rings joined across the arch to avoid gaps, even in silhouette.
const pier = 3.9;
function stone(seed: number, basalt: boolean) {
  const positions: number[] = [],
    colors: number[] = [];
  const sides = 11;
  const tint = new T.Color();
  const noise = (i: number, j: number) =>
    Math.sin(i * 49.23 + j * 37.11 + seed * 23.4);
  const rows = Array.from({ length: 23 }, (_, i) => {
    const t = Math.PI * T.MathUtils.clamp((i - 5) / 12, 0, 1);
    const y = 2.2 + 3.6 * Math.sin(t) - 0.84 * Math.max(0, 5 - i, i - 17);
    const x = -pier * Math.cos(t) + 0.15 * Math.sin(t * 3 + seed);
    const width = 1.13 + 0.21 * noise(i, 3) + 0.11 * Math.max(0, 2 - y);
    return Array.from({ length: sides }, (_, j) => {
      const a = ((j + 0.12 * noise(i, j)) * 2 * Math.PI) / sides;
      const r = width * (1 + 0.15 * noise(i + 5, j));
      return new T.Vector3(
        x - r * Math.cos(a) * Math.cos(t),
        y + r * Math.cos(a) * Math.sin(t) + 0.13 * noise(i, j),
        r * Math.sin(a) + 0.15 * Math.sin(seed + 4 * t),
      );
    });
  });
  const u = new T.Vector3(),
    v = new T.Vector3();
  function face(a: T.Vector3, b: T.Vector3, c: T.Vector3, shade: number) {
    const normal = u.subVectors(b, a).cross(v.subVectors(c, a)).normalize();
    const y = (a.y + b.y + c.y) / 3;
    const rock = basalt ? 0x716b72 : 0xc88b59;
    const color =
      y < 0.5
        ? 0x574c43
        : normal.y > 0.66 && y > 5
          ? basalt
            ? 0x799768
            : 0x93b956
          : y > 4
            ? basalt
              ? 0x938b84
              : 0xe8bc87
            : rock;
    tint.setHex(color).multiplyScalar(shade);
    for (const p of [a, b, c]) {
      positions.push(p.x, p.y, p.z);
      colors.push(tint.r, tint.g, tint.b);
    }
  }
  for (let i = 1; i < rows.length; i++)
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      const a = rows[i - 1][j],
        b = rows[i - 1][k],
        c = rows[i][j],
        d = rows[i][k];
      const shade = 0.94 + 0.09 * noise(i, j) + 0.09 * noise(i, 1);
      face(a, b, c, shade);
      face(c, b, d, shade * 0.96);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// A single batched dotted ribbon hugs the moving sea only in the current lane.
export function coastCourses(
  parent: T.Group,
  heightAt: (x: number, z: number) => number,
) {
  const group = new T.Group();
  group.name = "Coastal runs";
  parent.add(group);
  const rock = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const solids: { x: number; z: number; r: number }[] = [];
  const arches: T.Mesh[] = [];
  for (const course of coastRoutes) {
    if (course.bend) continue;
    for (const d of course.gates) {
      const center = course.point(d);
      const mesh = new T.Mesh(stone(arches.length, course.z < -300), rock);
      mesh.rotation.y = Math.atan2(course.dx, course.dz);
      mesh.position.set(center.x, 0, center.z);
      mesh.visible = false;
      arches.push(mesh);
      group.add(mesh);
      for (const side of [-pier, pier]) {
        const p = course.point(d, side);
        solids.push({ x: p.x / unit, z: p.z / unit, r: 1.34 / unit });
      }
    }
  }
  function block(ride: Ride, event?: RideEvent) {
    for (const b of solids) {
      if (Math.abs(ride.x - b.x) > 6 || Math.abs(ride.z - b.z) > 6) continue;
      if (resolveIslandContact(ride, b, event)) {
        if (ride.notice > 0)
          ride.message = "Rock face · aim between the pillars";
        return true;
      }
    }
    return false;
  }

  const ring = new T.TorusGeometry(0.38, 0.047, 5, 18);
  ring.rotateX(Math.PI / 2);
  const trail = new T.InstancedMesh(
    ring,
    new T.MeshBasicMaterial({ toneMapped: false }),
    24,
  );
  trail.frustumCulled = false;
  trail.instanceMatrix.setUsage(T.DynamicDrawUsage);
  trail.visible = false;
  group.add(trail);
  const matrix = new T.Matrix4(),
    gold = new T.Color(0xffb933),
    mint = new T.Color(0x8affee);
  let current: (typeof coastRoutes)[number] | undefined;
  let last = 0,
    lastSide = 0,
    direction = 0,
    count = 0,
    until = 0;
  let hint: string | undefined,
    retryUntil = 0;
  function reset() {
    current = hint = undefined;
    direction = count = until = retryUntil = 0;
    trail.visible = false;
  }

  function update(
    x: number,
    z: number,
    speed: number,
    time: number,
    active: boolean,
  ) {
    for (const m of arches)
      m.visible =
        Math.abs(x - m.position.x) < 50 && Math.abs(z - m.position.z) < 50;
    if (!active) {
      reset();
      return false;
    }
    const course = coastRoutes.find((r) => {
      const along = (x - r.x) * r.dx + (z - r.z) * r.dz;
      const side = (x - r.x) * r.dz - (z - r.z) * r.dx;
      return along >= -12 && along <= r.length + 12 && Math.abs(side) < 11;
    });
    if (!course) {
      reset();
      return false;
    }
    const { dx, dz, bend, length, gates, point } = course;
    const along = (x - course.x) * dx + (z - course.z) * dz;
    const side = (x - course.x) * dz - (z - course.z) * dx;
    if (current !== course) {
      reset();
      current = course;
      last = along;
      lastSide = side;
    }
    if (time < until) return false;
    if (until) reset();
    current = course;
    let won = false;
    const dir = Math.sign(along - last);
    if (count && (along < -1 || along > length + 1)) count = direction = 0;
    if (dir && (!direction || dir === direction)) {
      const target = gates[dir === 1 ? count : gates.length - 1 - count];
      if ((last - target) * dir < 0 && (along - target) * dir >= 0) {
        // Check the interpolated crossing, not just the final frame position.
        const across =
          lastSide + ((side - lastSide) * (target - last)) / (along - last);
        const center = bend * Math.sin((Math.PI * 2 * target) / length);
        if (
          Math.abs(across - center) < (bend ? 1.85 : 2.44) &&
          speed >= (bend ? 3 : 6)
        ) {
          direction = dir;
          count++;
          if (count === gates.length) {
            won = true;
            until = time + 2.5;
            hint = course.name + " · Clean run";
          }
        } else {
          count = direction = 0;
          retryUntil = time + 2;
        }
      }
    }
    last = along;
    lastSide = side;
    trail.visible = !won;
    if (won) return true;
    hint =
      !count && time < retryUntil
        ? "Missed gate \u00b7 Retry from either end"
        : count
          ? (bend ? "Carve" : "Arch") + " " + count + "/" + gates.length
          : course.name + (bend ? " · Trace the S" : " · Speed through both");
    const next =
      gates[
        (direction || (along < length / 2 ? 1 : -1)) === 1
          ? count
          : gates.length - 1 - count
      ];
    const steps = length / 2;
    trail.count = steps + 1;
    for (let i = 0; i <= steps; i++) {
      const d = i * 2;
      const p = point(d);
      const size =
        d === next
          ? 1.28 + 0.14 * Math.sin(time * 4)
          : gates.includes(d)
            ? 0.8
            : 0.24;
      matrix.makeScale(size, size, size);
      matrix.setPosition(p.x, heightAt(p.x, p.z) + 0.12, p.z);
      trail.setMatrixAt(i, matrix);
      trail.setColorAt(i, d === next ? gold : mint);
    }
    trail.instanceMatrix.needsUpdate = true;
    trail.instanceColor!.needsUpdate = true;
    return false;
  }
  return {
    reset,
    update,
    block,
    get hint() {
      return hint;
    },
  };
}
