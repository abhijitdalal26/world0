import * as T from "three";

const { sin, cos, sqrt, PI } = Math;
const tau = PI * 2;
const V = T.Vector3;
type Vertex = [T.Vector3, number | T.Color];

// Bake each finish as a single indexed mesh. The eyes and molten seams
// share an unlit finish so their colors hold up in the shadow of the brow.
function surface() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const color = new T.Color();
  function patch(
    cols: number,
    rows: number,
    sample: (u: number, v: number) => Vertex,
    flip = false,
  ) {
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [p, tint] = sample(i / cols, j / rows);
        const k = positions.length / 3;
        // Keep the silhouette inside the arm sockets, including spike tips.
        const scale = Math.min(1, 3.15 / Math.hypot(p.x, p.z));
        positions.push(p.x * scale, p.y, p.z * scale);
        color.set(tint);
        colors.push(color.r, color.g, color.b);
        if (i && j) {
          const a = k - cols - 2,
            b = a + 1,
            c = k - 1;
          if (flip) indices.push(a, c, b, b, c, k);
          else indices.push(a, b, c, b, k, c);
        }
      }
  }
  function geometry() {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  return { patch, geometry };
}

function radius(y: number) {
  if (y >= 4.1) return 3.03 * sqrt(Math.max(0, 1 - ((y - 4.1) / 2.5) ** 2));
  return 2.04 + (0.99 * (1 - cos((PI * (y - 1.5)) / 2.6))) / 2;
}
function mantle(a: number, y: number) {
  const r = radius(y) - 0.12 * Math.max(0, 1 - y);
  const fold = 0.024 * cos(16 * a + y * 0.46) + 0.012 * sin(27 * a - y);
  const w = r * (1 + fold * Math.max(0, 1 - y / 4));
  const x = w * sin(a);
  const chin =
    0.24 * Math.exp(-1.4 * x * x - 5 * (y - 0.78) ** 2) * Math.max(0, cos(a));
  return new V(
    x,
    y,
    w * 0.9 * cos(a) + chin - 0.15 * Math.max(0, y - 2) + 0.13,
  );
}

// Facial details wrap around the front, with a little extra volume at the chin.
function face(x: number, y: number, depth: number) {
  const z =
    0.9 * sqrt(Math.max(0.01, radius(y) ** 2 - x * x)) -
    0.15 * Math.max(0, y - 2) +
    0.13;
  return new V(x, y, z + depth);
}

