import * as T from "three";

// Millimetres in head space. Fit a continuous chin, jaw, cheek and temple profile.
export function portrait(head: T.Group, skin: T.MeshStandardMaterial) {
  const low = globalThis.matchMedia?.("(max-width:700px)").matches;
  const profile = [
    [63, 1, 1, 54],
    [66, 25, 29, 46],
    [71, 40, 46, 37],
    [80, 58, 64, 24],
    [90, 71, 76, 14],
    [105, 79, 82, 9],
    [122, 85, 85, 7],
    [143, 92, 87, 5],
    [157, 96, 89, 2],
    [179, 97, 88, 1],
    [201, 97, 92, 0],
    [224, 93, 92, 0],
    [253, 75, 66, -9],
    [271, 1, 1, -12],
  ];
  const curve = new T.CatmullRomCurve3(
    profile.map(([h, w, d]) => new T.Vector3(w, h, d)),
  );
  const offsets = new T.CatmullRomCurve3(
    profile.map(([h, , , o]) => new T.Vector3(o, h, 0)),
  );
  const bell = (x: number) => Math.exp(-x * x),
    smooth = T.MathUtils.smoothstep;
  const p = [],
    idx = [],
    col = [],
    smile = [],
    strain = [];
  const rows = low ? 64 : 110,
    n = low ? 80 : 144;
  const base = skin.color,
    rose = new T.Color(0xb55441),
    lip = new T.Color(0x944837),
    shadow = new T.Color(0x4d2220);
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      section = curve.getPoint(t),
      y = section.y;
    for (let j = 0; j < n; j++) {
      const u = (j / n) * 2 * Math.PI - Math.PI,
        a = u - 0.79 * Math.sin(u);
      const x = section.x * Math.sin(a),
        s = Math.abs(x),
        f = Math.max(0, Math.cos(a));
      const cheek = bell((s - 50) / 22) * bell((y - 145) / 15) * f;
      const jaw = bell((y - 95) / 17) * bell((s - 56) / 23) * f;
      const mouthY = 111.5 + 0.46 * bell((s - 8) / 5) + 2.2 * (s / 28) ** 2;
      const dy = y - mouthY,
        mask = (1 - smooth(s, 18, 30)) * f;
      const lower = bell((dy + 3.1) / 3) * mask,
        upper = bell((dy - 2.3) / 2.2) * mask;
      const crease = bell(dy / 1.25) * mask;
      const nose =
        bell(x / 10) * bell((y - 144) / 8) * 15 +
        bell(x / 8) * bell((y - 154) / 16) * 10 +
        bell((s - 11) / 5) * bell((y - 139) / 4.5) * 8;
      const nostril = bell((s - 8) / 3.3) * bell((y - 136.8) / 1.45) * f;
      const chin = bell(x / 22) * bell((y - 82) / 10) * f;
      const z =
        offsets.getPoint(t).x +
        section.z * Math.cos(a) +
        6.3 * cheek +
        2.5 * bell((s - 35) / 25) * bell((y - 187) / 9) * f -
        2.1 * bell((s - 36) / 22) * bell((y - 168) / 11) * f +
        3 * jaw +
        3 * chin +
        f *
          (nose +
            2.5 * bell(x / 31) * bell((y - 113) / 12) -
            1.6 * bell(x / 17) * bell((y - 101) / 3.6)) +
        1.05 * lower +
        0.82 * upper -
        0.56 * crease -
        1.4 * nostril;
      p.push(x * 0.001, y * 0.001, z * 0.001);
      const shade = base
        .clone()
        .lerp(
          rose,
          0.42 * cheek + 0.23 * bell((y - 141) / 10) * bell(x / 16) * f,
        )
        .lerp(lip, Math.min(1, 0.76 * upper + 0.51 * lower))
        .lerp(shadow, Math.min(1, crease * 0.97 + nostril * 0.63));
      const beard =
        (1 - smooth(y, 86 + (13 * s) / 80, 109 + (17 * s) / 80)) * f;
      const grain = Math.sin(83 * j + 177 * i) * Math.cos(i * 17 - j * 23);
      shade.multiplyScalar(
        1 -
          0.25 * bell((y - 162) / 11) * bell((s - 36) / 27) * f +
          0.105 * cheek -
          0.13 * bell((y - 86) / 13) * f -
          0.12 * bell((y - 133) / 3) * bell(x / 16) * f -
          0.2 * beard +
          0.026 * grain +
          0.04 * grain * beard -
          0.15 * bell((y - 99) / 4) * mask,
      );
      col.push(shade.r, shade.g, shade.b);
      const corner = bell((s - 28) / 17) * bell((y - 113) / 13) * f;
      smile.push(
        0.0028 * Math.sign(x) * corner,
        0.007 * corner * (1 + 0.19 * Math.sign(x)) + 0.002 * cheek,
        0.001 * corner,
      );
      strain.push(
        -0.001 * corner * Math.sign(x),
        -0.002 * corner - 0.0015 * chin,
        0.0016 * jaw + 0.0006 * lower,
      );
      const b = i * n + j,
        k = i * n + ((j + 1) % n);
      if (i) idx.push(b - n, k - n, b, k - n, k, b);
    }
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  geom.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  geom.setIndex(idx);
  geom.computeVertexNormals();
  geom.morphTargetsRelative = true;
  geom.morphAttributes.position = [smile, strain].map(
    (v) => new T.Float32BufferAttribute(v, 3),
  );
  const face = new T.Mesh(
    geom,
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.61 }),
  );
  face.name = "rig:expression";
  head.add(face);
  let joy = 0,
    effort = 0;
  return (dt: number, t: number, load: number, wet: number) => {
    const a = 1 - Math.exp(-6 * dt);
    joy +=
      (Math.max(0, 0.78 - 0.8 * load + 0.16 * Math.sin(t * 1.6)) - joy) * a;
    effort += (Math.min(1, load) - effort) * a;
    face.morphTargetInfluences![0] = joy;
    face.morphTargetInfluences![1] = effort;
    face.material.roughness = 0.69 - 0.12 * wet;
  };
}
