import * as T from "three";

// A swept crown with overlapping, ridged locks. Wind displacement is zero at the roots.
export function crest() {
  const compact = globalThis.matchMedia?.("(max-width:700px)").matches;
  const pos: number[] = [],
    col: number[] = [],
    ix: number[] = [],
    gust: number[] = [];
  const rings = compact ? 14 : 24,
    n = compact ? 10 : 18;
  function lock(points: number[][], width: number, height: number, id: number) {
    const spline = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
    );
    const start = pos.length / 3;
    const tone = new T.Color(
      id % 5 === 0 ? 0x4b291e : id % 3 === 0 ? 0x342426 : 0x251c24,
    );
    const across = new T.Vector3(1, 0, 0);
    for (let k = 0; k <= rings; k++) {
      const t = k / rings,
        center = spline.getPoint(t),
        dir = spline.getTangent(t);
      across.addScaledVector(dir, -dir.dot(across)).normalize();
      const normal = new T.Vector3().crossVectors(across, dir);
      const scale =
        0.008 + Math.pow(Math.sin(Math.PI * t), 0.61) * (1.27 - 0.65 * t);
      for (let j = 0; j < n; j++) {
        const a = (j * 2 * Math.PI) / n,
          ridge = Math.cos(a * 5 + 0.65 * t + id);
        const v = center
          .clone()
          .addScaledVector(across, width * scale * Math.cos(a))
          .addScaledVector(
            normal,
            height * scale * Math.sin(a) * (1 + 0.065 * ridge),
          );
        pos.push(v.x * 0.001, v.y * 0.001, v.z * 0.001);
        const lit =
          (0.66 +
            0.28 * ridge +
            0.38 * Math.sin(a) +
            0.38 * Math.sin(t * 3.14)) *
          (0.7 + 0.55 * Math.sin(Math.PI * t));
        col.push(tone.r * lit, tone.g * lit, tone.b * lit);
        gust.push(
          0.006 * t * t,
          0.009 * t * t * (1 + 0.35 * Math.sin(id)),
          0.003 * t * t,
        );
        const b = start + k * n + j,
          c = start + k * n + ((j + 1) % n);
        if (k) ix.push(b - n, b, c - n, c - n, b, c);
      }
    }
  }
  for (let i = -6; i <= 6; i++) {
    const x = i / 6,
      e = x * x,
      h = 1 - e,
      peak = 335 - 59 * e + 10 * Math.cos(i * 1.65);
    lock(
      [
        [88 * x, 215, 84 - 52 * e],
        [91 * x - 8 * h, 265 - 16 * e, 87 - 53 * e],
        [92 * x + 22 * h, peak - 22, 50 - 38 * e],
        [90 * x + 25 * h, peak, -18],
        [84 * x + 35 * h, peak - 28, -86 + 22 * e],
        [75 * x + 37 * h, 250 + 12 * Math.cos(i), -123 + 42 * e],
      ],
      18,
      14,
      i,
    );
  }
  for (let i = -4; i <= 4; i++) {
    const x = i / 4,
      e = x * x;
    lock(
      [
        [78 * x - 12, 224, 83 - 42 * e],
        [84 * x - 6, 279 - 31 * e, 94 - 55 * e],
        [78 * x + 15, 323 - 50 * e, 64 - 37 * e],
        [77 * x + 42 * (1 - e), 347 - 58 * e + 11 * Math.sin(i * 2), -3],
        [78 * x + 54 * (1 - e), 329 - 59 * e, -76],
        [75 * x + 56 * (1 - e), 311 - 51 * e + 14 * Math.sin(i), -121 + 15 * e],
      ],
      14,
      8,
      20 + i,
    );
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      lock(
        [
          [s * 80, 211, 49 - i * 6],
          [s * 93, 239 + i * 7, 22],
          [s * (100 - i * 2), 240 + i * 12, -46],
          [s * 78, 231 + i * 10, -105],
        ],
        8,
        7,
        i + 31,
      );
    }
  // Shorter highlights break up the long sweep at the part.
  for (let i = 0; i < 8; i++) {
    const x = i / 7;
    lock(
      [
        [-72 + 110 * x, 226, 45 + 38 * Math.sin(x * 2.6)],
        [-70 + 106 * x, 265, 75 + 24 * Math.sin(x * 2.9)],
        [-48 + 106 * x, 305 + 25 * Math.sin(x * 3), 78 - 19 * x],
        [2 + 90 * x, 332 + 19 * Math.sin(x * 4), 35 - 22 * x],
        [40 + 59 * x, 349 - 50 * x + 12 * Math.sin(i * 4), -13 - 16 * x],
      ],
      6.4,
      4.6,
      i + 40,
    );
  }
  const g = new T.BufferGeometry();
  g.setIndex(ix);
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [new T.Float32BufferAttribute(gust, 3)];
  return new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.51 }),
  );
}
