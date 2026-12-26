import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AmbientPose } from "./ambientRoutes";
import { surface } from "./ride";

type V = [number, number, number];
const clamp = T.MathUtils.clamp;
const palette = [
  {
    shirt: 0xe25d40,
    cuff: 0xffd99f,
    skin: 0x935736,
    hair: 0x332b29,
    deck: 0x4bbda9,
    rail: 0xffdf99,
  },
  {
    shirt: 0x386797,
    cuff: 0x91e6da,
    skin: 0xba805e,
    hair: 0x473328,
    deck: 0xffc256,
    rail: 0x334d66,
  },
];

/** Build an entire NPC in two poses. Morphing feet stay planted; islands don't
 * need another copy of the player's articulated rig, board shop or textures. */
function figure(slot: number, bend: number, kite: boolean) {
  const tint = palette[slot % 2],
    parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: number) {
    const b = g.index ? g.toNonIndexed() : g;
    if (b !== g) g.dispose();
    b.deleteAttribute("uv");
    const rgb = new Float32Array(b.attributes.position.count * 3),
      c = new T.Color(color);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    b.setAttribute("color", new T.BufferAttribute(rgb, 3));
    parts.push(b);
  }
  function oval(p: V, size: V, c: number) {
    const g = new T.SphereGeometry(1, 8, 5);
    g.scale(...size);
    g.translate(...p);
    add(g, c);
  }
  function link(a: V, b: V, ra: number, rb: number, c: number) {
    const delta = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new T.CylinderGeometry(rb, ra, delta.length(), 7, 1, false);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        delta.normalize(),
      ),
    );
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    add(g, c);
  }
  function tris(points: number[], c: number) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.computeVertexNormals();
    add(g, c);
  }
  // Curved rails, lifted nose and a small contrasting deck inlay read even
  // when the shore rider is too far away to make out clothing.
  const outline = kite
    ? [
        [-1, 0.18],
        [-0.9, 0.28],
        [-0.5, 0.3],
        [0.42, 0.3],
        [0.92, 0.28],
        [1, 0.17],
      ]
    : [
        [-1.2, 0.14],
        [-0.93, 0.24],
        [-0.4, 0.32],
        [0.38, 0.33],
        [0.92, 0.24],
        [1.32, 0.045],
      ];
  for (let i = 1; i < outline.length; i++) {
    const [a, wa] = outline[i - 1],
      [b, wb] = outline[i];
    const deck = (z: number) => 0.085 + 0.087 * Math.pow(Math.abs(z) / 1.32, 3);
    const ya = deck(a),
      yb = deck(b);
    const top: number[] = [],
      side: number[] = [];
    for (const sign of [-1, 1]) {
      const A: V = [0, ya, a],
        B: V = [sign * wa, ya - 0.032, a],
        C: V = [0, yb, b],
        D: V = [sign * wb, yb - 0.032, b];
      if (sign < 0) top.push(...A, ...B, ...C, ...B, ...D, ...C);
      else top.push(...A, ...C, ...B, ...B, ...C, ...D);
      const E: V = [sign * wa * 0.9, ya - 0.097, a],
        F: V = [sign * wb * 0.9, yb - 0.097, b];
      if (sign < 0) side.push(...B, ...E, ...D, ...E, ...F, ...D);
      else side.push(...B, ...D, ...E, ...E, ...D, ...F);
    }
    tris(top, i === 2 || i === outline.length - 1 ? tint.rail : tint.deck);
    tris(side, 0xe3d3ab);
  }
  const lowerY = 0.82 - bend * 0.19,
    shift = -0.06 - bend * 0.13,
    shY = lowerY + 0.39 - bend * 0.045;
  const shorts = 0x263844;
  oval([shift, lowerY, 0], [0.131, 0.155, 0.178], shorts);
  // Sideways stance: knees bend toward the toe rail, feet face out slightly.
  for (const side of [-1, 1]) {
    const hip: V = [shift, lowerY, side * 0.126];
    const knee: V = [
      0.14 + bend * 0.14,
      lowerY * 0.55 + 0.015,
      side * (0.23 + bend * 0.025),
    ];
    const ankle: V = [-0.015, 0.125, side * (kite ? 0.39 : 0.45)];
    const hem: V = [
      hip[0] * 0.45 + knee[0] * 0.55,
      hip[1] * 0.45 + knee[1] * 0.55,
      hip[2] * 0.45 + knee[2] * 0.55,
    ];
    link(hip, hem, 0.116, 0.098, shorts);
    link(hem, knee, 0.079, 0.071, tint.skin);
    link(knee, ankle, 0.074, 0.044, tint.skin);
    oval([0.056, 0.124, ankle[2]], [0.139, 0.049, 0.059], tint.skin);
  }
  const cx = shift + 0.08 + bend * 0.12;
  oval(
    [cx, lowerY + 0.2 - bend * 0.019, 0.016],
    [0.133, 0.284, 0.197],
    tint.shirt,
  );
  oval([cx + 0.015, shY, 0.008], [0.107, 0.097, 0.21], tint.shirt);
  link(
    [cx + 0.038, shY + 0.035, 0.018],
    [cx + 0.08, shY + 0.147, 0.044],
    0.065,
    0.055,
    tint.skin,
  );
  const head: V = [cx + 0.087, shY + 0.224, 0.075];
  oval(head, [0.11, 0.139, 0.101], tint.skin);
  oval(
    [head[0] - 0.009, head[1] + 0.062, head[2] - 0.015],
    [0.112, 0.095, 0.108],
    tint.hair,
  );
  if (slot === 0)
    // tied hair keeps a distinct silhouette at the horizon
    oval(
      [head[0] - 0.08, head[1] + 0.076, head[2] - 0.068],
      [0.071, 0.067, 0.061],
      tint.hair,
    );
  oval(
    [head[0] + 0.079, head[1] + 0.004, head[2] + 0.045],
    [0.043, 0.031, 0.034],
    tint.skin,
  );
  for (const s of [-1, 1]) {
    const shoulder: V = [cx + 0.006, shY, s * 0.174];
    const elbow: V = kite
      ? [cx + 0.195, shY - 0.105, s * 0.234]
      : [
          cx + 0.13 + bend * 0.08,
          shY - 0.09 + bend * 0.05,
          s * (0.37 + bend * 0.02),
        ];
    const hand: V = kite
      ? [cx + 0.38, shY + 0.094, s * 0.14]
      : [
          cx + 0.25 + bend * 0.08,
          shY + (s === 1 ? 0.019 : -0.115) + s * bend * 0.07,
          s * (0.53 + bend * 0.03),
        ];
    const sleeve: V = [
      0.47 * shoulder[0] + 0.53 * elbow[0],
      0.47 * shoulder[1] + 0.53 * elbow[1],
      0.47 * shoulder[2] + 0.53 * elbow[2],
    ];
    link(shoulder, sleeve, 0.085, 0.072, tint.shirt);
    link(sleeve, elbow, 0.06, 0.053, tint.skin);
    link(elbow, hand, 0.053, 0.035, tint.skin);
    oval(hand, [0.047, 0.042, 0.044], tint.skin);
    if (kite) {
      // Small crescent traction kite in the wind window, not a second
      // paraglider: steer bar, twin tensioned lines and swept-under tips.
      const grip: V = [hand[0], hand[1], s * 0.2];
      link([grip[0], grip[1], 0], grip, 0.022, 0.022, tint.cuff);
      link(grip, [2.5, 5.2, s * 1.48], 0.008, 0.007, 0x657780);
    }
  }
  if (kite) {
    for (let n = 0; n < 8; n++) {
      const v = (k: number, rear: boolean): V => {
        const q = (k - 4) / 4,
          sag = q * q;
        return [
          2.5 + 0.2 * (1 - sag) + (rear ? -0.46 * (1 - 0.55 * sag) : 0),
          5.2 + 0.92 * (1 - sag) - (rear ? 0.12 : 0),
          1.48 * q,
        ];
      };
      const a = v(n, false),
        b = v(n + 1, false),
        c = v(n, true),
        d = v(n + 1, true);
      // Two faces: visible from below and above without a second material.
      tris(
        [
          ...a,
          ...c,
          ...b,
          ...b,
          ...c,
          ...d,
          ...a,
          ...b,
          ...c,
          ...b,
          ...d,
          ...c,
        ],
        n === 0 || n === 7 || n === 3
          ? 0x304a65
          : n === 4
            ? 0xffe8b5
            : 0xf5ac42,
      );
    }
  }
  const out = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return out;
}
function movingFigure(slot: number, kite: boolean) {
  const g = figure(slot, 0, kite),
    folded = figure(slot, 1, kite);
  g.morphAttributes.position = [folded.attributes.position];
  g.morphAttributes.normal = [folded.attributes.normal];
  folded.dispose();
  g.computeBoundingSphere();
  return g;
}

