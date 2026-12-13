import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Model } from "./terrain";

const rounded = new RoundedBoxGeometry(1, 1, 1, 2, 0.11);
const vent = new T.CylinderGeometry(0.057, 0.057, 0.042, 8);
const wheel = new T.CylinderGeometry(0.5, 0.5, 1, 32).rotateX(Math.PI / 2);
const oval = new T.SphereGeometry(0.5, 20, 14);
const white = "#f0f6fa",
  ink = "#132337",
  blue = "#274969",
  silver = "#bfccd4";
export function hardware(
  m: Model,
  kind: string,
  label: string,
  id: string,
  accent: string,
) {
  const b = m.box.bind(m);
  const soft = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) => m.solid(rounded, x, y, z, w, h, d, c);
  const circle = (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    c: string,
  ) => m.solid(wheel, x, y, z, w, w, d, c);
  const apple = id === "AAPL",
    pixel = id === "GOOG",
    samsung = id === "005930.KS";
  if (kind === "Phone" || kind === "Tablet") {
    const fold = /fold/i.test(label),
      w = kind === "Tablet" ? 1.65 : fold ? 1.86 : 1.07;
    const h = fold ? 1.99 : 2.28,
      x = -0.51;
    soft(x, 1.18, 0.28, w, h, 0.137, silver);
    soft(x, 1.18, 0.346, w * 0.98, h * 0.985, 0.041, ink);
    soft(
      x,
      1.18,
      0.37,
      w * 0.924,
      h * 0.955,
      0.025,
      apple ? "#4762c4" : pixel ? "#13697b" : "#474086",
    );
    for (let j = 0; j < 4; j++)
      for (let k = 0; k < 4; k++) {
        soft(
          x + (j - 1.5) * w * 0.214,
          1.68 - k * 0.272,
          0.392,
          w * 0.15,
          0.168,
          0.014,
          [white, accent, "#58d3ca", "#ff985a", "#6aa9f3"][(k * 4 + j) % 5],
        );
      }
    if (fold) b(x, 1.19, 0.402, 0.035, h, 0.014, ink);
    soft(x, 2.18, 0.4, apple ? 0.36 : 0.09, 0.076, 0.031, ink);
    soft(x, 0.31, 0.393, 0.39, 0.028, 0.023, white);
    const back = apple
      ? "#bdc8d4"
      : pixel
        ? "#a9dbcd"
        : samsung
          ? "#b8afd4"
          : accent;
    soft(0.66, 1.24, -0.33, w, h, 0.17, back);
    if (pixel) soft(0.66, 1.95, -0.233, w, 0.37, 0.14, ink);
    else if (!samsung)
      soft(0.66 - w * 0.16, 1.95, -0.242, 0.59, 0.56, 0.12, back);
    const count = kind === "Tablet" ? 1 : 3;
    for (let k = 0; k < count; k++) {
      const u =
        0.66 - w * 0.28 + (pixel ? k * 0.27 : apple && k === 2 ? 0.23 : 0);
      const v = pixel ? 1.95 : apple && k === 2 ? 1.95 : 2.09 - k * 0.262;
      circle(u, v, -0.163, 0.217, 0.076, ink);
      circle(u, v, -0.114, 0.127, 0.024, blue);
      circle(u - 0.024, v + 0.021, -0.093, 0.036, 0.013, white);
    }
  } else if (kind === "Graphics card") {
    const stripe =
      id === "NVDA" ? "#8cd635" : id === "AMD" ? "#f84138" : "#4092f4";
    soft(0, 1.07, 0, 3.61, 1.51, 0.56, ink);
    b(-1.85, 1.03, 0, 0.102, 1.76, 0.74, silver);
    for (let j = 0; j < 17; j++)
      b(-1.6 + j * 0.2, 1.82, 0, 0.069, 0.04, 0.53, "#687888");
    b(0, 1.68, 0.294, 3.42, 0.061, 0.036, stripe);
    b(-0.45, 0.23, 0, 2.42, 0.19, 0.082, "#ffb83d");
    for (let k = 0; k < 22; k++)
      b(-1.52 + k * 0.096, 0.211, 0.043, 0.016, 0.122, 0.01, ink);
    for (const x of [-0.94, 0.94]) {
      circle(x, 1, 0.317, 1.255, 0.1, "#4b6071");
      circle(x, 1, 0.38, 1.14, 0.054, "#0a1722");
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 5;
        m.triangle(
          [x, 1, 0.417],
          [x + 0.52 * Math.cos(a), 1 + 0.52 * Math.sin(a), 0.441],
          [x + 0.52 * Math.cos(a + 0.43), 1 + 0.52 * Math.sin(a + 0.43), 0.427],
          "#567083",
        );
      }
      circle(x, 1, 0.45, 0.39, 0.084, ink);
      circle(x, 1, 0.498, 0.195, 0.02, stripe);
    }
  } else if (kind === "Console") {
    if (/DualSense|Joy-Con/i.test(label)) {
      const split = /Joy-Con/i.test(label);
      if (!split) {
        soft(0, 1.14, 0, 2.48, 1.02, 0.54, white);
        soft(0, 1.25, 0.26, 0.94, 0.57, 0.1, ink);
      }
      for (const k of [-1, 1]) {
        const x = k * (split ? 0.56 : 1);
        soft(
          x,
          split ? 1 : 0.81,
          0,
          0.77,
          split ? 1.98 : 1.57,
          0.65,
          split ? (k < 0 ? "#16c6eb" : "#ff503c") : white,
        );
        const y = split ? 1 - k * 0.4 : 0.78;
        circle(split ? x : k * 0.54, y, 0.35, 0.33, 0.15, ink);
        for (let n = 0; n < 4; n++) {
          const a = (n * Math.PI) / 2;
          circle(
            x + 0.17 * Math.cos(a),
            (split ? 2 - y : 1.25) + 0.17 * Math.sin(a),
            0.34,
            0.12,
            0.07,
            ink,
          );
        }
      }
    } else if (/playstation 5/i.test(label)) {
      soft(0, 1.22, 0, 0.65, 2.44, 1.3, ink);
      for (const k of [-1, 1]) {
        soft(k * 0.38, 1.34, 0, 0.15, 2.66, 1.47, white);
        b(k * 0.28, 1.35, 0.665, 0.037, 2.41, 0.034, "#449bff");
      }
    } else if (/xbox/i.test(label)) {
      const dark = /series x/i.test(label);
      soft(0, 1.19, 0, 1.36, 2.38, 1.31, dark ? "#252c32" : white);
      for (let j = -3; j <= 3; j++)
        for (let k = -3; k <= 3; k++)
          m.solid(
            vent,
            j * 0.158,
            2.393,
            k * 0.153,
            1,
            1,
            1,
            dark ? "#65b635" : ink,
          );
      circle(0, 1.46, 0.66, dark ? 0.12 : 1, 0.036, dark ? white : ink);
    } else {
      soft(0, 0.97, 0, 2.55, 1.61, 0.32, ink);
      b(0, 0.97, 0.172, 2.21, 1.28, 0.024, blue);
      for (const k of [-1, 1]) {
        soft(
          k * 1.43,
          0.97,
          0,
          0.51,
          1.61,
          0.38,
          k === 1 ? "#ff493a" : "#14bfd3",
        );
        circle(k * 1.43, 0.97 + k * 0.28, 0.211, 0.25, 0.079, ink);
      }
    }
  } else if (kind === "Audio") {
    if (/max|headphone/i.test(label)) {
      m.solid(
        new T.TorusGeometry(0.94, 0.091, 10, 40, Math.PI),
        0,
        1.44,
        0,
        1,
        1.13,
        1,
        silver,
      );
      for (const k of [-1, 1]) {
        soft(k * 0.94, 0.92, 0, 0.55, 1.29, 1.09, accent);
        soft(k * 0.676, 0.92, 0, 0.23, 1.125, 1, ink);
      }
    } else {
      soft(0, 0.48, 0, 1.87, 0.94, 0.87, white);
      b(0, 0.67, 0, 1.881, 0.035, 0.875, silver);
      for (const k of [-1, 1]) {
        soft(k * 0.45, 1.39, 0, 0.22, 0.86, 0.207, white);
        m.solid(oval, k * 0.434, 1.92, 0, 0.69, 0.71, 0.74, white);
        circle(k * 0.434, 1.92, 0.336, 0.26, 0.072, ink);
      }
    }
  } else if (kind === "Watch") {
    const round = !apple;
    soft(0, 1.34, -0.16, 0.84, 2.66, 0.24, accent);
    if (round) {
      circle(0, 1.33, 0, 1.53, 0.26, silver);
      circle(0, 1.33, 0.14, 1.37, 0.038, ink);
    } else {
      soft(0, 1.33, 0, 1.47, 1.66, 0.35, silver);
      soft(0, 1.33, 0.184, 1.33, 1.52, 0.053, ink);
      b(0.76, 1.63, 0, 0.13, 0.24, 0.17, silver);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6;
      circle(
        0.567 * Math.sin(a),
        1.33 + 0.567 * Math.cos(a),
        0.239,
        0.057,
        0.02,
        white,
      );
    }
    m.triangle(
      [-0.04, 1.33, 0.266],
      [0.04, 1.33, 0.266],
      [0.29, 1.74, 0.266],
      white,
    );
    m.triangle(
      [0, 1.29, 0.266],
      [0, 1.37, 0.266],
      [-0.39, 1.48, 0.266],
      "#ff8a52",
    );
  }
}
