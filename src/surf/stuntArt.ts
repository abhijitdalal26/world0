import {
  rescueCabin,
  airframe,
  airfoil,
  rotorBlur,
  volcanicPeak,
} from "./stuntAssets";
import { stuntFX } from "./stuntFX";
import * as T from "three";
import { deflect, type Ride } from "./ride";
import {
  caldera,
  skyhook,
  wing,
  skyRing,
  gate,
  twinRing,
  arches,
  type RunKind,
  type StuntRun,
} from "./stuntRuns";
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
    for (const disc of rotorBlur(rotor, 2.4)) disc.rotation.x = PI / 2;
    for (const disc of rotorBlur(tail, 0.345)) disc.rotation.y = PI / 2;
    // Rescue pod, glazing, turbine shroud, door rails and safety markings.
    for (const s of [-1, 1]) {
      part(ball(), ink, s * 0.21, 0.858, -0.367, 0.102, 0.113, 0.36);
      part(
        new T.CylinderGeometry(0.076, 0.091, 0.19, 14),
        0x69717d,
        s * 0.21,
        0.858,
        -0.69,
      ).rotation.x = PI / 2;
      part(ball(), 0x101524, s * 0.21, 0.858, -0.785, 0.067, 0.067, 0.031);
      part(box(), cream, s * 0.058, 0.952, -2.01, 0.022, 0.107, 0.238);
      part(
        ball(),
        s > 0 ? 0x12f383 : 0xfe4630,
        s * 0.38,
        0.83,
        -1.81,
        0.038,
        0.032,
        0.039,
        false,
      );
    }
    part(ball(), ink, 0, 0.235, 0.71, 0.117, 0.094, 0.117);
    part(ball(), 0xffecba, 0, 0.219, 0.791, 0.08, 0.064, 0.065, false);
    part(ball(), 0xfcb337, 0, 1.22, 0.004, 0.122, 0.058, 0.122);
    for (let j = 0; j < 3; j++) {
      part(
        new T.CylinderGeometry(0.118 - j * 0.011, 0.123 - j * 0.011, 0.09, 12),
        cream,
        0,
        0.714 + 0.019 * j,
        -1.64 - 0.14 * j,
      ).rotation.x = -1.42;
    }

    group.add(rescueCabin());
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
    group.add(airfoil());
    rotorBlur(rotor, 0.69);
    part(ball(), cream, 0, -0.085, -0.035, 0.263, 0.228, 1.24);
    part(ball(), ink, 0, 0.215, -0.121, 0.233, 0.22, 0.048);
    part(ball(), ink, 0, 0.222, 0.31, 0.206, 0.181, 0.04);
    for (const s of [-1, 1]) {
      part(ball(), ink, s * 0.263, 0.041, -0.01, 0.023, 0.059, 0.48);
      part(ball(), cream, s * 0.26, 0.058, -0.01, 0.027, 0.023, 0.54);
      part(
        ball(),
        s > 0 ? 0x18eb6d : 0xff2131,
        1.872 * s,
        0.024,
        0.119,
        0.045,
        0.037,
        0.062,
        false,
      );
      part(box(), cream, 0.55 * s, 0.081, -1, 0.095, 0.068, 0.33);
    }
    for (const [z, r, c] of [
      [0.9, 0.231, ink],
      [0.97, 0.223, cream],
      [1.09, 0.21, ink],
      [1.23, 0.169, 0xffb029],
    ]) {
      part(
        new T.CylinderGeometry(r * 0.94, r, 0.084, 24),
        c,
        0,
        0,
        z,
      ).rotation.x = PI / 2;
    }
    part(box(), cream, 0, 0.411, -1.041, 0.069, 0.094, 0.333).rotation.x =
      -0.31;
    part(box(), red, 0, 0.08, -1, 1.26, 0.065, 0.32);
    part(box(), red, 0, 0.32, -1, 0.06, 0.58, 0.34).rotation.x = -0.31;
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
    const peak = volcanicPeak();
    group.add(peak.group);
    return { group, animate: peak.animate };
  } else if (kind === "escape") {
    const head = krakenHead(true, true);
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
      animate(t: number, along: number) {
        head.gape(
          T.MathUtils.smoothstep(along, 2, 7) *
            (1 - T.MathUtils.smoothstep(along, 10.7, 11.9)),
        );
        head.update(t, 0.55, 0, true);
        group.children
          .slice(-2)
          .forEach(
            (a, i) =>
              (a.rotation.z = 0.19 * sin(t * (1.9 + i * 0.25) + i * 2.6)),
          );
      },
    };
  }
  airframe(group);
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
  const fx = stuntFX(parent);
  function makeGate(
    site: typeof skyRing | typeof twinRing,
    gate: (typeof arches)[number],
    index: number,
  ) {
    const hoop = new T.Group();
    hoop.position.set(site.x, gate.height, site.z + gate.along);
    parent.add(hoop);
    const rim = new T.MeshStandardMaterial({
      color: 0xff8721,
      emissive: 0xb53800,
      roughness: 0.38,
    });
    hoop.add(new T.Mesh(new T.TorusGeometry(gate.radius, 0.092, 10, 96), rim));
    const stripe = new T.MeshBasicMaterial({ color: 0xfff8ce });
    const arcs = new T.InstancedMesh(
      new T.TorusGeometry(gate.radius, 0.096, 8, 8, PI / 12),
      stripe,
      12,
    );
    for (let i = 0; i < 12; i++)
      arcs.setMatrixAt(i, new T.Matrix4().makeRotationZ((i * PI) / 6));
    hoop.add(arcs);
    const inner = new T.Mesh(
      new T.TorusGeometry(gate.radius - 0.14, 0.019, 6, 80),
      new T.MeshBasicMaterial({ color: 0xffef8c }),
    );
    hoop.add(inner);
    // The response travels outward from the plane the rider just crossed.
    const ripple = new T.Mesh(
      inner.geometry,
      new T.MeshBasicMaterial({
        color: 0xbafff3,
        transparent: true,
        depthWrite: false,
      }),
    );
    hoop.add(ripple);
    let passedAt = -1;
    return (run: StuntRun, x: number, z: number, reduced: boolean) => {
      const passed = site === run.site && run.gatesPassed > index;
      hoop.visible = Math.hypot(x - hoop.position.x, z - hoop.position.z) < 36;
      if (!passed) passedAt = -1;
      if (hoop.visible) {
        if (passed && passedAt < 0) passedAt = run.time;
        const progress =
          passedAt < 0
            ? 1
            : T.MathUtils.clamp((run.time - passedAt) / 0.58, 0, 1);
        ripple.visible = !reduced && progress < 1;
        if (ripple.visible) {
          ripple.scale.setScalar(1.18 + 0.57 * (1 - (1 - progress) ** 2));
          ripple.material.opacity = 0.88 * (1 - progress) ** 2;
        }
        rim.color.setHex(passed ? 0x13ffd1 : 0xff8721);
        rim.emissive.setHex(passed ? 0x058a79 : 0xb53800);
        inner.material.color.setHex(passed ? 0xadfff7 : 0xffef8c);
      }
    };
  }
  const gates = [
    makeGate(skyRing, gate, 0),
    ...arches.map((g, i) => makeGate(twinRing, g, i)),
  ];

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
    board: T.Vector3,
    reduced = false,
    clock = 0,
    showPickup = true,
    heading = 0,
  ) => {
    if (last) last.visible = false;
    for (const update of gates) update(run, x, z, reduced);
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
    // The same aircraft waits at the start line and then follows the skid.
    const range = Math.hypot(x - skyhook.x, z - skyhook.z);
    if (!site && showPickup && range < 29) {
      let aircraft = assets.get("heli");
      if (!aircraft) {
        aircraft = build("heli");
        assets.set("heli", aircraft);
        parent.add(aircraft.group);
      }
      const g = (last = aircraft.group);
      const approach =
        (1 - T.MathUtils.smoothstep(range, 2.3, 7)) *
        T.MathUtils.smoothstep(cos(heading), 0.38, 0.81) *
        (1 - T.MathUtils.smoothstep(z - skyhook.z, 1.6, 4));
      const px = T.MathUtils.lerp(skyhook.x, x, approach);
      const pz = T.MathUtils.lerp(skyhook.z, z, approach);
      g.visible = true;
      aircraft.animate(reduced ? 0 : clock, 0);
      g.rotation.set(0, 0, 0);
      g.position.set(
        px - 0.67,
        water(px, pz) -
          0.037 +
          (1 - approach) * (0.89 + (reduced ? 0 : 0.07 * sin(clock * 2))),
        pz,
      );
    }
    const base = site ? water(x, z) : 0;
    fx(run, board.x, board.y, board.z, base);
    if (!site) return;
    const kind = site.kind,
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
      object.animate(kind === "heli" ? (reduced ? 0 : clock) : t, run.along);
      if (kind === "heli") {
        const away = Math.max(0, f);
        // Depart from the skid position, including the local swell at release.
        if (!run.carrying)
          g.position.copy(departure).addScaledVector(velocity, away);
        if (run.carrying)
          departure.copy(g.position.set(x - 0.67, y - 0.037, z));
        g.rotation.z =
          0.016 * sin(2 * t) + 0.24 * T.MathUtils.smoothstep(away, 0, 1.25);
        g.rotation.y = -0.58 * T.MathUtils.smoothstep(away, 0, 1.83);
        g.rotation.x = 0.12 * T.MathUtils.smoothstep(away, 0, 0.92);
      } else if (kind === "plane") {
        const p = flybyPhase(t, f);
        const align = T.MathUtils.smoothstep(f, 0, wing.catch),
          out = Math.max(0, f - wing.release);
        const centre = site.x + wing.x;
        const railZ =
          site.z + run.railStart + run.railSpeed * Math.max(f, 0) - 0.18;
        const nextZ = T.MathUtils.lerp(site.z + 10 - 1.35 * p, railZ, align);
        const approachY = 2.47 + 0.41 * p * p;
        const deck =
          run.grinding || (f >= 0 && f < wing.catch) ? y - 0.045 : 1.45;
        if (f <= wing.release) {
          g.position.set(
            T.MathUtils.lerp(site.x + 5 * p, centre, align),
            T.MathUtils.lerp(approachY, deck, align),
            nextZ,
          );
          departure.copy(g.position);
        } else {
          g.position.set(
            centre - 2.3 * out * out,
            departure.y + 0.62 * out * out,
            nextZ + out * out * 0.65,
          );
        }
        g.rotation.set(
          -0.11 * p * (1 - align) - 0.18 * out,
          1.25 * (1 - align) - 0.55 * out,
          0.34 * (1 - align) + 0.78 * T.MathUtils.smoothstep(out, 0, 1.6),
          "YXZ",
        );
      } else if (kind === "lava") {
        g.position.set(caldera.x, 0, caldera.z);
      } else {
        const rise =
          T.MathUtils.smoothstep(run.along, 0, 5.8) *
          (1 - T.MathUtils.smoothstep(run.along, 16, 22));
        g.position.set(
          site.x + 0.35 * run.variant,
          -4.6 + 4.18 * rise + 0.1 * sin(t * 2),
          site.z + 14.9,
        );
        g.scale.setScalar(0.57);
        g.rotation.y = PI + 0.15 * sin(t * 2);
        const snap = T.MathUtils.smoothstep(run.along, 11, 12.9);
        g.rotation.x = 0.19 * sin(snap * PI);
        g.position.y += 0.29 * sin(snap * PI);
        for (let j = 0; j < 2; j++) {
          const limb = g.children[g.children.length - 2 + j];
          limb.rotation.z +=
            (j ? 1 : -1) *
            0.24 *
            sin(PI * T.MathUtils.smoothstep(run.along, 3 + j, 10 + j));
        }
      }
    }
    if (!["lava", "fire", "neon", "heli", "escape"].includes(kind)) return;
    flecks.visible = true;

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
        const radius =
          0.73 + u * (kind === "heli" ? 1.7 : 2.5) + 0.41 * sin(12.37 * i);
        px = site.x + radius * cos(a);
        pz = (kind === "heli" ? site.z + 7 : site.z + 14.9) + radius * sin(a);
        py =
          base +
          u * (1 - u) * (kind === "heli" ? 0.45 : 2.8 + 1.4 * sin(i * 3.35));
        color = 0xdafcff;
        size = 0.034 * (1 - u);
      }
      size *= run.mix;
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
