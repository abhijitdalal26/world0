import * as T from "three";
import { deflect, type Ride } from "./ride";
import { caldera, type RunKind, type StuntRun } from "./stuntRuns";
import { krakenHead } from "./krakenHead";

const { sin, cos, PI } = Math;
const TAU = PI * 2;
const ink = 0x172338,
  red = 0xff4629,
  cream = 0xfff3cb;
function build(kind: RunKind) {
  const group = new T.Group();
  const mats = new Map<number, T.Material>();
  function part(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    a = 1,
    b = 1,
    d = 1,
    lit = true,
    parent: T.Object3D = group,
  ) {
    const key = lit ? c : -c;
    if (!mats.has(key))
      mats.set(
        key,
        lit
          ? new T.MeshStandardMaterial({ color: c, roughness: 0.45 })
          : new T.MeshBasicMaterial({ color: c }),
      );
    const m = new T.Mesh(g, mats.get(key));
    m.position.set(x, y, z);
    m.scale.set(a, b, d);
    parent.add(m);
    return m;
  }
  const ball = () => new T.SphereGeometry(1, 20, 12);
  const box = () => new T.BoxGeometry();
  const rotor = new T.Group(),
    tail = new T.Group();
  group.add(rotor, tail);
  if (kind === "heli") {
    part(ball(), red, 0, 0.53, 0, 0.46, 0.44, 0.91);
    part(ball(), 0x183b50, 0, 0.59, 0.31, 0.44, 0.38, 0.65);
    part(ball(), cream, 0, 0.34, 0.06, 0.45, 0.22, 0.79);
    part(ball(), ink, 0, 0.92, -0.22, 0.28, 0.18, 0.51);
    part(box(), ink, 0, 1.06, 0, 0.07, 0.29, 0.07);
    part(
      new T.CylinderGeometry(0.068, 0.185, 1.53, 12),
      red,
      0,
      0.66,
      -1.28,
    ).rotation.x = -1.42;
    part(box(), red, 0, 0.93, -2.02, 0.07, 0.72, 0.25).rotation.x = -0.28;
    part(box(), cream, 0, 1.17, -2.08, 0.08, 0.1, 0.26).rotation.x = -0.28;
    part(box(), ink, 0, 0.83, -1.82, 0.8, 0.042, 0.19);
    for (const s of [-1, 1]) {
      part(box(), ink, s * 0.46, 0, 0, 0.048, 0.05, 1.56);
      part(box(), cream, s * 0.46, 0.045, 0.8, 0.052, 0.05, 0.26).rotation.x =
        -0.38;
      for (const z of [-0.38, 0.38])
        part(box(), ink, s * 0.36, 0.15, z, 0.047, 0.4, 0.048).rotation.z =
          s * 0.57;
      part(box(), ink, s * 0.435, 0.58, 0.06, 0.036, 0.45, 0.046);
      part(box(), red, s * 0.425, 0.72, -0.25, 0.066, 0.28, 0.37);
      part(box(), ink, s * 0.46, 0.72, -0.25, 0.018, 0.21, 0.29);
      part(box(), ink, s * 1.17, 0, 0, 2.34, 0.026, 0.086, true, rotor);
      part(box(), 0xffd636, s * 2.32, 0, 0, 0.19, 0.029, 0.09, true, rotor);
    }
    part(box(), ink, 0.59, -0.015, 0, 0.41, 0.04, 1.42);
    part(box(), 0xffda26, 0.78, 0.004, 0, 0.022, 0.024, 1.42);
    rotor.position.y = 1.18;
    tail.position.set(0.1, 0.85, -2.04);
    part(box(), ink, 0, 0, 0, 0.03, 0.64, 0.058, true, tail);
  } else if (kind === "plane") {
    part(ball(), red, 0, 0, 0, 0.28, 0.29, 1.37);
    part(ball(), 0x113952, 0, 0.23, 0.02, 0.21, 0.22, 0.49);
    part(box(), cream, 0, -0.025, 0.22, 3.75, 0.067, 0.56);
    part(box(), red, 0, 0.08, -1, 1.26, 0.065, 0.32);
    part(box(), red, 0, 0.32, -1, 0.06, 0.58, 0.34).rotation.x = -0.31;
    for (const s of [-1, 1]) {
      part(box(), ink, s * 1.23, -0.022, 0.22, 0.18, 0.075, 0.56);
      part(box(), red, s * 1.72, -0.022, 0.22, 0.39, 0.078, 0.57);
    }
    rotor.position.z = 1.39;
    part(box(), ink, 0, 0, 0, 0.08, 1.37, 0.03, true, rotor);
    part(ball(), 0xffdc43, 0, 0, 1.42, 0.11, 0.11, 0.17);
  } else if (kind === "lava") {
    const rock = 0x443039;
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      part(
        new T.DodecahedronGeometry(1),
        i % 2 ? 0x503740 : rock,
        cos(a) * 3,
        -0.8,
        sin(a) * 3,
        2.35,
        2.5 + 0.57 * sin(i * 5),
        2.2,
      );
    }
    part(new T.CylinderGeometry(0.98, 5, 6.75, 19), rock, 0, 2, 0);
    part(
      new T.CylinderGeometry(0.96, 1.07, 0.16, 22),
      0xff6e09,
      0,
      5.38,
      0,
      1,
      1,
      1,
      false,
    );
    for (let i = 0; i < 7; i++) {
      const a = 2.2 + i * 0.45;
      const points = Array.from({ length: 18 }, (_, j) => {
        const q = a + 0.07 * sin(j * 0.83 + i),
          d = 0.96 + j * 0.252;
        return new T.Vector3(d * cos(q), 5.42 - j * 0.34, d * sin(q));
      });
      const path = new T.CatmullRomCurve3(points);
      part(
        new T.TubeGeometry(path, 24, 0.155, 6),
        0xfc2f07,
        0,
        0,
        0,
        1,
        1,
        1,
        false,
      );
      part(
        new T.TubeGeometry(path, 24, 0.066, 5),
        0xffbd25,
        0.1 * cos(a),
        0.075,
        0.1 * sin(a),
        1,
        1,
        1,
        false,
      );
    }
  } else if (kind === "escape") {
    const head = krakenHead(true);
    group.add(head.group);
    for (const side of [-1, 1]) {
      const path = new T.CatmullRomCurve3([
        new T.Vector3(side * 1.7, -2, 1),
        new T.Vector3(side * 4, 2.4, 1.2),
        new T.Vector3(side * 5.6, 5.3, 2),
        new T.Vector3(side * 4.35, 6.9, 3.5),
        new T.Vector3(side * 3.9, 5.7, 4),
      ]);
      const tube = new T.TubeGeometry(path, 36, 1, 10);
      const p = tube.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = Math.floor(i / 11) / 36,
          center = path.getPointAt(u);
        const v = new T.Vector3()
          .fromBufferAttribute(p, i)
          .lerp(center, 0.08 + 0.88 * u);
        p.setXYZ(i, v.x, v.y, v.z);
      }
      tube.computeVertexNormals();
      const limb = part(tube, 0xa62c39, 0, 0, 0);
      for (let j = 1; j < 13; j++) {
        const v = path.getPointAt(j / 14),
          r = 0.26 * (1 - j / 17);
        part(
          new T.TorusGeometry(r, r * 0.33, 5, 10),
          0xff9364,
          v.x,
          v.y,
          v.z + 0.87 * (1 - j / 14),
          1,
          1,
          1,
          true,
          limb,
        );
      }
    }
    return {
      group,
      animate(t: number) {
        head.update(t, 0.55, 0, true);
        group.children
          .slice(-2)
          .forEach((a, i) => (a.rotation.z = 0.19 * sin(t * 2.4 + i * 3)));
      },
    };
  }
  return {
    group,
    animate(t: number) {
      if (kind === "plane") rotor.rotation.z = t * 43;
      else rotor.rotation.y = t * 33;
      tail.rotation.x = t * 43;
    },
  };
}