export function krakenHead(compact = false, articulated = false) {
  const group = new T.Group(),
    skull = new T.Group();
  group.add(skull);
  const skin = surface(),
    fire = surface(),
    rock = surface();
  let seed = 9427;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Deep abyssal volcanic crimson instead of bright cartoon red.
  const red = new T.Color(0x560e16),
    bright = new T.Color(0xa61d1a);
  skin.patch(compact ? 72 : 96, compact ? 40 : 54, (u, v) => {
    const a = tau * u,
      y = 6.6 - 7.5 * (1 - v) ** 1.45;
    const p = mantle(a, y);
    const mottle =
      sin(9 * p.x + sin(18 * y)) * cos(9 * y + 3 * p.z) +
      sin(17 * p.z + 8 * y) * 0.48;
    const heat =
      0.28 + 0.34 * mottle + 0.16 * cos(a * 11 + y) + 0.3 * random();
    const shade = 0.45 + 0.48 * T.MathUtils.smoothstep(y, 0.5, 4);
    const c = red.clone().lerp(bright, heat).multiplyScalar(shade);
    return [p, c];
  });

  // Angular basalt teeth emerge from a rough collar of cooled lava.
  function spike(a: number, y: number, size: number, lean: number) {
    const p = mantle(a, y);
    const up = new V(0, 1, 0),
      tangent = new V(cos(a), 0, -sin(a));
    const normal = new V(
      sin(a),
      Math.max(0.08, (y - 3.6) * 0.52),
      cos(a),
    ).normalize();
    const across = new V().crossVectors(normal, tangent);
    const tip = p
      .clone()
      .addScaledVector(normal, size * 0.96)
      .addScaledVector(up, size * 0.53)
      .addScaledVector(tangent, lean * size);
    const ring = (h: number, r: number) =>
      Array.from({ length: 7 }, (_, i) => {
        const t = (i * tau) / 7,
          width = size * r * (0.87 + 0.23 * random());
        return p
          .clone()
          .lerp(tip, h)
          .addScaledVector(tangent, cos(t) * width)
          .addScaledVector(across, sin(t) * width);
      });
    const base = ring(-0.27, 0.69),
      mid = ring(0.38, 0.42);
    for (let i = 0; i < 7; i++) {
      const n = (i + 1) % 7;
      const c = new T.Color(
        [0x201822, 0x342734, 0x493440, 0x181723, 0x2d2232][
          Math.floor(random() * 5)
        ],
      );
      rock.patch(1, 2, (u, v) => {
        const k = u ? n : i;
        if (v === 0) return [base[k], 0x380f19];
        return [
          v === 1 ? tip : mid[k],
          v === 1 ? c.clone().multiplyScalar(1.7) : c,
        ];
      });
    }
  }
  for (const side of [-1, 1]) {
    for (const [a, y, s] of [
      [0.3, 5.12, 0.52],
      [0.62, 5.88, 0.71],
      [1, 5.17, 0.43],
      [1.36, 4.63, 0.56],
      [1.21, 5.65, 0.65],
      [0.92, 4.33, 0.25],
      [1.58, 3.75, 0.39],
      [0.22, 6.37, 0.38],
      [1.82, 5.92, 0.54],
      [2.2, 5.15, 0.65],
      [2.57, 4.34, 0.42],
      [2.83, 5.87, 0.58],
    ])
      spike(side * a, y, s, 0.24 * side);
    for (let i = 0; i < (compact ? 22 : 39); i++) {
      const y = 3.75 + 2.45 * random(),
        a = (y < 4.8 ? 0.82 : 0.2) + random() * 2.23;
      spike(side * a, y, 0.08 + random() ** 2 * 0.19, 0.24 * side);
    }
  }

  // Branching incandescent seams. Interpolate in mantle coordinates to
  // preserve contact with the shell across the high curvature at its crown.
  function fissure(path: number[][], width: number) {
    for (let i = 1; i < path.length; i++) {
      const [a, y] = path[i - 1],
        [b, z] = path[i];
      const dx = (b - a) * radius(y),
        dy = z - y;
      const scale = width / Math.hypot(dx, dy);
      fire.patch(5, 6, (u, v) => {
        const level = y + dy * u;
        const w =
          (v - 0.5 + 0.19 * sin(14 * u + i) * sin(PI * u)) *
          scale *
          (1 - (0.62 * (i - 1 + u)) / (path.length - 1));
        const angle = a + (b - a) * u - (dy * w) / Math.max(0.6, radius(level));
        const p = mantle(angle, level + dx * w);
        p.x += 0.033 * sin(angle);
        p.z += 0.033 * cos(angle);
        p.y += 0.023 * Math.max(0, level - 4);
        return [
          p,
          [
            0xd32a13, 0xff4c08, 0xffaf11, 0xfff782, 0xffaf11, 0xff4c08,
            0xd32a13,
          ][Math.round(v * 6)],
        ];
      });
    }
  }
  fissure(
    [
      [0.08, 5.33],
      [0.15, 5.56],
      [-0.06, 5.94],
      [-0.03, 6.12],
      [-0.4, 6.32],
      [-0.31, 6.52],
    ],
    0.225,
  );
  fissure(
    [
      [0.08, 5.33],
      [0.04, 5.05],
      [0.13, 4.88],
      [0.04, 4.61],
      [-0.03, 4.5],
      [0.02, 4.25],
      [0, 3.68],
    ],
    0.18,
  );
  fissure(
    [
      [-0.06, 5.94],
      [-0.36, 5.77],
      [-0.52, 5.83],
      [-0.81, 5.35],
      [-1.24, 5.22],
      [-1.47, 4.96],
    ],
    0.12,
  );
  fissure(
    [
      [0.13, 4.88],
      [0.37, 4.7],
      [0.56, 4.94],
      [0.84, 4.8],
      [0.99, 4.96],
      [1.34, 4.88],
    ],
    0.13,
  );
  fissure(
    [
      [0.56, 4.94],
      [0.76, 5.22],
      [0.73, 5.51],
      [0.85, 5.74],
    ],
    0.085,
  );
  fissure(
    [
      [-0.03, 4.5],
      [-0.32, 4.66],
      [-0.5, 4.52],
      [-0.86, 4.8],
      [-1.15, 4.45],
      [-1.46, 4.4],
    ],
    0.12,
  );

  // Sweep a tapered, ridged fold between two corners of the expression.
  function fold(
    side: number,
    path: (u: number) => [number, number, number],
    width: number,
    depth: number,
    tint: number,
  ) {
    const color = new T.Color(tint);
    skin.patch(
      compact ? 16 : 22,
      compact ? 8 : 10,
      (u, v) => {
        const [x, y, z] = path(u),
          [nx, ny] = path(u + 0.001);
        const angle = Math.atan2(ny - y, nx - x);
        const t = v * tau,
          r = Math.pow(Math.max(0, sin(PI * u)), 0.56);
        const w = cos(t) * width * r;
        const p = face(
          side * (x - sin(angle) * w),
          y + cos(angle) * w,
          z + sin(t) * (sin(t) < 0 ? depth + Math.max(z, 0) : depth) * r,
        );
        return [
          p,
          color
            .clone()
            .multiplyScalar(0.66 + 0.34 * cos(t) + 0.19 * cos(t * 4)),
        ];
      },
      side > 0,
    );
  }

  for (const side of [-1, 1]) {
    // Wider-set, narrower, deeper-set predator eyes tucked beneath dark brow plates.
    const top = (u: number) => 2.94 + 0.72 * u + 0.08 * sin(PI * u);
    const bottom = (u: number) =>
      2.94 + 0.72 * u - 0.52 * Math.pow(Math.max(0, sin(PI * u)), 0.72);
    const x = (u: number) => 0.38 + 1.38 * u;
    // Deep recessed smoldering amber socket instead of large flat yellow stickers.
    fire.patch(
      compact ? 24 : 36,
      16,
      (u, v) => {
        const y = T.MathUtils.lerp(bottom(u), top(u), v);
        const edge = Math.min(v, 1 - v, u, 1 - u);
        const light =
          edge < 0.12
            ? 0x16030a
            : edge < 0.22
              ? 0x7c1404
              : edge < 0.32
                ? 0xd84605
                : 0xffa818;
        return [
          face(side * x(u), y, 0.11 + 0.1 * sin(u * PI) * sin(v * PI)),
          light,
        ];
      },
      side < 0,
    );
    function disc(
      cx: number,
      cy: number,
      z: number,
      w: number,
      h: number,
      tint: number,
    ) {
      fire.patch(
        24,
        1,
        (u, v) => [
          face(
            side * (cx + w * v * cos(tau * u)),
            cy + h * v * sin(tau * u),
            z,
          ),
          tint,
        ],
        side > 0,
      );
    }
    disc(0.95, 3.08, 0.24, 0.17, 0.19, 0xff6208);
    // Razor-thin vertical abyssal slit pupil.
    disc(0.95, 3.08, 0.26, 0.036, 0.16, 0x0e0106);
    disc(0.92, 3.15, 0.275, 0.018, 0.024, 0xffeeb0);
    fold(side, (u) => [x(u), bottom(u) - 0.06, 0.2], 0.13, 0.16, 0x260812);
    fold(
      side,
      (u) => [x(u) + 0.02, bottom(u) - 0.24, 0.1],
      0.11,
      0.13,
      0x6e141a,
    );
    fold(side, (u) => [x(u), top(u) + 0.055, 0.42], 0.14, 0.18, 0x1a0810);
    fold(
      side,
      (u) => [
        0.12 + 2.24 * u,
        2.92 + 1.38 * u + 0.34 * sin(PI * u),
        0.38 - 0.26 * u,
      ],
      0.38,
      0.37,
      0x2c0e18,
    );
    fold(
      side,
      (u) => [
        0.24 + 2.08 * u,
        3.16 + 1.24 * u + 0.3 * sin(PI * u),
        0.6 - 0.44 * u,
      ],
      0.27,
      0.25,
      0x18101c,
    );
    fold(
      side,
      (u) => [
        0.15 + 1.72 * u,
        3.16 + 1.28 * u + 0.18 * sin(PI * u),
        0.68 - 0.26 * u,
      ],
      0.09,
      0.1,
      0x7c1718,
    );
    fold(
      side,
      (u) => [1.2 + 0.88 * u, 2.4 + 1.12 * u + 0.18 * sin(PI * u), 0.06],
      0.165,
      0.14,
      0x6e141b,
    );
  }

  // The lower folds carry the mouth into the roots of the arms.
  for (const side of [-1, 1]) {
    fold(
      side,
      (u) => [1.01 + 0.82 * u, 1.21 + 0.95 * u + 0.48 * sin(PI * u), -0.04],
      0.26,
      0.19,
      0xb3292a,
    );
  }

  // A deep abyssal maw lined with slender, razor-sharp beak-like fangs.
  const lip = (x: number) => 2.1 - 0.56 * x * x - 0.48 * x ** 6;
  const jaw = (x: number) => 1.32 - 0.22 * x * x;
  skin.patch(compact ? 28 : 40, 6, (u, v) => {
    const x = (u * 2 - 1) * 0.92;
    const throat = Math.exp(-x * x * 3.5) * Math.sin(v * PI);
    return [
      face(x, T.MathUtils.lerp(jaw(x), lip(x), v), 0.04),
      new T.Color(0x110308).lerp(new T.Color(0x4d0d08), throat * 0.65),
    ];
  });
  for (const upper of [true, false]) {
    const count = upper ? 7 : 6;
    for (let i = 0; i < count; i++) {
      const span = 1.48 / count;
      const tusk = 1 + 0.68 * Math.pow(Math.abs((i + 0.5) / count - 0.5) * 2, 1.4);
      skin.patch(compact ? 6 : 8, compact ? 4 : 6, (u, v) => {
        const x = -0.74 + span * (i + u),
          edge = Math.pow(Math.abs(2 * u - 1), 1.8);
        const midLine = 1.72 - 0.38 * x * x;
        const point = (upper ? -1 : 1) * (0.14 * tusk * (1 - edge));
        const end = midLine + point + (upper ? 1 : -1) * (0.04 + 0.09 * edge);
        const y = upper
          ? T.MathUtils.lerp(end, lip(x), v)
          : T.MathUtils.lerp(jaw(x), end, v);
        const rootDark = upper ? v : 1 - v;
        const shade = 0.88 - 0.42 * edge - 0.58 * rootDark;
        return [
          face(x, y, 0.2 + 0.075 * sin(PI * u) * (1 - 0.45 * rootDark)),
          new T.Color(0xdcc7ab)
            .lerp(new T.Color(0x4c1d18), rootDark * 0.72)
            .multiplyScalar(shade),
        ];
      });
    }
  }
  fold(
    1,
    (u) => [1.84 * u - 0.92, lip(1.84 * u - 0.92) + 0.03, 0.22],
    0.13,
    0.17,
    0x4e1017,
  );
  fold(
    1,
    (u) => [1.84 * u - 0.92, jaw(1.84 * u - 0.92) - 0.045, 0.18],
    0.15,
    0.17,
    0x3a0c14,
  );

  const flesh = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.37,
    metalness: 0.025,
    emissive: 0xff3920,
  });
  // Bind the mottling to the resting mantle so it follows the animated jaw.
  flesh.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 mantle;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n mantle=position;');
    shader.fragmentShader = 'varying vec3 mantle;\n'+shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 skinUV=mantle*vec3(14.,9.,16.);
      vec3 fold=sin(skinUV+1.5*sin(skinUV.zxy*.68));
      float skinTone=dot(fold,vec3(.32,.39,.29));
      float spots=smoothstep(.43,.82,skinTone);
      float pores=dot(sin(skinUV*4.8+fold),vec3(.33));
      float poreVisibility=1.-smoothstep(.25,.98,length(fwidth(skinUV)));
      diffuseColor.rgb*=1.+.27*skinTone+.12*pores*poreVisibility;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.009,.031),.56*spots);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.08*skinTone+.09*pores*poreVisibility,.23,.53);
    `);
  };
  const basalt = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.42,
    metalness: 0.16,
  });
  const glow = new T.MeshBasicMaterial({
    vertexColors: true,
    toneMapped: false,
  });
  const body = skin.geometry();
  // Only the breach encounter needs an opening jaw. Give the lower lip
  // and its teeth more travel than the hinge and the sides of the skull.
  if (articulated) {
    const p = body.getAttribute("position");
    const open = p.clone();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const weight = T.MathUtils.smoothstep(z, 1.44, 2.05)
        * (1 - T.MathUtils.smoothstep(Math.abs(x), 0.43, 1.28))
        * T.MathUtils.smoothstep(y, 0.1, 1)
        * (1 - T.MathUtils.smoothstep(y, 1.62, 1.82));
      open.setXYZ(i, x, y - 0.62 * weight, z + 0.39 * weight);
    }
    body.morphAttributes.position = [open];
  }
  const faceMesh = new T.Mesh(body, flesh);
  skull.add(
    faceMesh,
    new T.Mesh(rock.geometry(), basalt),
    new T.Mesh(fire.geometry(), glow),
  );
  // Basalt splits along the shoulders in two stages. Sweep the horns
  // outward, keeping the center of the crown open for the rider's vault.
  const fins = surface();
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = side * (0.96 + i * 0.42);
      const base = mantle(a, 5.24 + 0.48 * sin(i * 1.3));
      const length = 1.3 + 0.84 * sin(i * 1.35 + 0.44);
      fins.patch(8, 5, (u, v) => {
        const p = base.clone();
        const angle = u * tau;
        const width = (1 - v) * (0.45 + 0.11 * cos(4 * angle));
        const reach = (0.72 - 0.35 * v) * length * v + width * cos(angle);
        const rake = width * sin(angle) + side * v * v * 0.51;
        p.x += sin(a) * reach + cos(a) * rake;
        p.y += length * (v - 0.18);
        p.z += cos(a) * reach - sin(a) * rake;
        const hot = u === 0.25 || u === 0.75;
        return [
          p,
          v === 1 ? 0xffefab : hot ? 0xff6014 : v > 0.6 ? 0xb42617 : 0x371528,
        ];
      });
    }
  }
  const horns = new T.Mesh(
    fins.geometry(),
    new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  skull.add(horns);
  // Glowing cracked crown core that pulses brighter across phases and flares
  // white-gold when the Kraken's crown becomes exposed.
  const coreMat = new T.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: T.AdditiveBlending,
    fog: false,
  });
  const core = new T.Mesh(new T.OctahedronGeometry(0.46, 1), coreMat);
  core.position.set(0, 5.15, 2.35);
  core.scale.set(0.95, 1.35, 0.55);
  skull.add(core);
  let previousTime = 0,
    eruption = 0;
  function update(
    time: number,
    health: number,
    hit: number,
    warning: boolean,
    death = -1,
    vulnerable = false,
  ) {
    const dt = Math.min(0.1, Math.max(0, time - previousTime));
    previousTime = time;
    if (health > 0.7) eruption = 0;
    else
      eruption = T.MathUtils.lerp(
        eruption,
        health <= 0.4 ? 1 : 0.54,
        1 - Math.exp(-dt * 4.3),
      );
    const rage = 1 - health;
    const dim = T.MathUtils.smoothstep(death, 0.48, 1.95);
    const pulse = warning && death < 0 ? 0.5 + 0.5 * sin(15 * time) : 0;
    glow.color.setRGB(1 + 0.4 * pulse, 1 + 0.38 * pulse, 0.94 + 0.52 * pulse);
    // The last flare gutters out under the waterline. A short recoil is
    // followed by a heavier forward slump as the mantle loses tension.
    glow.color.multiplyScalar(
      (1 - dim * 0.96) * (1 + hit * 0.33 + 0.47 * eruption),
    );
    const exposed = vulnerable && death < 0 ? 0.75 + 0.25 * sin(time * 4.4) : 0;
    const coreBeat = 0.78 + 0.22 * sin(time * (4.2 + 5 * eruption + 4 * exposed));
    core.visible = death < 1.2;
    core.scale.set(
      (0.85 + 0.35 * eruption + 0.3 * exposed) * coreBeat,
      (1.25 + 0.4 * eruption + 0.35 * exposed) * coreBeat,
      0.52 + 0.25 * eruption,
    );
    coreMat.opacity = (0.35 + 0.42 * eruption + 0.25 * exposed + 0.25 * hit) * (1 - dim);
    coreMat.color.setRGB(
      1,
      0.32 + 0.38 * eruption + 0.35 * exposed + 0.3 * hit,
      0.06 + 0.2 * exposed + 0.45 * hit,
    );
    const reach = eruption * (1 - dim) * (1 - exposed * 0.77);
    horns.visible = reach > 0.03;
    horns.scale.set(0.78 + reach * 0.22, reach, 0.78 + reach * 0.22);
    horns.position.y = 4.96 * (1 - reach);
    horns.material.color.setRGB(1, 0.58 + 0.44 * eruption, 0.91);
    basalt.emissive
      .setRGB(0.34 * eruption + exposed, 0.04 * eruption + exposed * 0.47, 0.01)
      .multiplyScalar(1 - dim);
    flesh.emissiveIntensity =
      (0.032 + 0.055 * rage + 0.18 * pulse + 0.85 * hit) * (1 - dim);
    basalt.color.setScalar(1 - 0.5 * dim);
    flesh.color.setRGB(
      1 - dim * 0.62 - eruption * 0.28,
      1 - dim * 0.37 - eruption * 0.53,
      1 - dim * 0.22,
    );
    skull.scale.y =
      1 + 0.015 * sin(2.3 * time) + 0.025 * pulse - 0.035 * hit - 0.11 * dim;
    skull.rotation.x =
      0.018 * sin(1.7 * time) - 0.076 * hit + 0.12 * dim + 0.04 * pulse;
    skull.rotation.z = 0.012 * sin(1.15 * time) + 0.04 * hit * sin(37 * time);
  }
  update(0, 1, 0, false);
  function gape(amount: number) {
    if (faceMesh.morphTargetInfluences) faceMesh.morphTargetInfluences[0] = amount;
  }
  return { group, update, gape };
}
