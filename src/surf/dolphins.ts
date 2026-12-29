import * as T from "three";
import { riderScale } from "./mapWater";
import type { Ride } from "./ride";

export const dolphinStart = {
  id: "dolphin-run",
  name: "Spinner Strait",
  x: 90,
  z: -40,
  heading: Math.PI / 2,
  tag: "Dolphin run",
};

type Sample = (x: number, z: number) => number;
const { sin, cos, PI } = Math;

// A continuous countershaded body and swept fins in one indexed surface.
// Local +Z is the direction of travel. A morph target flexes the tail stock.
function bottlenose() {
  const xyz: number[] = [],
    rgb: number[] = [],
    ix: number[] = [];
  const back = new T.Color(0x254c68),
    flank = new T.Color(0x6895a5),
    belly = new T.Color(0xe0e9dd);
  const tone = new T.Color();
  function loft(
    stations: number[][],
    axis: "body" | "flipper" | "dorsal" | "eye",
    side = 1,
  ) {
    const n = axis === "body" ? 18 : 10;
    for (let i = 0; i < stations.length; i++) {
      const [x, y, z, r, w] = stations[i];
      const base = xyz.length / 3;
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * PI) / n,
          c = cos(a),
          s = sin(a);
        if (axis === "flipper") xyz.push(side * x, y + c * w, z + s * r);
        else if (axis === "dorsal") xyz.push(s * w, y, z + c * r);
        else xyz.push(side * x + s * r, y + c * w, z);
        if (axis === "eye") tone.setHex(0x091424);
        else if (axis === "body")
          tone
            .copy(belly)
            .lerp(flank, T.MathUtils.smoothstep(c, -0.66, -0.23))
            .lerp(back, T.MathUtils.smoothstep(c, -0.1, 0.67));
        else tone.copy(back).lerp(flank, 0.17 + 0.13 * c);
        rgb.push(tone.r, tone.g, tone.b);
        if (i) {
          const b = base + j,
            d = base + ((j + 1) % n);
          if (axis === "dorsal" || (axis === "flipper" && side > 0))
            ix.push(b - n, d - n, b, b, d - n, d);
          else ix.push(b - n, b, d - n, b, d, d - n);
        }
      }
    }
  }
  loft(
    [
      [0, 0, -0.48, 0.012, 0.015],
      [0, 0.004, -0.38, 0.024, 0.037],
      [0, 0.002, -0.25, 0.043, 0.055],
      [0, 0, -0.09, 0.071, 0.081],
      [0, 0.004, 0.05, 0.09, 0.099],
      [0, 0.004, 0.16, 0.091, 0.1],
      [0, 0.005, 0.235, 0.076, 0.088],
      [0, 0.009, 0.29, 0.066, 0.073],
      [0, 0.004, 0.328, 0.051, 0.052],
      [0, -0.019, 0.347, 0.036, 0.025],
      [0, -0.024, 0.417, 0.024, 0.016],
      [0, -0.024, 0.434, 0.002, 0.002],
    ],
    "body",
  );
  loft(
    [
      [0, 0.07, -0.03, 0.103, 0.026],
      [0, 0.11, -0.05, 0.059, 0.016],
      [0, 0.158, -0.081, 0.026, 0.009],
      [0, 0.187, -0.126, 0.002, 0.002],
    ],
    "dorsal",
  );
  for (const side of [-1, 1]) {
    loft(
      [
        [0.056, -0.032, 0.123, 0.054, 0.019],
        [0.123, -0.059, 0.098, 0.049, 0.013],
        [0.172, -0.091, 0.034, 0.026, 0.009],
        [0.19, -0.102, -0.013, 0.002, 0.002],
      ],
      "flipper",
      side,
    );
    loft(
      [
        [0, 0, -0.443, 0.041, 0.017],
        [0.065, 0.002, -0.452, 0.055, 0.013],
        [0.129, 0.008, -0.482, 0.041, 0.009],
        [0.182, 0.018, -0.541, 0.002, 0.002],
      ],
      "flipper",
      side,
    );
    loft(
      [
        [0.07, 0.003, 0.237, 0.002, 0.002],
        [0.076, 0.003, 0.248, 0.006, 0.007],
        [0.07, 0.003, 0.257, 0.001, 0.001],
      ],
      "eye",
      side,
    );
  }
  const g = new T.BufferGeometry();
  const pos = new T.Float32BufferAttribute(xyz, 3);
  g.setAttribute("position", pos);
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const bend = pos.clone();
  for (let i = 0; i < pos.count; i++) {
    const k = T.MathUtils.smoothstep(-pos.getZ(i), 0.03, 0.59);
    bend.setY(i, pos.getY(i) + k * 0.114);
  }
  g.morphAttributes.position = [bend];
  return g;
}

