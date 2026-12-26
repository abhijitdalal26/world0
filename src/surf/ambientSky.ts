import * as T from "three";
import type { AmbientPose } from "./ambientRoutes";

type Point = [number, number, number];
const UP = new T.Vector3(0, 1, 0);

// Bake the curved airfoil, cords and pilot into one opaque, vertex-colored mesh.
// No textures, breathing skeletons, cloned characters or transparent draw passes.
function gliderGeometry(evening: boolean) {
  const positions: number[] = [],
    colors: number[] = [];
  const tone = new T.Color(),
    cachedColors = new Map<number, Point>();
  function rgb(hex: number) {
    let c = cachedColors.get(hex);
    if (!c) {
      tone.setHex(hex);
      c = [tone.r, tone.g, tone.b];
      cachedColors.set(hex, c);
    }
    return c;
  }
  function tri(a: Point, b: Point, c: Point, color: number) {
    positions.push(...a, ...b, ...c);
    const tint = rgb(color);
    colors.push(...tint, ...tint, ...tint);
  }
  function quad(a: Point, b: Point, c: Point, d: Point, color: number) {
    tri(a, b, c, color);
    tri(a, c, d, color);
  }
  function solid(g: T.BufferGeometry, color: number) {
    const a = g.attributes.position,
      index = g.index;
    const c = rgb(color);
    for (let i = 0, n = index?.count ?? a.count; i < n; i++) {
      const j = index ? index.getX(i) : i;
      positions.push(a.getX(j), a.getY(j), a.getZ(j));
      colors.push(...c);
    }
    g.dispose();
  }
  function oval(p: Point, size: Point, color: number, tilt = 0) {
    const g = new T.SphereGeometry(1, 7, 4);
    g.scale(...size);
    g.rotateX(tilt);
    g.translate(...p);
    solid(g, color);
  }
  function rod(
    a: Point,
    b: Point,
    w0: number,
    w1: number,
    color: number,
    sides = 5,
  ) {
    const delta = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new T.CylinderGeometry(w1, w0, delta.length(), sides, 1, true);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(UP, delta.normalize()),
    );
    g.translate((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5);
    solid(g, color);
  }

  const body = evening ? 0x70335f : 0x117b85;
  const bright = evening ? 0xfc6c47 : 0xe3b731;
  const tip = evening ? 0x9d3937 : 0x237d84;
  const inset = evening ? 0xffaf61 : 0xffdf74;
  const ink = 0x273b46,
    ivory = 0xffefc5;
  // Each inflated cell dips at its seams. Four chord stations give the leading
  // edge a rounded lip and taper the sail behind the rider (local forward +Z).
  const strips = 20;
  const section = (i: number): Point[] => {
    const u = (2 * i) / strips - 1,
      k = Math.abs(u),
      x = 4.32 * u;
    const scallop = i % 2 ? 0.095 * (1 - k * 0.3) : 0;
    const y = 4.05 - 1.65 * k * k - 0.19 * k ** 6 + scallop;
    const chord = 1.82 * (1 - 0.53 * k * k);
    const front = 1.0 - 1.42 * k * k;
    return [
      [x, y - 0.05, front],
      [x, y + 0.21 * (1 - 0.5 * k), front - 0.22 * chord],
      [x, y + 0.11, front - 0.62 * chord],
      [x, y - 0.16, front - chord],
      [x, y - 0.19, front - 0.36 * chord],
    ];
  };
  let a = section(0);
  for (let i = 0; i < strips; i++) {
    const b = section(i + 1),
      dist = Math.abs((2 * (i + 0.5)) / strips - 1);
    const panel =
      dist > 0.87 ? ink : dist > 0.72 ? tip : dist > 0.54 ? ivory : bright;
    // Outside-facing winding follows the closed chord; stitch both end caps.
    for (let j = 0; j < a.length; j++) {
      const next = (j + 1) % a.length;
      const color =
        j === 0 && dist < 0.54
          ? inset
          : j === 2 && dist < 0.54
            ? body
            : j === 3 && dist > 0.84
              ? ink
              : panel;
      quad(a[j], b[j], b[next], a[next], color);
    }
    if (i === 0) for (let j = 1; j < 4; j++) tri(a[0], a[j], a[j + 1], ink);
    if (i === strips - 1)
      for (let j = 1; j < 4; j++) tri(b[0], b[j + 1], b[j], ink);
    a = b;
  }

  // Two brake handles above the hands, four fans of suspension lines per side.
  // A little thicker than scale: they still connect the pilot to the wing at 60m.
  for (const s of [-1, 1]) {
    const riser: Point = [s * 0.37, 0.75, 0.03];
    for (const cell of [2, 6]) {
      const k = s < 0 ? cell : strips - cell,
        edge = section(k);
      rod(riser, edge[1], 0.023, 0.018, 0x334858, 4);
      rod(riser, edge[3], 0.022, 0.017, 0x566777, 4);
    }
    rod([s * 0.18, 0.04, -0.08], riser, 0.039, 0.028, ink, 4);
  }

  const skin = evening ? 0x9c614a : 0xc78a65;
  // Head, helmet (and tucked ponytail on the coral pilot), shoulders, hands on
  // toggles, seated thighs, bent knees and boots retain a readable human pose.
  oval([0, -0.02, -0.12], [0.3, 0.28, 0.32], ink, 0.22);
  oval([0, 0.27, -0.09], [0.27, 0.37, 0.21], body, -0.23);
  oval([0, 0.25, -0.225], [0.23, 0.29, 0.16], ink, -0.21);
  oval([0, 0.69, 0.025], [0.165, 0.194, 0.163], skin);
  if (evening) {
    oval([0, 0.61, -0.146], [0.145, 0.143, 0.095], 0x382d32);
    oval([0.025, 0.49, -0.243], [0.084, 0.11, 0.1], 0x382d32, 0.35);
  }
  oval([0, 0.79, -0.006], [0.184, 0.133, 0.184], evening ? ivory : 0xd99837);
  oval([0, 0.753, 0.121], [0.127, 0.044, 0.072], ink);
  for (const s of [-1, 1]) {
    rod([s * 0.19, 0.38, -0.045], [s * 0.29, 0.28, 0.085], 0.088, 0.072, body);
    rod([s * 0.29, 0.28, 0.085], [s * 0.36, 0.56, 0.08], 0.068, 0.05, skin);
    oval([s * 0.36, 0.58, 0.08], [0.059, 0.085, 0.057], skin);
    rod([s * 0.36, 0.63, 0.08], [s * 0.37, 0.75, 0.03], 0.021, 0.019, ink);
    rod([s * 0.12, -0.04, -0.03], [s * 0.157, -0.16, 0.26], 0.12, 0.095, ink);
    rod(
      [s * 0.157, -0.16, 0.26],
      [s * 0.165, -0.54, 0.205],
      0.091,
      0.065,
      0x334857,
    );
    oval(
      [s * 0.165, -0.57, 0.26],
      [0.081, 0.06, 0.145],
      evening ? ivory : 0xb0cbc9,
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** At most two independent circling pilots. Routes, budgets and elapsed time
 * belong to ambientRoutes, never to the player’s physics or collision state. */
export function createAmbientSky(scene: T.Scene, capacity: number) {
  const n = Math.max(0, Math.min(2, Math.floor(capacity) || 0));
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
  });
  const variants = n ? [gliderGeometry(true), gliderGeometry(false)] : [];
  const gliders = Array.from({ length: n }, (_, i) => {
    const mesh = new T.Mesh(variants[i], material);
    mesh.name = "Thermal paraglider " + (i + 1);
    mesh.visible = false;
    mesh.rotation.order = "YXZ";
    scene.add(mesh);
    return mesh;
  });
  return {
    update(poses: readonly AmbientPose[], time: number) {
      for (let i = 0; i < n; i++) {
        const mesh = gliders[i],
          p = poses[i];
        mesh.visible = !!p && p.presence > 0.015;
        if (!mesh.visible || !p) continue;
        const seed = p.seed >>> 0;
        mesh.geometry = variants[n === 2 ? i : seed % 2];
        mesh.position.set(p.x, p.y, p.z);
        mesh.rotation.set(
          0.025 * Math.sin(time * 0.63 + (seed % 17)),
          p.heading,
          T.MathUtils.clamp(p.bank, -0.38, 0.38) +
            0.035 * Math.sin(time * 0.49 + (seed % 23)),
        );
        mesh.scale.setScalar(T.MathUtils.smoothstep(p.presence, 0, 0.94));
      }
    },
    dispose() {
      for (const mesh of gliders) mesh.removeFromParent();
      for (const g of variants) g.dispose();
      material.dispose();
    },
  };
}
