import type { Model } from "./terrain";
export function logisticsDepot(m: Model, solar: boolean, mini = false) {
  const b = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) => {
    if (mini)
      m.box(
        -1.63 + z * 0.39,
        y * 0.54,
        -0.84 - x * 0.55,
        d * 0.39,
        h * 0.54,
        w * 0.55,
        color,
      );
    else m.box(x, y, z, w, h, d, color);
  };
  const snow = "#f6fbff",
    ink = "#243951",
    silver = "#c4d3dc",
    blue = "#1c4273",
    teal = "#008a80",
    gold = "#ffbc39";
  b(0, 0.04, 0, 3.36, 0.08, 2.21, "#93a4b0");
  b(0, 0.6, -0.31, 3.18, 1.05, 1.49, silver);
  b(0, 1.04, -0.31, 3.21, 0.102, 1.51, teal);
  b(0, 1.15, -0.31, 3.26, 0.076, 1.56, snow);
  for (let j = -2; j <= 2; j++) {
    const x = 0.61 * j;
    b(x, 0.436, 0.45, 0.456, 0.69, 0.066, ink);
    b(x, 0.425, 0.49, 0.36, 0.58, 0.02, "#708b9a");
    b(x, 0.854, 0.463, 0.24, 0.075, 0.054, snow);
    for (const s of [-1, 1]) {
      b(x + s * 0.237, 0.166, 0.53, 0.036, 0.168, 0.04, gold);
      b(x + s * 0.264, 0.084, 0.813, 0.019, 0.012, 0.51, snow);
    }
  }
  if (solar) {
    for (let j = 0; j < 10; j++)
      for (let k = 0; k < 5; k++) {
        b(
          (j - 4.5) * 0.297 + (j < 5 ? -0.055 : 0.055),
          1.213,
          -0.31 + (k - 2) * 0.276,
          0.275,
          0.047,
          0.25,
          (j + k) % 3 ? blue : "#305886",
        );
      }
  } else {
    for (const x of [-1, 0, 1]) {
      b(x, 1.233, -0.32, 0.38, 0.115, 0.66, silver);
      for (let i = -2; i <= 2; i++)
        b(x, 1.294, -0.32 + i * 0.104, 0.305, 0.021, 0.044, ink);
    }
  }
  for (const x of [-1.22, 0.61]) {
    b(x, 0.292, 0.66, 0.341, 0.312, 0.51, snow);
    b(x, 0.244, 0.992, 0.326, 0.218, 0.19, x < 0 ? gold : teal);
    b(x, 0.295, 1.092, 0.279, 0.084, 0.017, ink);
    for (const s of [-1, 1])
      b(x + s * 0.138, 0.122, 0.952, 0.076, 0.106, 0.156, ink);
  }
}