export function dolphins(parent: T.Group, depth: Sample, height: Sample) {
  const group = new T.Group();
  group.name = "Channel dolphins";
  parent.add(group);
  const shape = bottlenose(),
    skin = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.28,
      side: T.DoubleSide,
    });
  const pair = [1, 0.84].map((scale) => {
    const body = new T.Mesh(shape, skin);
    body.scale.setScalar(scale);
    body.visible = false;
    group.add(body);
    return { body, x: 0, z: 0, start: 0, entered: false };
  });
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial({ color: 0xe3ffff, emissive: 0x314957 }),
    96,
  );
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(drops);
  const bead = new T.Object3D();
  // Three consecutive breaches along a fixed eastbound channel.
  // The pod keeps its line even if the rider turns away.
  let leg = 0,
    finish = -Infinity,
    hint: string | undefined,
    reward = false;
  let next = 0.8,
    born = -Infinity,
    count = 0,
    last = 0,
    dx = 0,
    dz = 0;
  function reset() {
    next = 0.8;
    leg = 0;
    finish = -Infinity;
    hint = undefined;
    reward = false;
    born = -Infinity;
    last = count = 0;
    group.visible = false;
  }
  reset();
  function update(
    ride: Ride,
    hidden: boolean,
    drifting = false,
    challenges = true,
  ) {
    const t = ride.elapsed;
    if (t < last) reset();
    last = t;
    group.visible = false;
    reward = false;
    hint = undefined;
    if (hidden) {
      leg = 0;
      finish = -Infinity;
      born = -Infinity;
      next = Math.max(next, t + 1.1);
      return false;
    }
    const x = ride.x * riderScale,
      z = ride.z * riderScale;
    const d = x - dolphinStart.x,
      lateral = z - dolphinStart.z;
    const running =
      challenges &&
      d >= -2 &&
      d < 39 &&
      Math.abs(lateral) < 6 &&
      t - finish > 2;
    if (t - finish < 2 && challenges) hint = "Dolphin run \u00b7 Boost";
    if (
      !running ||
      ride.recovery ||
      Math.abs(lateral) > 3.5 ||
      Math.sin(ride.heading) < 0.55
    )
      leg = 0;
    if (running && !ride.recovery) {
      if (
        !leg &&
        d < 5 &&
        Math.sin(ride.heading) > 0.75 &&
        ride.speed > 5.6 &&
        Math.abs(lateral) < 3
      ) {
        leg = 1;
        next = t;
      }
      if (leg) {
        if (d >= leg * 9 + 2) {
          if (ride.speed < 5.6) leg = 0;
          else if (++leg > 3) {
            leg = 0;
            reward = true;
            finish = t;
            hint = "Dolphin run \u00b7 Boost";
          }
        }
        if (leg) hint = "Follow dolphins " + (leg - 1) + "/3";
      } else if (d < 5) hint = "Dolphin run \u00b7 Ride east";
    }
    if (t >= next && (drifting || ride.speed > 5.6) && !ride.recovery) {
      next = t + 0.65;
      // Commit to a world-space course on takeoff. Turning the board cannot
      // steer a dolphin in midair. Reject both tracks if either crosses land.
      const heading = leg ? dolphinStart.heading : ride.heading;
      const fx = sin(heading),
        fz = cos(heading);
      const speed = T.MathUtils.clamp(ride.speed * riderScale + 0.86, 3.5, 5.6);
      for (const sign of [1, -1]) {
        const side = count % 2 ? sign : -sign;
        let clear = depth(x, z) > 0.8;
        for (const [i, d] of pair.entries()) {
          const offset = side * (1.42 + 0.84 * i),
            ahead = (leg ? 2.1 : 0.64) + 1.46 * i;
          d.x = x + fz * offset + fx * ahead;
          d.z = (leg ? dolphinStart.z : z) - fx * offset + fz * ahead;
          for (let j = -1; j <= Math.ceil((speed * 1.49) / 0.48); j++) {
            if (depth(d.x + fx * j * 0.48, d.z + fz * j * 0.48) < 0.84) {
              clear = false;
              break;
            }
          }
        }
        if (!clear) continue;
        born = t;
        dx = fx * speed;
        dz = fz * speed;
        count++;
        next =
          t +
          (leg
            ? 2.35
            : count === 1 && !drifting
              ? 8
              : 23 + 5 * sin(count * 1.81));
        for (const [i, d] of pair.entries()) {
          d.start = t + i * 0.46;
          d.entered = false;
          d.body.rotation.order = "YXZ";
          d.body.rotation.y = heading;
        }
        break;
      }
    }
    if (t - born > 2.55) return false;
    let splash = false;
    drops.count = 0;
    for (const [index, d] of pair.entries()) {
      const a = t - d.start;
      const b = d.body;
      b.visible = false;
      if (a < 0) continue;
      const px = d.x + dx * a,
        pz = d.z + dz * a;
      if (a < 1.42 && Math.hypot(px - x, pz - z) < 10) {
        const v = a - 0.71;
        const h = 0.67 - 0.105 * index - 2.65 * v * v;
        b.position.set(px, height(px, pz) + h, pz);
        b.rotation.x = Math.atan2(5.3 * v, Math.hypot(dx, dz));
        b.rotation.z = 0.22 * sin(a * 3.8 + index);
        b.morphTargetInfluences![0] = 0.92 * sin(a * 6.6 + 1.47);
        b.visible = true;
      }
      const entry = 1.21 - index * 0.04;
      if (!d.entered && a >= entry) {
        d.entered = true;
        splash ||= Math.hypot(px - x, pz - z) < 7;
      }
      for (const stamp of [0.21, entry]) {
        const age = a - stamp;
        if (age < 0 || age > 0.75) continue;
        const sx = d.x + dx * stamp,
          sz = d.z + dz * stamp,
          waterline = height(sx, sz);
        for (let k = 0; k < 24; k++) {
          const u = age / 0.75,
            theta = k * 2.4,
            rad = 0.09 + age * (0.38 + 0.24 * sin(k * 7));
          const lift =
            k % 3 ? Math.max(0, age * (1.6 + 0.8 * cos(51 * k) - 4 * age)) : 0;
          const size = 0.026 * (1 - u);
          bead.position.set(
            sx + rad * sin(theta),
            waterline + lift + 0.02,
            sz + rad * cos(theta),
          );
          bead.rotation.y = theta;
          bead.scale.set(
            size * (lift ? 1 : 2.2),
            size * (lift ? 1.7 : 0.7),
            size,
          );
          bead.updateMatrix();
          drops.setMatrixAt(drops.count++, bead.matrix);
        }
      }
    }
    drops.visible = drops.count > 0;
    if (drops.visible) drops.instanceMatrix.needsUpdate = true;
    group.visible = drops.visible || pair.some((d) => d.body.visible);
    return splash;
  }
  return {
    group,
    update,
    reset,
    get hint() {
      return hint;
    },
    get reward() {
      return reward;
    },
  };
}
