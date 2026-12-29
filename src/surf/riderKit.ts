import * as T from "three";

// A single printed panel wraps the torso. Build it at load time so small
// logos, bonded seams and knit grain filter together at chase distance.
export function raceJersey() {
  const size = 512;
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const h = j / size;
      const u = i / size - 0.5;
      const back = Math.abs(u) < 0.25;
      const angle = back ? u : u - Math.sign(u) * 0.5;
      const x = Math.abs(angle);
      const yoke = 0.745 + 0.115 * Math.min(1, x * 6.4) ** 1.7;
      const gusset = 0.172 - 0.065 * Math.sin(h * Math.PI);
      let color = 0xee4822;
      if (h > yoke) color = 0x132943;
      if (h > yoke + 0.028 && h < yoke + 0.039) color = 0x427584;
      if (h > yoke - 0.02 && h < yoke) color = 0xffbb36;
      if (x > gusset && h < yoke) {
        color = x > gusset + 0.044 ? 0x10233a : 0x203e54;
        if (x < gusset + 0.006) color = 0xf98724;
      }
      if (h < 0.325) color = 0x152c40;
      if (h > 0.292 && h < 0.305) color = 0x59929d;
      if (back) {
        const px = angle * 2.1,
          py = h - 0.582;
        const r = Math.hypot(px, py);
        if (r > 0.078 && r < 0.113 && Math.abs(px + 0.45 * py) > 0.009)
          color = 0xfff6dc;
        if (Math.abs(px - 0.4 * py) < 0.027 * (1 - Math.abs(py) / 0.14))
          color = py > 0 ? 0xfff6dc : 0x112338;
        if (h > 0.802 && h < 0.903 && Math.abs(angle) < 0.006) color = 0x111925;
        if (h > 0.793 && h < 0.832 && Math.abs(angle) < 0.009) color = 0xffac22;
        if (h > 0.417 && h < 0.428 && x < 0.032) color = 0xfcd783;
      } else {
        if (
          h < 0.68 &&
          h > 0.603 &&
          Math.abs(angle + 0.062 + (h - 0.633) * 0.083) < 0.015
        )
          color = 0xffefd7;
        if (h > 0.73 && x < 0.004) color = 0x142337;
      }
      const shade =
        0.96 +
        0.05 * Math.sin(i * 2.56 + j * 3) +
        0.035 * Math.cos(i * 2 - j * 2.9) -
        0.15 * Math.exp(-((h - 0.35) ** 2) * 510) -
        0.09 * Math.exp(-((h - 0.716) ** 2) * 420);
      const index = (j * size + i) * 4;
      for (let c = 0; c < 3; c++)
        pixels[index + c] = Math.min(
          255,
          ((color >> (16 - c * 8)) & 255) * shade,
        );
      pixels[index + 3] = 255;
    }
  const map = new T.DataTexture(pixels, size, size);
  map.colorSpace = T.SRGBColorSpace;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return new T.MeshStandardMaterial({ map, roughness: 0.54 });
}

// A single curved shield follows the cheekbones, with a bright reflected
// horizon along the top and smoke tint at the bottom.
export function raceShield() {
  const vertices = [],
    colors = [],
    indices = [];
  const shades = [0x061322, 0x0f3b58, 0x167892, 0x8ef7ff, 0x18749a, 0x0e1f34];
  const rows = [0, 0.12, 0.45, 0.65, 0.75, 1];
  const width = 33;
  for (let j = 0; j < rows.length; j++)
    for (let i = 0; i < width; i++) {
      const u = (i / (width - 1)) * 2 - 1;
      const a = u * 1.33;
      const rim = 0.153 + 0.014 * Math.exp(-u * u * 37) + 0.028 * u ** 4;
      vertices.push(
        0.106 * Math.sin(a),
        T.MathUtils.lerp(rim, 0.196 - 0.005 * u * u, rows[j]),
        0.109 * Math.cos(a) + 0.002,
      );
      const color = new T.Color(
        i === 0 || i === width - 1 || j === 0 || j === rows.length - 1
          ? 0x07111e
          : shades[j],
      );
      color.multiplyScalar(0.82 + 0.22 * Math.cos(a * 6 + 0.9));
      colors.push(color.r, color.g, color.b);
      if (j && i) {
        const p = j * width + i;
        indices.push(p - width - 1, p - width, p, p - width - 1, p, p - 1);
      }
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.11,
      metalness: 0.36,
    }),
  );
}

// Tapered wet sections share one indexed surface and a bronze crown light.
export function sweptHair() {
  const v = [],
    idx = [],
    rgb = [];
  const up = new T.Vector3(0, 1, 0);
  const count = 9;
  for (let i = -6; i <= 6; i++) {
    const u = i / 6,
      edge = u * u;
    const sweep = new T.CatmullRomCurve3([
      new T.Vector3(u * 0.091, 0.231 - 0.005 * edge, 0.092 - 0.058 * edge),
      new T.Vector3(
        u * 0.09 + 0.005,
        0.29 - 0.041 * edge,
        0.069 - 0.038 * edge,
      ),
      new T.Vector3(u * 0.084 + 0.015, 0.317 - 0.052 * edge, -0.022),
      new T.Vector3(
        u * 0.075 + 0.015,
        0.284 - 0.037 * edge,
        -0.103 + 0.027 * edge,
      ),
      new T.Vector3(
        u * 0.057 + 0.007,
        0.231 - 0.011 * edge,
        -0.111 + 0.018 * edge,
      ),
    ]);
    const tone = new T.Color(
      i % 4 === 0 ? 0x6b4331 : i % 3 === 0 ? 0x4b2f2a : 0x2e1e24,
    );
    for (let k = 0; k <= 14; k++) {
      const t = k / 14;
      const center = sweep.getPoint(t),
        tangent = sweep.getTangent(t);
      const across = new T.Vector3(1, 0, 0);
      const normal = across.clone().cross(tangent).normalize();
      across.crossVectors(tangent, normal);
      const radius =
        (0.012 + 0.003 * Math.sin(i * 17)) *
        (0.08 + 0.92 * Math.sin(Math.PI * t) ** 0.48);
      const base = v.length / 3;
      for (let j = 0; j < count; j++) {
        const a = (j * Math.PI * 2) / count;
        const p = center
          .clone()
          .addScaledVector(across, Math.cos(a) * radius * 1.26)
          .addScaledVector(normal, Math.sin(a) * radius * 0.88);
        v.push(p.x, p.y, p.z);
        const light =
          0.52 +
          Math.max(0, normal.dot(up) * Math.sin(a)) * 0.82 +
          0.34 * Math.sin(Math.PI * t);
        rgb.push(tone.r * light, tone.g * light, tone.b * light);
        if (k) {
          const b = base + j,
            n = base + ((j + 1) % count);
          idx.push(b - count, b, n - count, n - count, b, n);
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.34,
      metalness: 0.08,
    }),
  );
}
