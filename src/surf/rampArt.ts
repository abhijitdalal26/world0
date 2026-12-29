import * as T from "three";
import { Model } from "../terrain";
import { kickers } from "./polar";

// Local coordinates put the takeoff edge at Z=0, facing +Z. The carved,
// bound and painted details share a mesh, even on the timber decks.
type Ramp = (typeof kickers)[number];
const arrows: Record<string, string> = {
  ice: "#ffcf36",
  bamboo: "#fff5d0",
  stone: "#94fff4",
  neon: "#61fff7",
  rocket: "#fff9e7",
  wreck: "#ffd777",
};

function build(a: Ramp, solid: T.Material, light: T.Material) {
  const root = new T.Group();
  root.position.set(a.x, 0, a.z);
  root.rotation.y = Math.atan2(a.dx, a.dz);
  root.name = a.name;
  const m = new Model(),
    lit = new Model();
  const w = a.width / 2,
    L = a.length,
    grade = (a.height + 0.25) / L;
  const y = (z: number) => a.height + grade * z;
  const pt = (x: number, z: number, h = 0) => [x, y(z) + h, z];
  function quad(
    model: Model,
    v: number[],
    b: number[],
    c: number[],
    d: number[],
    color: string,
    shade = color,
  ) {
    model.triangle(v, b, c, color);
    model.triangle(v, c, d, shade);
  }
  function stripe(
    model: Model,
    x: number,
    z: number,
    width: number,
    length: number,
    color: string,
    h = 0.008,
  ) {
    const l = x - width / 2,
      r = x + width / 2,
      f = z + length / 2,
      b = z - length / 2;
    quad(model, pt(l, b, h), pt(l, f, h), pt(r, f, h), pt(r, b, h), color);
  }
  // A horizontal spar, with independently tapered collars and engine bells.
  function tube(
    x: number,
    z: number,
    alt: number,
    r: number,
    len: number,
    color: string,
    tip = r,
  ) {
    const cyl = new T.CylinderGeometry(tip, r, len, 10).rotateX(Math.PI / 2);
    cyl
      .getAttribute("position")
      .applyMatrix4(new T.Matrix4().makeShear(0, 0, 0, 0, 0, grade));
    m.solid(cyl, x, y(z) + alt, z, 1, 1, 1, color);
    cyl.dispose();
  }

  const style = a.style,
    ice = style === "ice",
    bamboo = style === "bamboo",
    rocket = style === "rocket";
  const tech = rocket || style === "neon";
  const jets: T.Mesh[] = [];
  if (ice || style === "stone") {
    // Basalt columns flank the ramp, lower towards the submerged end.
    if (!ice) {
      const basalt = new T.CylinderGeometry(0.76, 1, 1, 6);
      for (const sign of [-1, 1])
        for (let j = 0; j < 8; j++) {
          const z = (-L * (j + 0.5)) / 8;
          const radius = 0.15 + 0.13 * Math.sin(j * 8 + sign) ** 2;
          const height = y(z) + 0.36 + radius;
          m.solid(
            basalt,
            sign * (w + 0.13),
            height / 2 - 0.42,
            z,
            radius,
            height,
            L / 12,
            j % 2 ? "#453d40" : "#625551",
            0.15 * j,
          );
        }
      basalt.dispose();
    }
    const rim = ice ? "#e6ffff" : "#b2a084";
    const face = ice
      ? ["#85dcf0", "#69cae4", "#a4edf7"]
      : ["#817b70", "#756c64", "#8a8070"];
    const side = ice
      ? ["#318cbd", "#42acc9", "#1974a5"]
      : ["#524546", "#695852", "#413641"];
    // Split the margins into irregular facets below a flat riding line.
    for (const s of [-1, 1]) {
      const edge = s * w;
      for (let i = 0; i < 8; i++) {
        const lo = (-L * i) / 8,
          hi = (-L * (i + 1)) / 8;
        const point = (j: number, z: number) => [
          edge + s * (0.055 + 0.12 * Math.sin(19 * j) ** 2),
          -0.59,
          z,
        ];
        const seam = (j: number, z: number) =>
          pt(edge + s * 0.035, z, -0.095 - 0.065 * Math.sin(4 * j));
        quad(
          m,
          pt(0, hi),
          pt(0, lo),
          pt(edge, lo),
          pt(edge, hi),
          face[i % 3],
          face[(i + 1) % 3],
        );
        quad(m, pt(edge, lo), pt(edge, hi), seam(i + 1, hi), seam(i, lo), rim);
        quad(
          m,
          seam(i, lo),
          seam(i + 1, hi),
          point(i + 1, hi),
          point(i, lo),
          side[i % 3],
          side[(i + 1) % 3],
        );
        m.triangle(
          pt(edge, lo, 0.006),
          pt(edge, hi, 0.006),
          pt(edge * 0.86, hi + 0.055, 0.006),
          rim,
        );
      }
    }
    quad(m, pt(-w, 0), pt(w, 0), [w, -0.6, 0], [-w, -0.6, 0], side[1], side[2]);
    stripe(m, 0, -0.045, w * 2, 0.09, rim);
  } else if (bamboo || style === "wreck") {
    const wood = bamboo
      ? ["#ffc873", "#e69e44", "#edb054"]
      : ["#795039", "#916041", "#593b34"];
    const rows = Math.ceil(L / 0.21);
    stripe(m, 0, -L / 2, w * 2, L, "#3a2522", -0.075);
    for (let i = 0; i < rows; i++) {
      const z = (-(i + 0.5) * L) / rows;
      const length = bamboo ? w * 2 : 2 * w - 0.14 * Math.sin(i * 14) ** 2;
      const plank = new T.BoxGeometry(length, 0.085, L / rows - 0.012);
      plank.applyMatrix4(new T.Matrix4().makeShear(0, 0, 0, 0, 0, grade));
      m.solid(plank, 0, y(z) - 0.043, z, 1, 1, 1, wood[i % 3]);
      plank.dispose();
      stripe(
        m,
        Math.sin(3 * i) * w * 0.49,
        z - 0.04,
        w * 0.75,
        0.012,
        wood[(i + 1) % 3],
        0.002,
      );
    }
    for (const s of [-1, 1]) {
      const edge = s * (w - 0.08);
      tube(edge, -L / 2, -0.04, 0.115, L, bamboo ? "#99ab41" : "#392626");
      for (let i = 0; i < 5; i++) {
        const z = -L * (0.04 + i * 0.21);
        tube(edge, z, -0.04, 0.128, 0.09, bamboo ? "#f7da9d" : "#9d7662");
        if (i < 4) {
          const h = y(z) + 0.56 + (bamboo ? 0.08 : 0.17 * Math.cos(i * 9) ** 2);
          m.box(edge, h / 2 - 0.56, z, 0.14, h, 0.16, wood[2]);
        }
      }
      // Broken outboard ribs, a listing mast and the remains of a sail.
      if (!bamboo) {
        for (let j = 0; j < 5; j++) {
          const z = (-L * (j + 0.45)) / 6;
          const h = y(z) + 0.68 + 0.2 * Math.sin(5 * j + s) ** 2;
          const rib = new T.BoxGeometry(0.12, h, 0.1).rotateZ(-s * 0.24);
          m.solid(rib, s * (w + 0.04), h / 2 - 0.53, z, 1, 1, 1, wood[0]);
          rib.dispose();
        }
        if (s === -1) {
          const mast = new T.CylinderGeometry(0.027, 0.055, 2.35, 8).rotateZ(
            0.27,
          );
          m.solid(mast, -w - 0.24, a.height - 0.035, -0.44, 1, 1, 1, "#54392e");
          mast.dispose();
          const anchor = [-w - 0.53, a.height + 1.04, -0.44];
          for (let j = 0; j < 6; j++) {
            const rag = (n: number) => [
              -w - 0.32 - 0.108 * n,
              a.height + 0.16 + 0.031 * n + (n % 2 ? 0.16 : 0),
              -0.44 + 0.071 * n,
            ];
            m.triangle(
              anchor,
              rag(j),
              rag(j + 1),
              j % 2 ? "#ae3342" : "#f3cc89",
            );
          }
        }
        continue;
      }
      // Colour-coded pennants stay outside the width of the deck.
      const x = s * (w + 0.06);
      m.box(x, a.height - 0.015, -0.08, 0.046, 1.25, 0.046, "#66452a");
      const flag = "#ff5d27";
      for (const offset of [0, 0.17]) {
        const h = a.height + 0.58 - offset;
        m.triangle(
          [x, h, -0.08],
          [x, h - 0.16, -0.08],
          [x + 0.38 * s, h - 0.19, -0.27],
          flag,
        );
      }
    }
  } else {
    const trim = rocket ? "#edeff3" : "#435089",
      accent = rocket ? "#ff6d23" : "#fc47e9";
    stripe(m, 0, -L / 2, 2 * w, L, "#141e38", 0);
    quad(
      m,
      pt(-w, 0),
      pt(w, 0),
      [w, -0.44, 0],
      [-w, -0.44, 0],
      trim,
      "#233048",
    );
    for (const s of [-1, 1]) {
      const x = s * w;
      quad(
        m,
        pt(x, 0),
        pt(x, -L),
        [x, -0.44, -L],
        [x, -0.44, 0],
        trim,
        "#28344b",
      );
      stripe(m, 0.86 * x, -L / 2, 0.26 * w, L, trim);
      stripe(lit, 0.77 * x, -L / 2, 0.047, L, accent, 0.018);
      for (let j = 0; j < 12; j++) {
        const z = (-L * (j + 0.5)) / 12;
        stripe(lit, 0.94 * x, z, 0.055, L / 22, accent, 0.018);
        stripe(m, 0.66 * x, z, 0.08, 0.035, "#6c84ad");
      }
      if (rocket) {
        const mx = x + s * 0.105,
          nozzle = -0.32 * L;
        tube(mx, nozzle + 0.44, 0.08, 0.154, 0.6, "#dce6f1");
        tube(mx, nozzle + 0.8, 0.08, 0.154, 0.12, "#303948", 0.035);
        tube(mx, nozzle + 0.12, 0.08, 0.176, 0.24, "#344467", 0.093);
        tube(mx, nozzle, 0.08, 0.18, 0.05, accent);
        const fire = new Model();
        for (let j = 0; j < 10; j++) {
          const ring = (i: number, r: number, z: number) => [
            r * Math.sin((i * Math.PI) / 5),
            r * Math.cos((i * Math.PI) / 5),
            z,
          ];
          quad(
            fire,
            ring(j, 0.14, 0),
            ring(j + 1, 0.14, 0),
            ring(j + 1, 0.1, -0.42),
            ring(j, 0.1, -0.42),
            "#fff3a4",
            "#ffd43f",
          );
          fire.triangle(
            ring(j, 0.1, -0.42),
            ring(j + 1, 0.1, -0.42),
            [0, 0, -1],
            j % 2 ? "#ff4612" : "#ff8123",
          );
        }
        const flame = fire.mesh(light);
        flame.position.set(mx, y(nozzle) + 0.08, nozzle);
        flame.rotation.x = -Math.atan(grade);
        flame.castShadow = flame.receiveShadow = false;
        jets.push(flame);
        root.add(flame);
      } else {
        tube(x, -L / 2, -0.09, 0.14, L, "#242853");
        tube(x, -L / 2, 0.04, 0.045, L, "#68fff2");
      }
    }
  }

  // Keep the shared uphill cue legible against snow, night and sun glare.
  for (const s of [-1, 1]) {
    for (const d of [0.13, 0.35, 0.57]) {
      const z = -L * d;
      const mark = (
        model: Model,
        offset: number,
        size: number,
        color: string,
        h: number,
      ) => {
        const p = z + offset * L,
          q = p - 0.104 * L,
          x = s * 0.61 * w;
        quad(
          model,
          pt(0, p, h),
          pt(x, q, h),
          pt(x, q - size * L, h),
          pt(0, p - size * L, h),
          color,
        );
      };
      mark(
        m,
        0.009,
        0.087,
        tech ? "#465379" : bamboo ? "#a04520" : "#193850",
        0.011,
      );
      mark(lit, 0, 0.053, arrows[style], 0.018);
    }
  }
  for (const mesh of [m.mesh(solid), lit.mesh(light)]) {
    mesh.castShadow = mesh.receiveShadow = false;
    root.add(mesh);
  }
  return { root, jets, a };
}

export function rampArt() {
  const group = new T.Group();
  group.name = "Surf jumps";
  const solid = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.62,
    flatShading: true,
  });
  const light = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
  });
  const entries = kickers.map((a) => build(a, solid, light));
  for (const e of entries) group.add(e.root);
  function update(x: number, z: number, time: number) {
    for (const { root, jets, a } of entries) {
      const dx = x - a.x,
        dz = z - a.z;
      root.visible = dx * dx + dz * dz < 46 * 46;
      if (!root.visible || !jets.length) continue;
      const d = dx * a.dx + dz * a.dz,
        u = dx * a.dz - dz * a.dx;
      const power =
        T.MathUtils.smoothstep(d, -a.length - 2, -0.9) *
        (1 - T.MathUtils.smoothstep(d, 0, 3));
      for (let j = 0; j < jets.length; j++) {
        const jet = jets[j];
        jet.visible = Math.abs(u) < a.width / 2 && power > 0;
        jet.scale.z =
          power *
          (1.38 +
            0.19 * Math.sin(44 * time + j * 2) +
            0.08 * Math.cos(73 * time));
      }
    }
  }
  return { group, update };
}