// The volcano is solid even when approached from behind or after a failed run.
export function avoidCaldera(r: Ride, unit: number) {
  const x = r.x * unit - caldera.x,
    z = r.z * unit - caldera.z;
  if (Math.abs(x) > caldera.radius || Math.abs(z) > caldera.radius) return;
  const d = Math.hypot(x, z);
  if (d >= caldera.radius) return;
  const nx = d ? x / d : -1,
    nz = d ? z / d : 0;
  r.x = (caldera.x + nx * caldera.radius) / unit;
  r.z = (caldera.z + nz * caldera.radius) / unit;
  deflect(r, nx, nz);
}

// Approach from outside the framing. Meet the rider near the apex even
// when a manual takeoff comes earlier or later than the assisted jump.
export function flybyPhase(age: number, flight: number) {
  const approach = -1.02 - 1.7 * Math.exp(-0.85 * (age - Math.max(0, flight)));
  if (flight < 0) return approach;
  return Math.min(
    3,
    flight -
      1.02 +
      (approach + 1.02) * (1 - T.MathUtils.smoothstep(flight, 0, 1)),
  );
}
export function stuntArt(parent: T.Group) {
  const assets = new Map<RunKind, ReturnType<typeof build>>();
  const flecks = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
    180,
  );
  flecks.frustumCulled = false;
  flecks.visible = false;
  parent.add(flecks);
  const dummy = new T.Object3D(),
    tint = new T.Color();
  const departure = new T.Vector3(),
    velocity = new T.Vector3(-2.7, 1.3, 3.25);
  let last: T.Group | undefined;
  return (
    run: StuntRun,
    x: number,
    y: number,
    z: number,
    water: (a: number, b: number) => number,
  ) => {
    if (last) last.visible = false;
    flecks.visible = false;
    // Keep the rock face in place if the rider turns away mid-run.
    const nearby = Math.hypot(x - caldera.x, z - caldera.z) < 35;
    if (nearby && !assets.has("lava")) {
      const volcano = build("lava");
      volcano.group.position.set(caldera.x, 0, caldera.z);
      assets.set("lava", volcano);
      parent.add(volcano.group);
    }
    const rock = assets.get("lava");
    if (rock) rock.group.visible = nearby;
    const site = run.site;
    if (!site) return;
    const { kind } = site,
      t = run.time,
      f = run.flight;
    if (["heli", "plane", "escape", "lava"].includes(kind)) {
      if (!assets.has(kind)) {
        const obj = build(kind);
        assets.set(kind, obj);
        parent.add(obj.group);
      }
      const object = assets.get(kind)!;
      const g = (last = object.group);
      g.visible = true;
      object.animate(t);
      if (kind === "heli") {
        const away = Math.max(0, f);
        // Depart from the skid position, including the local swell at release.
        if (!run.carrying)
          g.position.copy(departure).addScaledVector(velocity, away);
        if (run.carrying)
          departure.copy(g.position.set(x - 0.67, y - 0.037, z));
        g.rotation.z = 0.04 * sin(2 * t) + 0.19 * Math.min(1, away);
      } else if (kind === "plane") {
        const p = flybyPhase(t, f);
        g.position.set(
          7 * p + site.x,
          3.1 + 0.6 * p * p + 0.24 * sin(4 * p),
          site.z + 14 - 1.4 * p,
        );
        g.rotation.set(-0.22 * p, 1.77, 0.35 + 0.65 * p, "YXZ");
      } else if (kind === "lava") {
        g.position.set(caldera.x, 0, caldera.z);
      } else {
        g.position.set(
          site.x + 0.84 + 0.47 * sin(2 * t),
          -3.9 +
            3.55 * T.MathUtils.smoothstep(t, 0.75, 2.6) +
            0.12 * sin(t * 2) -
            (1 - run.mix) * 4.6,
          site.z - 6 + t * 2.55,
        );
        g.scale.setScalar(0.69);
        g.rotation.y = 0.14 * sin(t * 2);
      }
    }
    if (!["lava", "fire", "neon", "heli", "escape"].includes(kind)) return;
    flecks.visible = true;
    const base = water(x, z);
    for (let i = 0; i < flecks.count; i++) {
      const u = (i * 0.61803 + t * (kind === "lava" ? 0.5 : 1.28)) % 1,
        a = i * 2.39996 + sin(i * 3.47) * 2.42;
      let px = x,
        py = base,
        pz = z,
        size = 0.021 * (1 - u),
        color = 0xffac24;
      if (kind === "lava") {
        const reach = u * (1.4 + (4 * (i % 11)) / 11);
        px = caldera.x + reach * cos(a);
        pz = caldera.z + reach * sin(a);
        py = 5.3 + u * (12 + (9 * (i % 7)) / 7) - u * u * 24;
        size = 0.05 + (0.075 * (i % 8)) / 8;
        color = i % 3 ? 0xff6209 : 0xffd834;
      } else if (kind === "fire") {
        const offset = ((i * 1.371) % 8) - 1;
        px = site.x + 1.1 + 0.29 * sin(a);
        pz = z + offset;
        py = base + 0.52 + u * (0.6 + 0.65 * sin(a)) + 0.23 * sin(offset + t);
        if (pz < site.z + 3 || pz > site.z + 18) size = 0;
        color = i % 3 ? 0xff7423 : 0xffdc5c;
      } else if (kind === "neon") {
        px = x + cos(a) * (0.16 + u * 0.78);
        pz = z - u * 2.7;
        py = y + 0.09 + sin(a) * u * 0.59 - 0.36 * u * u;
        size *= 0.82;
        color = i % 2 ? 0x29fff3 : 0xff41cf;
      } else {
        const radius = 0.73 + u * (kind === "heli" ? 1.7 : 2.5);
        px = site.x + radius * cos(a);
        pz =
          (kind === "heli" ? site.z + 7 : site.z - 6 + t * 2.55) +
          radius * sin(a);
        py = base + u * (1 - u) * (kind === "heli" ? 0.45 : 2.8);
        color = 0xdafcff;
        size = 0.05 * (1 - u);
      }
      dummy.position.set(px, py, pz);
      dummy.scale.set(size, size * (kind === "fire" ? 2.8 : 1.3), size);
      dummy.updateMatrix();
      flecks.setMatrixAt(i, dummy.matrix);
      flecks.setColorAt(i, tint.set(color));
    }
    flecks.instanceMatrix.needsUpdate = true;
    flecks.instanceColor!.needsUpdate = true;
  };
}
