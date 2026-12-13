import * as T from "three";
import type { Model } from "./terrain";
import type { Facility } from "./facilities";
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 16);
const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 12).rotateX(Math.PI / 2);
const dish = new T.SphereGeometry(
  0.5,
  16,
  8,
  0,
  Math.PI * 2,
  Math.PI * 0.55,
  Math.PI * 0.45,
).rotateX(0.65);
const plane = new T.SphereGeometry(0.5, 16, 10);
const brace = new T.BoxGeometry(1, 1, 1).rotateZ(0.6);
const back = new T.BoxGeometry(1, 1, 1).rotateZ(-0.6);
export function drawFacility(
  m: Model,
  kind: Facility,
  side = 0,
  location?: [number, number, number],
) {
  const s = location?.[2] ?? (side ? 0.36 : 1),
    b = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      c: string,
      g?: T.BufferGeometry,
    ) => {
      const a = (location?.[0] ?? side * 1.65) + x * s,
        e = y * s + (location ? 0.08 : 0.025),
        f = (location?.[1] ?? (side ? -0.87 : 0)) + z * s;
      if (g) m.solid(g, a, e, f, w * s, h * s, d * s, c);
      else m.box(a, e, f, w * s, h * s, d * s, c);
    };
  const ink = "#162c43",
    steel = "#638398",
    ice = "#eef8ff",
    blue = "#2177af",
    gold = "#ffb12e",
    orange = "#ed5920",
    mint = "#21dfc7",
    sea = "#189dc4",
    grey = "#afc4cd";
  const pair = [-1, 1],
    row = [-2, -1, 0, 1, 2];
  b(0, 0.05, 0, 3.36, 0.1, 2.24, grey);
  switch (kind) {
    case "Data center · server hall":
      for (const z of [-0.7, 0.2]) {
        for (const i of row) {
          const x = i * 0.51;
          b(x, 0.83, z, 0.48, 1.46, 0.55, ink);
          b(x, 1.54, z, 0.47, 0.055, 0.56, steel);
          for (let j = 0; j < 10; j++) {
            const y = 0.21 + j * 0.133;
            b(
              x,
              y,
              z + 0.281,
              0.416,
              0.097,
              0.024,
              j % 2 ? "#294865" : "#375975",
            );
            b(
              x + 0.14,
              y,
              z + 0.3,
              0.045,
              0.036,
              0.02,
              (i + j) % 3 ? mint : gold,
            );
            if (!side) b(x - 0.07, y, z + 0.297, 0.2, 0.016, 0.014, ink);
          }
        }
        for (const k of pair)
          b(0, 1.62, z + k * 0.16, 2.57, 0.07, 0.055, k > 0 ? blue : orange);
      }
      for (const k of pair) {
        b(k * 1.44, 0.78, -0.22, 0.32, 1.35, 1.63, ice);
        for (const z of [-0.74, -0.24, 0.26])
          b(k * 1.44, 1.47, z, 0.28, 0.05, 0.28, ink, tube);
        for (let j = 0; j < 9; j++)
          b(k * 1.44, 0.31 + j * 0.103, 0.61, 0.255, 0.046, 0.03, steel);
      }
      for (const i of row) b(i * 0.51, 0.11, 0.8, 0.46, 0.016, 0.36, "#d8e8f1");
      break;
    case "Warehouse · order fulfillment":
      for (let i = -3; i <= 3; i++)
        b(0.48 * i, 1, -0.63, 0.052, 1.82, 0.64, blue);
      for (let j = 0; j < 4; j++) {
        const y = 0.22 + j * 0.43;
        b(0, y, -0.63, 2.96, 0.069, 0.66, orange);
        for (let i = 0; i < 6; i++) {
          if ((i + j * 3) % 7 === 0) continue;
          const x = (i - 2.5) * 0.48;
          b(
            x,
            y + 0.19,
            -0.62,
            0.39,
            0.31,
            0.52,
            (j + i) % 2 ? "#ce8746" : "#eab76a",
          );
          b(x, y + 0.19, -0.35, 0.16, 0.084, 0.02, ice);
          b(x, y + 0.35, -0.62, 0.075, 0.015, 0.51, gold);
        }
      }
      b(-0.42, 0.31, 0.56, 2.32, 0.22, 0.55, ink);
      for (let j = 0; j < 19; j++)
        b(-1.5 + j * 0.12, 0.43, 0.56, 0.075, 0.04, 0.53, grey);
      for (const x of [-1.18, -0.35, 0.35]) {
        b(x, 0.59, 0.56, 0.33, 0.29, 0.35, "#d89550");
        b(x, 0.59, 0.56, 0.06, 0.3, 0.36, ice);
      }
      b(1.2, 0.36, 0.53, 0.72, 0.32, 0.46, gold);
      for (const x of [0.96, 1.44])
        for (const z of [0.29, 0.77])
          b(x, 0.26, z, 0.31, 0.31, 0.09, ink, wheel);
      for (const x of [0.94, 1.38]) b(x, 0.76, 0.53, 0.04, 0.55, 0.4, ink);
      b(1.16, 1.04, 0.53, 0.57, 0.06, 0.5, gold);
      b(0.82, 0.65, 0.53, 0.075, 1.08, 0.32, steel);
      break;
    case "Cleanroom · wafer fabrication":
      for (const i of [-1, 0, 1]) {
        const x = i * 1.03;
        b(x, 0.89, -0.58, 0.99, 1.57, 0.83, ice);
        b(x, 1.01, -0.15, 0.85, 0.66, 0.04, ink);
        b(x, 1.01, -0.11, 0.74, 0.54, 0.04, "#118d9e");
        b(x, 0.52, -0.04, 0.85, 0.24, 0.34, steel);
        for (let j = 0; j < 4; j++)
          b(x, 1.5 + j * 0.036, -0.15, 0.68, 0.015, 0.03, steel);
        b(x + 0.35, 1.74, -0.4, 0.085, 0.17, 0.085, mint, tube);
      }
      b(0, 0.39, 0.59, 2.8, 0.58, 0.85, ice);
      for (const i of [-1, 0, 1]) {
        const x = i * 0.91;
        b(x, 0.7, 0.59, 0.8, 0.05, 0.8, ink, tube);
        b(x, 0.74, 0.59, 0.72, 0.037, 0.72, "#716ccd", tube);
        for (const k of row)
          for (const l of row)
            if (k * k + l * l < 8)
              b(
                x + k * 0.124,
                0.764,
                0.59 + l * 0.124,
                0.112,
                0.015,
                0.112,
                ["#69dbff", "#b696ed", "#468dd0"][(k + l + 6) % 3],
              );
      }
      break;
    case "Robotic assembly line":
      b(0, 0.25, 0, 3.22, 0.24, 0.94, ink);
      for (let j = 0; j < 16; j++)
        b(-1.5 + j * 0.2, 0.39, 0, 0.12, 0.04, 0.88, grey);
      b(0, 0.62, 0, 2, 0.42, 0.85, blue);
      b(0, 0.96, 0, 1.13, 0.35, 0.78, ink);
      b(0, 1.15, 0, 1.21, 0.064, 0.85, blue);
      for (const x of pair)
        for (const z of pair) {
          b(x, 0.34, z * 0.83, 0.42, 0.47, 0.41, steel, tube);
          b(x, 0.94, z * 0.83, 0.18, 0.84, 0.16, orange);
          b(
            x * 0.77,
            1.43,
            z * 0.83,
            0.15,
            0.88,
            0.15,
            gold,
            x > 0 ? back : brace,
          );
          b(x, 1.1, z * 0.83, 0.28, 0.28, 0.19, ink, wheel);
          b(x * 0.52, 1.74, z * 0.56, 0.18, 0.17, 0.68, orange);
          b(x * 0.52, 1.51, z * 0.29, 0.087, 0.39, 0.085, ink);
        }
      break;

    case "Container terminal · quay crane":
    case "Freight rail yard": {
      const port = kind.startsWith("Container");
      if (port) {
        b(0, 0.13, 0.57, 3.35, 0.1, 1.09, sea);
        b(0, 0.23, -0.56, 3.35, 0.26, 1.12, steel);
        b(0, 0.32, 0.6, 2.99, 0.31, 0.75, ink);
        b(-1.22, 0.71, 0.6, 0.38, 0.51, 0.65, ice);
        b(-1.22, 0.93, 0.6, 0.44, 0.1, 0.69, blue);
        for (const x of [-0.73, 0.73]) {
          for (const z of [-0.9, -0.15]) b(x, 1.14, z, 0.125, 1.62, 0.12, gold);
          b(x, 1.96, 0, 0.16, 0.14, 2.13, gold);
          for (const z of [0.3, 0.69]) b(x, 1.56, z, 0.02, 0.74, 0.02, ink);
          b(x, 1.19, 0.49, 0.52, 0.09, 0.54, orange);
        }
        b(0, 1.87, -0.15, 1.62, 0.11, 0.11, gold);
      } else {
        for (const z of [-0.65, 0.56]) {
          for (let j = 0; j < 17; j++)
            b(-1.53 + 0.19 * j, 0.13, z, 0.11, 0.06, 0.84, "#986134");
          for (const k of pair)
            b(0, 0.19, z + k * 0.23, 3.35, 0.07, 0.06, steel);
          b(0, 0.38, z, 3.16, 0.18, 0.62, ink);
          for (let j = 0; j < 10; j++)
            b(-1.39 + j * 0.31, 0.31, z, 0.21, 0.21, 0.7, ink, wheel);
        }
        b(-1.23, 0.84, 0.56, 0.65, 0.8, 0.67, gold);
        b(-1.23, 1.09, 0.56, 0.67, 0.17, 0.7, ink);
      }
      for (const z of [port ? 0.6 : 0.56, port ? -0.57 : -0.65])
        for (let j = z > 0 ? 1 : 0; j < 5; j++) {
          const x = (j - 2) * 0.61;
          b(
            x,
            0.7,
            z,
            0.58,
            0.46,
            0.58,
            [orange, blue, "#089481", gold, orange][j],
          );
          for (const k of row)
            b(x + 0.1 * k, 0.7, z + 0.295, 0.023, 0.39, 0.017, grey);
        }
      break;
    }
    case "Hydroelectric dam":
      b(0, 0.63, -0.67, 3.34, 1.05, 0.85, sea);
      b(0, 0.16, 0.6, 3.34, 0.1, 1.03, sea);
      b(0, 0.78, -0.16, 3.36, 1.35, 0.26, steel);
      for (let j = 0; j < 6; j++)
        b((j - 2.5) * 0.59, 0.81, 0, 0.14, 1.42, 0.48, ice);
      for (const j of row)
        for (let k = 0; k < 9; k++) {
          b(
            j * 0.59,
            1.21 - k * 0.12,
            0.08 + 0.066 * k,
            0.44,
            0.17,
            0.16,
            k === 8 ? ice : "#65d6ef",
          );
        }
      b(0, 1.53, -0.1, 3.35, 0.085, 0.38, ink);
      b(0, 1.59, -0.1, 3.34, 0.045, 0.04, gold);
      break;
    case "Electrical substation":
    case "Telecom tower": {
      const grid = kind.startsWith("Electrical");
      for (const x of grid ? [-1, 1] : [0]) {
        for (const k of pair) {
          b(x + k * 0.26, 1.23, -0.35, 0.065, 2.26, 0.075, steel);
          for (let j = 0; j < 3; j++)
            b(
              x,
              0.47 + j * 0.69,
              -0.35,
              0.061,
              0.85,
              0.06,
              steel,
              k > 0 ? brace : back,
            );
        }
        for (let j = 0; j < 3; j++) {
          b(x, 1.53 + j * 0.39, -0.35, 1, 0.055, 0.1, steel);
          if (grid) b(0, 1.56 + j * 0.39, -0.35, 2.97, 0.025, 0.03, ink);
          else b((j - 1) * 0.45, 2.13, -0.25, 0.2, 0.83, 0.19, ice);
        }
        if (!grid) b(0, 2.63, -0.35, 0.09, 0.51, 0.09, orange);
      }
      for (const k of pair) {
        b(k * 0.73, 0.48, 0.49, 0.98, 0.75, 0.57, grid ? steel : ice);
        for (const j of row)
          b(k * 0.73 + j * 0.15, 0.48, 0.79, 0.06, 0.59, 0.065, ink);
        if (grid)
          for (const j of [-1, 0, 1])
            for (let a = 0; a < 6; a++)
              b(
                k * 0.73 + j * 0.29,
                0.9 + a * 0.064,
                0.47,
                a % 2 ? 0.14 : 0.08,
                0.066,
                0.14,
                blue,
                tube,
              );
      }
      break;
    }
    case "Satellite ground station":
      for (const k of pair) {
        b(k * 0.82, 0.46, 0, 0.57, 0.73, 0.57, steel, tube);
        b(k * 0.82, 1.48, 0, 1.48, 1.48, 1.48, ice, dish);
        b(k * 0.82, 1.41, 0.14, 0.053, 1, 0.055, ink);
        b(k * 0.82, 1.91, 0.14, 0.13, 0.18, 0.13, gold, tube);
      }
      break;
    case "Recording studio":
      b(0, 1, -0.98, 3.24, 1.83, 0.14, ink);
      for (let j = 0; j < 17; j++)
        b((j - 8) * 0.18, 1, -0.89, 0.11, 1.7, 0.13, j % 2 ? steel : "#284460");
      b(0, 1.24, -0.77, 1.64, 0.78, 0.13, ink);
      for (let j = -9; j <= 9; j++)
        b(
          0.081 * j,
          1.24,
          -0.69,
          0.047,
          0.12 + 0.45 * Math.abs(Math.cos(j * 1.3)),
          0.03,
          mint,
        );
      b(0, 0.71, 0.13, 2.95, 0.16, 1.36, "#ca8546");
      for (const k of pair) {
        b(k * 1.28, 0.39, 0, 0.15, 0.59, 1, ink);
        b(k * 1.18, 1.09, 0.05, 0.062, 0.62, 0.062, ink);
        b(k * 0.98, 1.37, 0.05, 0.5, 0.053, 0.06, ink);
        b(k * 0.76, 1.26, 0.05, 0.19, 0.38, 0.19, ink, tube);
        b(k * 0.76, 1.15, 0.05, 0.2, 0.05, 0.2, gold, tube);
      }
      b(0, 0.85, 0.38, 1.19, 0.11, 0.65, ink);
      for (let j = -4; j <= 4; j++) {
        b(j * 0.12, 0.91, 0.37, 0.026, 0.01, 0.43, steel);
        b(j * 0.12, 0.93, 0.37 + 0.13 * Math.sin(j), 0.08, 0.029, 0.078, ice);
        b(j * 0.12, 0.93, 0.12, 0.08, 0.03, 0.05, orange);
      }
      break;
    case "Cargo aircraft · loading apron":
    case "Aircraft assembly hall":
      b(0, 0.79, 0, 3.21, 0.66, 0.68, ice, plane);
      b(0, 0.74, 0, 0.62, 0.088, 2.22, grey);
      b(-1.15, 0.88, 0, 0.39, 0.07, 1.09, ice);
      b(-1.24, 1.14, 0, 0.35, 0.77, 0.09, blue);
      b(1.26, 0.92, 0, 0.38, 0.13, 0.43, ink, plane);
      for (const k of pair) {
        b(0.23, 0.55, k * 0.78, 0.59, 0.34, 0.32, blue, plane);
        b(k * 0.79, 0.35, 0, 0.072, 0.46, 0.07, steel);
        b(k * 0.79, 0.23, 0, 0.25, 0.25, 0.25, ink, wheel);
        if (kind.startsWith("Aircraft")) {
          b(k * 1.19, 0.53, 0.79, 0.7, 0.85, 0.39, gold);
          for (const j of row)
            b(k * 1.19, 0.58 + j * 0.13, 0.99, 0.49, 0.04, 0.05, ink);
        } else b(k * 1.2, 0.33, 0.82, 0.45, 0.45, 0.43, "#c79153");
      }
      break;
  }
}
