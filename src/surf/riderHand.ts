import * as T from "three";

// Positions in millimetres, in wrist space. -Y points along the fingers,
// +Z is the palm normal. The last two values are the cross-section radii.
type Section = [number, number, number, number, number];

function shape(side: number, curl: number) {
  // The leading hand cups the board from underneath on land. The
  // trailing hand hooks over the toe rail during an aerial.
  const cradle = side === -1;
  const positions: number[] = [],
    indices: number[] = [],
    tint: number[] = [];
  // Sweep an oval along each digit. Rotating the sections with the
  // phalanges preserves round knuckles even when the tips curl under.
  function sweep(sections: Section[], count: number) {
    const centers = sections.map(([x, y, z]) => new T.Vector3(side * x, y, z));
    const tangent = new T.Vector3(),
      radial = new T.Vector3(1, 0, 0),
      normal = new T.Vector3();
    for (let i = 0; i < sections.length; i++) {
      const center = centers[i],
        [, , , width, depth] = sections[i];
      tangent
        .subVectors(centers[i + 1] ?? center, centers[i - 1] ?? center)
        .normalize();
      normal.crossVectors(tangent, radial).normalize();
      radial.crossVectors(normal, tangent);
      const start = positions.length / 3;
      for (let k = 0; k < count; k++) {
        const a = (k * 2 * Math.PI) / count;
        const point = center
          .clone()
          .addScaledVector(radial, width * Math.cos(a))
          .addScaledVector(normal, depth * Math.sin(a));
        positions.push(point.x * 0.001, point.y * 0.001, point.z * 0.001);
        // Soft occlusion at the finger roots and a pale nail bed opposite
        // the palm. These colors travel with the morph targets.
        if (curl === 0) {
          const digit = count !== 16;
          const joint = i / (sections.length - 1);
          const shadow = digit
            ? T.MathUtils.smoothstep(joint, 0, 0.32) * 0.48 + 0.52
            : 1;
          const nail =
            digit && joint > 0.72 && joint < 0.96
              ? Math.max(0, -Math.sin(a)) ** 3
              : 0;
          tint.push(
            shadow + 0.24 * nail,
            shadow + 0.36 * nail,
            shadow + 0.38 * nail,
          );
        }
        if (i) {
          const b = start + k,
            n = start + ((k + 1) % count);
          indices.push(b - count, n - count, b, n - count, n, b);
        }
      }
    }
  }
  sweep(
    [
      [0, 24, 2, 4, 4],
      [0, 11, 0, 29, 23],
      [0, -6, 0, 33, 25],
      [2, -28, 1, 41, 26],
      [3, -51, 1, 48, 24],
      [1, -74, 0, 49, 19],
      [3, -87, -1, 45, 16],
      [5, -95, -2, 34, 12],
      [5, -99, -2, 17, 6],
      [5, -101, -2, 0, 0],
    ],
    16,
  );
  // Stagger the knuckle line, fan the fingers and progressively close
  // the outside fingers first. The middle finger has the longest reach.
  function finger(
    x: number,
    base: number,
    length: number,
    radius: number,
    fan: number,
    rest: number,
  ) {
    const path: Section[] = [[x, base + 12, 0, radius * 1.15, radius * 1.12]];
    let y = base,
      z = -1;
    const spread = fan * (1 - 0.94 * curl);
    function joint(at: number, angle: number, width: number) {
      const d = at * length;
      x += d * Math.sin(spread);
      y -= d * Math.cos(angle) * Math.cos(spread);
      z += d * Math.sin(angle) * Math.cos(spread);
      path.push([x, y, z, radius * width, radius * width * 0.95]);
    }
    const mcp = rest + (cradle ? 0.43 : 0.055) * curl,
      pip = 0.17 + rest * 1.7 + (cradle ? 1.4 : 0.62) * curl,
      dip = 0.32 + rest * 2 + (cradle ? 2.27 : 1.37) * curl;
    joint(0, mcp, 1.05);
    joint(0.32, mcp, 0.9);
    joint(0.1, mcp, 0.97);
    joint(0.07, pip, 0.94);
    joint(0.18, pip, 0.79);
    joint(0.06, pip, 0.82);
    joint(0.15, dip, 0.73);
    joint(0.075, dip, 0.62);
    joint(0.045, dip, 0);
    sweep(path, 10);
  }
  finger(34, -80, 85, 12, 0.24, -0.05);
  finger(11, -86, 94, 12, 0.064, 0.015);
  finger(-12, -84, 87, 11.6, -0.09, 0.08);
  finger(-33, -75, 72, 10.2, -0.31, 0.14);

  // Opposition brings the thumb pad across the palm, clear of the four
  // fingers so a board rail can sit between them.
  const thumb: Section[] = [
    [19, -14, 6, 10, 12],
    [30, -32, 11, 21, 18],
    [39, -49, 16, 18, 16],
    [51, -60, 21, 14, 14],
    [63, -74, 26, 13, 13],
    [70, -85, 31, 11, 11],
    [75, -97, 39, 10, 10],
    [77, -102, 43, 7, 7],
    [78, -105, 45, 0, 0],
  ];
  const pad = cradle
    ? [
        [39, -42, 14],
        [50, -50, 15],
        [61, -56, 15],
        [68, -64, 13],
        [72, -72, 12],
        [74, -77, 11],
        [75, -80, 10],
      ]
    : [
        [39, -40, 24],
        [44, -44, 36],
        [48, -47, 48],
        [45, -49, 60],
        [41, -52, 70],
        [38, -53, 75],
        [35, -54, 78],
      ];
  pad.forEach((target, i) => {
    const section = thumb[i + 2];
    for (let j = 0; j < 3; j++)
      section[j] = T.MathUtils.lerp(section[j], target[j], curl);
  });
  sweep(thumb, 12);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  if (curl === 0)
    g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

// Two in-between ranges keep the closing fingers from shortening as the
// last joints turn through a right angle. One indexed draw per hand.
export function riderHand(side: number, skin: T.Material) {
  const open = shape(side, 0),
    relaxed = shape(side, 0.5),
    closed = shape(side, 1);
  open.morphAttributes.position = [
    relaxed.attributes.position,
    closed.attributes.position,
  ];
  open.morphAttributes.normal = [
    relaxed.attributes.normal,
    closed.attributes.normal,
  ];
  const mesh = new T.Mesh(open, skin);
  mesh.name = "rig:digits";
  function flex(amount: number) {
    const weights = mesh.morphTargetInfluences!;
    weights[0] = 1 - Math.abs(2 * amount - 1);
    weights[1] = Math.max(0, 2 * amount - 1);
  }
  return { mesh, flex };
}
