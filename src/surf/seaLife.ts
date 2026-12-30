import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake directional light and merge the stationary parts of each silhouette.
function sculpt(compact = false) {
  const pieces: T.BufferGeometry[] = [];
  function part(
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    bank = 0,
    yaw = 0,
    box = false,
  ) {
    const g = box
      ? new T.BoxGeometry(2, 2, 2)
      : new T.SphereGeometry(1, compact ? 8 : 14, compact ? 5 : 9);
    g.scale(sx, sy, sz).rotateZ(bank).rotateY(yaw).translate(x, y, z);
    const n = g.getAttribute("normal"),
      tone = new T.Color(color),
      rgb = [];
    for (let i = 0; i < n.count; i++) {
      const l = 0.57 + 0.4 * n.getY(i) - 0.14 * n.getX(i);
      rgb.push(tone.r * l, tone.g * l, tone.b * l);
    }
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  function mesh() {
    const geo = mergeGeometries(pieces);
    for (const p of pieces) p.dispose();
    pieces.length = 0;
    return new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }));
  }
  return { part, mesh };
}
export function reefLife(root: T.Group, compact: boolean) {
  const { part, mesh } = sculpt(compact);
  // Ribbed wooden wreck, leaning mast and broken yard.
  for (let i = -4; i <= 4; i++) {
    const h = 0.34 + 0.018 * i * i;
    part(
      0x598787,
      0.2 * i,
      h / 2,
      0,
      0.066,
      h / 2,
      0.39 - 0.013 * i * i,
      0.05 * i,
      0,
      true,
    );
  }
  for (let i = 0; i < 3; i++)
    part(
      0x628985,
      0,
      0.08 + 0.1 * i,
      -0.39,
      0.88,
      0.042,
      0.04,
      0.035 * i,
      0,
      true,
    );
  part(0x7daf9b, -0.16, 0.75, 0, 0.034, 0.88, 0.038, 0.26, 0, true);
  part(0x699692, -0.32, 1.29, 0, 0.52, 0.03, 0.036, -0.16, 0, true);
  const wreck = mesh();
  // A half buried stone vault with a dark, recessed opening.
  // Recessed sea cave. Deeper rock layers fade into the blue.
  part(0x052b40, 0, 0.3, 1.14, 0.79, 0.85, 0.24);
  for (let i = 0; i <= 10; i++) {
    const a = (i * Math.PI) / 10;
    part(
      0x145564,
      0.73 * Math.cos(a),
      0.28 + 0.72 * Math.sin(a),
      0.76,
      0.26,
      0.23,
      0.46,
    );
    part(
      0x326e79,
      1.18 * Math.cos(a),
      0.28 + 1.09 * Math.sin(a),
      0.49,
      0.45,
      0.29 + 0.17 * Math.sin(4 * i),
      0.58,
      a,
    );
  }
  for (let i = 0; i <= 10; i++) {
    const a = (Math.PI * i) / 10;
    part(
      i % 2 ? 0x539aa4 : 0x7cacac,
      0.86 * Math.cos(a),
      0.34 + 0.86 * Math.sin(a),
      0,
      0.18,
      0.13,
      0.25,
      a,
      0,
      true,
    );
  }
  for (const s of [-1, 1]) {
    part(0x649697, s * 0.88, 0.17, 0, 0.2, 0.2, 0.3, 0, 0, true);
    part(0x488d87, s * 1.28, 0.21, 0.29, 0.53, 0.34, 0.55);
  }
  const arch = mesh();
  part(0x82bd91, 0, 0, 0, 0.29, 0.088, 0.205);
  part(0x458475, 0, 0.03, 0, 0.26, 0.115, 0.205);
  part(0x9cc79c, 0.299, 0.036, 0, 0.105, 0.075, 0.078);
  for (const s of [-1, 1]) {
    part(0x092e40, 0.34, 0.066, s * 0.062, 0.017, 0.017, 0.017);
    part(0x609a87, -0.21, 0, s * 0.17, 0.11, 0.024, 0.056, 0, -s * 0.64);
  }
  const turtle = mesh();
  const fins = [-1, 1].map((s) => {
    part(0x82bfac, -0.06, 0, s * 0.15, 0.085, 0.026, 0.216, 0, -s * 0.47);
    const fin = mesh();
    fin.position.set(0.148, 0, s * 0.138);
    turtle.add(fin);
    return fin;
  });
  for (let i = 0; i < (compact ? 2 : 4); i++) {
    const x = i * 0.24,
      y = Math.sin(i * 5) * 0.22;
    part(0x9ffaff, x, y, 0, 0.105, 0.087, 0.105);
    for (let k = -1; k <= 1; k++)
      part(
        0x65dfe9,
        x + k * 0.045,
        y - 0.112,
        0,
        0.007,
        0.145,
        0.009,
        k * 0.12,
      );
  }
  const jellies = mesh();
  jellies.material.transparent = true;
  jellies.material.depthWrite = false;
  jellies.material.blending = T.AdditiveBlending;
  root.add(arch, wreck, turtle, jellies);
  let index = -1;
  return {
    update(age: number, enter: boolean, reduced: boolean) {
      if (enter || index < 0) index++;
      const port = index % 2 === 0,
        t = reduced ? age * 0.23 : age;
      arch.visible = !port;
      wreck.visible = port;
      const site = port ? wreck : arch;
      site.position.set((port ? -1 : 1) * 1.72, -1.22, 5.45 - t * 0.52);
      site.rotation.set(0, port ? 0.54 : -0.5, port ? 0.13 : -0.09);
      turtle.visible = port;
      turtle.position.set(
        1.98 - 0.64 * t,
        -0.29 + 0.13 * Math.sin(t * 1.8),
        3.42 - 0.14 * t,
      );
      turtle.rotation.set(0.36, 2.8, 0.07);
      fins.forEach(
        (f, i) => (f.rotation.x = (i ? 1 : -1) * 0.55 * Math.sin(t * 3)),
      );
      jellies.visible = !port;
      jellies.position.set(-1.76, -0.65 + 0.19 * t, 2.97);
      jellies.material.opacity = 0.58 + 0.19 * Math.sin(t * 4);
    },
    dispose() {
      for (const m of [arch, wreck, turtle, ...fins, jellies]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}

export function passingWhale(
  group: T.Group,
  depth: (x: number, z: number) => number,
  height: (x: number, z: number) => number,
) {
  let previous = 0,
    next = 14,
    start = -10,
    x = 0,
    z = 0,
    angle = 0;
  let whale: T.Mesh | undefined;
  function build() {
    const { part, mesh } = sculpt();
    part(0x244662, 0, 0, 0, 1.22, 0.35, 0.38);
    part(0x81adba, 0.36, -0.11, 0, 0.89, 0.267, 0.33);
    part(0x213e56, -1.02, 0, 0, 0.75, 0.17, 0.18);
    part(0x34556a, -0.46, 0.29, 0, 0.085, 0.19, 0.05, 0.55);
    for (const s of [-1, 1]) {
      part(0x294761, -1.71, 0.05, s * 0.26, 0.16, 0.045, 0.39, 0, -s * 0.49);
      part(0x568198, 0.15, -0.16, s * 0.46, 0.14, 0.057, 0.52, 0, -s * 0.77);
    }
    for (const s of [-1, 1]) {
      part(0x071726, 0.73, 0.047, s * 0.28, 0.048, 0.047, 0.044);
      for (let k = 0; k < 5; k++)
        part(
          0xc7d9da,
          0.61,
          -0.28 + k * 0.025,
          s * (0.12 + k * 0.041),
          0.45,
          0.013,
          0.018,
          0.045,
        );
    }
    const m = mesh();
    m.scale.setScalar(1.57);
    group.add(m);
    return m;
  }
  const droplets = new T.BufferAttribute(new Float32Array(96 * 3), 3);
  const spray = new T.Points(
    new T.BufferGeometry().setAttribute("position", droplets),
    new T.PointsMaterial({
      color: 0xd7fbff,
      size: 0.108,
      transparent: true,
      depthWrite: false,
    }),
  );
  spray.visible = false;
  spray.frustumCulled = false;
  return function update(
    t: number,
    px: number,
    pz: number,
    yaw: number,
    enabled: boolean,
  ) {
    if (t < previous) {
      start = -10;
      next = t + 14;
    }
    previous = t;
    if (!enabled) {
      if (whale) whale.visible = false;
      spray.visible = false;
      start = -10;
      return;
    }
    if (t >= next) {
      next = t + 5;
      const side = Math.sin(t * 3) > 0 ? 1 : -1;
      x = px + 14 * Math.sin(yaw) + side * 5 * Math.cos(yaw);
      z = pz + 14 * Math.cos(yaw) - side * 5 * Math.sin(yaw);
      angle = yaw + (side === 1 ? Math.PI : 0);
      for (let i = -4; i <= 4; i++)
        if (depth(x + i * Math.cos(angle), z - i * Math.sin(angle)) < 0.87)
          return;
      start = t;
      next = t + 95 + 24 * Math.cos(t);
      if (!whale) {
        whale = build();
        group.add(spray);
      }
    }
    if (!whale) return;
    const u = (t - start) / 2.5;
    whale.visible = u >= 0 && u <= 1 && Math.hypot(px - x, pz - z) < 24;
    const phase = (u - 0.68) / 0.51;
    spray.visible = phase >= 0 && phase < 1 && Math.hypot(px - x, pz - z) < 24;
    if (spray.visible) {
      const cx = x + 1.2 * Math.cos(angle),
        cz = z - 1.2 * Math.sin(angle);
      spray.position.set(cx, height(cx, cz), cz);
      spray.material.opacity = 0.86 * (1 - phase * phase);
      for (let i = 0; i < droplets.count; i++) {
        const dir = i * 2.4,
          age = Math.max(0, phase - (i % 7) * 0.025);
        const radius = 0.38 + age * (1.3 + 0.85 * Math.sin(i * 17));
        droplets.setXYZ(
          i,
          Math.cos(dir) * radius,
          age * (1 - age) * (3 + 2.4 * Math.cos(i * 11)),
          Math.sin(dir) * radius,
        );
      }
      droplets.needsUpdate = true;
    }
    if (!whale.visible) return;
    const along = (u - 0.5) * 4,
      a = Math.PI * u;
    const wx = x + along * Math.cos(angle),
      wz = z - along * Math.sin(angle);
    whale.position.set(wx, height(wx, wz) - 2.55 + 4.25 * 4 * u * (1 - u), wz);
    whale.rotation.set(0.84 * Math.sin(a), angle, 1.13 * Math.cos(a), "YXZ");
  };
}
