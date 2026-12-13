import type { Model } from "./terrain";
import type { Island } from "./layout";
import { lots } from "./plots";
import { areasFor } from "./campus";
import { facility } from "./facilities";
import { drawFacility } from "./facilityModels";

// Bake the open-front buildings into the existing city buffer. No extra draw calls.
export function buildLot(m: Model, i: Island, k: number, j: number) {
  const [x, z] = lots[k],
    c = i.company,
    id = c.id,
    s = c.aliases?.includes(areasFor(c)[j]) ? "Studio" : c.sector;
  const label = areasFor(c)[j],
    kind = facility(id, label);
  const scale = k >= 6 ? 0.73 : 1,
    white = "#f4f6ec",
    ink = "#19394f",
    glass = "#4098b5",
    gold = "#ffad25",
    grass = "#73be75",
    red = "#eb4e39";
  const accent =
    id === "ANT"
      ? ["#d77550", "#425066", "#289e94"][j % 3]
      : [glass, gold, "#15988c"][j % 3];
  const b = (
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) =>
    m.box(
      x + u * scale,
      0.035 + y * scale,
      z + v * scale,
      w * scale,
      h * scale,
      d * scale,
      color,
    );
  b(0, 0.024, 0, 1.1, 0.048, 1.29, "#ced7d4");
  if (kind) {
    drawFacility(m, kind, 0, [x, z, 0.248 * scale]);
    return;
  }
  const shell = (color: string) => {
    b(0, 0.285, -0.51, 1.04, 0.49, 0.105, ink);
    b(0, 0.31, -0.45, 0.93, 0.31, 0.03, glass);
    for (const a of [-1, 1]) b(0.48 * a, 0.28, -0.25, 0.072, 0.48, 0.53, white);
    b(0, 0.55, -0.31, 1.1, 0.065, 0.61, white);
    b(0, 0.52, 0.01, 1.1, 0.07, 0.036, color);
    b(0.24, 0.62, -0.35, 0.36, 0.085, 0.24, "#9db4bd");
  };
  const van = (a: number, v: number, col: string) => {
    b(a, 0.16, v, 0.23, 0.18, 0.43, col);
    b(a, 0.18, v + 0.19, 0.21, 0.088, 0.1, ink);
    b(a, 0.27, v - 0.05, 0.24, 0.04, 0.34, white);
    for (const dir of [-1, 1])
      b(a + dir * 0.104, 0.095, v, 0.05, 0.095, 0.32, ink);
  };
  if (id === "KEP" && j === 1) {
    shell(glass);
    for (const a of [-1, 0, 1]) {
      b(0.317 * a, 0.34, -0.046, 0.284, 0.264, 0.055, ink);
      for (const d of [-1, 1])
        b(
          0.317 * a,
          0.34 + d * 0.05,
          -0.012,
          0.214,
          0.029,
          0.016,
          d < 0 ? gold : "#54e3a2",
        );
      b(0.317 * a, 0.176, 0.154, 0.305, 0.217, 0.253, white);
      b(0.317 * a, 0.292, 0.154, 0.215, 0.027, 0.125, ink);
      b(0.317 * a, 0.149, 0.416, 0.148, 0.176, 0.144, glass);
    }
  } else if (
    (id === "KEP" && j === 2) ||
    s === "Transport" ||
    s === "Infrastructure" ||
    s === "Industry"
  ) {
    shell(gold);
    van(-0.24, 0.26, gold);
    van(0.22, 0.23, white);
    for (const a of [-0.31, -0.18]) b(a, 0.313, 0.18, 0.025, 0.032, 0.39, ink);
    for (let a = -2; a <= 2; a++)
      b(-0.245, 0.32, 0.18 + a * 0.08, 0.15, 0.02, 0.023, white);
  } else if (id === "TSLA" && j === 1) {
    for (let a = -1; a <= 1; a++)
      for (const dir of [-1, 1]) {
        b(dir * 0.245, 0.207, a * 0.37, 0.43, 0.314, 0.27, white);
        b(dir * 0.245, 0.365, a * 0.37, 0.43, 0.032, 0.24, ink);
        for (let p = -1; p <= 1; p++)
          b(
            dir * 0.245 + p * 0.12,
            0.21,
            a * 0.37 + 0.139,
            0.014,
            0.26,
            0.01,
            "#b4c6cd",
          );
      }
  } else if (id === "TSLA" && j === 2) {
    for (let a = -1; a <= 1; a++) {
      b(a * 0.34, 0.26, -0.27, 0.21, 0.42, 0.115, white);
      b(a * 0.34, 0.3, -0.208, 0.14, 0.241, 0.02, red);
      b(a * 0.34, 0.3, -0.19, 0.085, 0.17, 0.024, ink);
      if (a !== 0) van(a * 0.34, 0.24, a === 1 ? white : red);
    }
  } else if (s === "Retail" || s === "Hospitality" || s === "Consumer") {
    shell(grass);
    for (let a = -4; a <= 4; a++)
      b(a * 0.115, 0.45, 0.089, 0.115, 0.056, 0.25, a % 2 ? white : grass);
    for (const a of [-1, 1]) {
      b(a * 0.29, 0.144, 0.29, 0.39, 0.19, 0.29, "#b67b45");
      for (let t = -1; t <= 1; t++)
        b(
          a * 0.29 + t * 0.112,
          0.26,
          0.29,
          0.098,
          0.07,
          0.22,
          [gold, red, grass][t + 1],
        );
    }
  } else if (
    s === "Agriculture" ||
    s === "Energy" ||
    (s === "Utilities" && j === 0)
  ) {
    for (let a = -2; a <= 2; a++) {
      b(
        0,
        0.126,
        a * 0.226,
        0.92,
        0.14,
        0.18,
        s === "Agriculture" ? grass : ink,
      );
      for (let t = -2; t <= 2; t++)
        b(
          t * 0.18,
          0.207,
          a * 0.226,
          0.165,
          0.025,
          0.16,
          s === "Agriculture" ? "#abd850" : "#31618f",
        );
    }
  } else if (
    [
      "Health",
      "Pharma",
      "Chips",
      "Electronics",
      "Materials",
      "Mobility",
      "Aerospace",
    ].includes(s)
  ) {
    shell(glass);
    b(0, 0.19, 0.27, 0.94, 0.24, 0.36, white);
    for (let a = -1; a <= 1; a++) {
      b(a * 0.31, 0.377, 0.24, 0.23, 0.12, 0.24, ink);
      b(a * 0.31, 0.48, 0.24, 0.145, 0.09, 0.14, accent);
      b(a * 0.31, 0.226, 0.46, 0.13, 0.06, 0.02, glass);
    }
  } else {
    // Cutaway studios, with a wall display, work benches and seated staff.
    const bank = [
      "Finance",
      "Banking",
      "Insurance",
      "Payments",
      "Trading",
      "Investments",
    ].includes(s);
    b(0, 0.356, -0.515, 1.04, 0.627, 0.12, white);
    b(0, 0.69, -0.49, 1.08, 0.06, 0.22, accent);
    b(0, 0.405, -0.442, 0.908, 0.37, 0.04, ink);
    for (let a = 0; a < 7; a++) {
      const h = 0.065 + ((a * 13 + j * 4) % 7) * 0.032;
      if (id === "ANT" && j === 1)
        b(
          -0.18 + (a % 3) * 0.06,
          0.535 - a * 0.043,
          -0.415,
          0.31 + (a % 3) * 0.086,
          0.018,
          0.015,
          a % 2 ? gold : "#6de2ca",
        );
      else
        b(
          (a - 3) * 0.114,
          0.245 + h / 2,
          -0.414,
          0.075,
          h,
          0.018,
          a % 3 ? "#64dac5" : gold,
        );
    }
    if (j === 2) {
      // A shared planning table, kept clear of the garden seats.
      b(0, 0.15, 0.015, 0.42, 0.225, 0.26, ink);
      b(0, 0.27, 0.015, 0.74, 0.063, 0.46, white);
      for (let q = -2; q <= 2; q++)
        b(
          q * 0.116,
          0.34 + 0.025 * q,
          0,
          0.081,
          0.12 + 0.05 * q,
          0.15,
          q % 2 ? accent : gold,
        );
      for (const a of [-1, 1])
        b(a * 0.2, 0.153, 0.38, 0.174, 0.192, 0.18, accent);
    } else
      for (const a of [-1, 1]) {
        const u = a * 0.235;
        b(u, 0.155, 0.034, 0.413, 0.2, 0.227, bank ? ink : white);
        b(u, 0.26, 0.034, 0.44, 0.034, 0.252, bank ? gold : accent);
        b(u, 0.384, 0.021, 0.254, 0.186, 0.047, ink);
        b(u, 0.389, 0.047, 0.214, 0.132, 0.01, glass);
        for (const dir of [-1, 1]) {
          b(u + dir * 0.093, 0.257, 0.252, 0.048, 0.059, 0.144, accent);
          b(u + dir * 0.093, 0.292, 0.181, 0.05, 0.045, 0.055, "#edb68b");
        }
        b(u, 0.193, 0.322, 0.157, 0.21, 0.14, accent);
        b(u, 0.371, 0.314, 0.146, 0.147, 0.146, "#edb68b");
        b(u, 0.427, 0.322, 0.157, 0.067, 0.156, a === 1 ? ink : "#774636");
        b(u, 0.23, 0.409, 0.18, 0.18, 0.05, ink);
      }
  }
}