// Enough samples for roughly one board-length of trailing carve. All riders'
// wash shares a single opaque, broken set of whitewater slivers and draw call.
const STAMPS = 8;
type Stamp = { x: number; z: number; t: number; sin: number; cos: number };
function createWash(scene: T.Scene, capacity: number) {
  const max = capacity * (STAMPS - 1) * 2 * 6;
  const p = new T.Float32BufferAttribute(new Float32Array(max * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", p);
  geometry.setDrawRange(0, 0);
  const mat = new T.MeshBasicMaterial({
    color: 0xb3ece0,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = "Local surfers · rail wash";
  mesh.frustumCulled = false;
  scene.add(mesh);
  const memory = Array.from({ length: capacity }, () => ({
    history: Array.from(
      { length: STAMPS },
      () => ({ x: 0, z: 0, t: -1, sin: 0, cos: 1 }) as Stamp,
    ),
    head: 0,
    count: 0,
    seed: NaN,
  }));
  let written = 0;
  function ribbon(i: number, pose: AmbientPose, time: number) {
    const m = memory[i],
      sin = Math.sin(pose.heading),
      cos = Math.cos(pose.heading);
    const x = pose.x - 1.05 * sin,
      z = pose.z - 1.05 * cos;
    let prev = m.history[(m.head + STAMPS - 1) % STAMPS];
    if (
      m.seed !== pose.seed ||
      time < prev.t ||
      time - prev.t > 0.35 ||
      Math.hypot(prev.x - x, prev.z - z) > 5
    )
      m.count = 0;
    m.seed = pose.seed;
    if (!m.count || time - prev.t >= 0.105) {
      prev = m.history[m.head];
      prev.x = x;
      prev.z = z;
      prev.sin = sin;
      prev.cos = cos;
      prev.t = time;
      m.head = (m.head + 1) % STAMPS;
      m.count = Math.min(STAMPS, m.count + 1);
    }
    // Each row follows the *current* swell at that past world position.
    // Narrow parallel lines don't need the full player wake shader or spray.
    const h = (xx: number, zz: number) => surface(xx, zz, time).height + 0.065;
    for (const s of [-1, 1]) {
      let lastX = 0,
        lastY = 0,
        lastZ = 0,
        lastW = 0,
        lastC = 0,
        lastS = 0;
      for (let j = 0; j < m.count; j++) {
        const q = m.history[(m.head - m.count + j + STAMPS) % STAMPS],
          age = Math.max(0, time - q.t);
        const spread = 0.19 + 0.43 * age,
          width = Math.max(0, 0.066 * (1 - age / 0.88)) * pose.presence;
        const cx = q.x + s * q.cos * spread,
          cz = q.z - s * q.sin * spread,
          cy = h(cx, cz);
        if (j > 0 && Math.hypot(cx - lastX, cz - lastZ) > 0.04) {
          const ax = lastX - lastW * lastC,
            az = lastZ + lastW * lastS;
          const bx = lastX + lastW * lastC,
            bz = lastZ - lastW * lastS;
          const dx = cx - width * q.cos,
            dz = cz + width * q.sin,
            ex = cx + width * q.cos,
            ez = cz - width * q.sin;
          p.setXYZ(written++, ax, lastY, az);
          p.setXYZ(written++, bx, lastY, bz);
          p.setXYZ(written++, dx, cy, dz);
          p.setXYZ(written++, bx, lastY, bz);
          p.setXYZ(written++, ex, cy, ez);
          p.setXYZ(written++, dx, cy, dz);
        }
        lastX = cx;
        lastY = cy;
        lastZ = cz;
        lastW = width;
        lastC = q.cos;
        lastS = q.sin;
      }
    }
  }
  return {
    begin() {
      written = 0;
    },
    skip(i: number) {
      memory[i].count = 0;
    },
    ribbon,
    end() {
      p.needsUpdate = written > 0;
      geometry.setDrawRange(0, written);
      mesh.visible = written > 0;
    },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      mat.dispose();
    },
  };
}

export function createAmbientRiders(scene: T.Scene, capacity: number) {
  const n = Number.isFinite(capacity) ? clamp(Math.floor(capacity), 0, 2) : 0;
  const root = new T.Group();
  root.name = "Local wave riders";
  scene.add(root);
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
  });
  const geometry = new Map<string, T.BufferGeometry>();
  function shape(slot: number, kite: boolean) {
    const key = slot + ":" + kite;
    let g = geometry.get(key);
    if (!g) {
      g = movingFigure(slot, kite);
      geometry.set(key, g);
    }
    return g;
  }
  const actors = Array.from({ length: n }, (_, i) => {
    const m = new T.Mesh(shape(i, false), material);
    m.name =
      i === 0 ? "Break surfer · jade longboard" : "Break surfer · ochre board";
    m.rotation.order = "YXZ";
    m.visible = false;
    root.add(m);
    return m;
  });
  const wash = createWash(scene, n);
  return {
    update(poses: readonly AmbientPose[], time: number) {
      wash.begin();
      actors.forEach((m, i) => {
        const p = poses[i];
        if (!p || !(p.presence > 0.005)) {
          m.visible = false;
          wash.skip(i);
          return;
        }
        const w = surface(p.x, p.z, time),
          s = Math.sin(p.heading),
          c = Math.cos(p.heading);
        const kite = i === 1 && (p.seed >>> 0) % 3 === 1;
        const g = shape(i, kite);
        if (m.geometry !== g) {
          m.geometry = g;
          m.updateMorphTargets();
        }
        m.visible = true;
        m.position.set(p.x, p.y - 0.016, p.z);
        m.rotation.set(
          -Math.atan(w.dx * s + w.dz * c),
          p.heading,
          Math.atan(w.dx * c - w.dz * s) + clamp(p.bank, -0.28, 0.28),
        );
        m.scale.setScalar(clamp(p.presence, 0, 1));
        m.morphTargetInfluences![0] = clamp(
          0.18 +
            Math.abs(p.bank) * 1.35 +
            w.crest * 0.3 +
            0.07 * Math.sin(time * 1.7 + (p.seed % 29)),
          0,
          1,
        );
        if (p.presence > 0.3) wash.ribbon(i, p, time);
        else wash.skip(i);
      });
      wash.end();
    },
    dispose() {
      root.removeFromParent();
      geometry.forEach((g) => g.dispose());
      material.dispose();
      wash.dispose();
    },
  };
}
