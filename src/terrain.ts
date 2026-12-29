import { siteUnit } from "./layout";
import { teamFor } from "./team";
import { plan, campusPlan, lots } from "./plots";
import { buildLot } from "./streets";
import { areasFor } from "./campus";
import { facility } from "./facilities";
import { drawFacility } from "./facilityModels";
import { logisticsDepot } from "./logistics";
import { solarSites, solarField } from "./solar";
import { isPlant, cloudSide } from "./industry";
import * as T from "three";
import { random, type Island, type Pt } from "./layout";

const cube = new T.BoxGeometry(1, 1, 1),
  ball = new T.DodecahedronGeometry(0.5),
  rock = new T.IcosahedronGeometry(0.5);
const pine = new T.ConeGeometry(0.5, 1, 7),
  drum = new T.CylinderGeometry(0.5, 0.5, 1, 14);
const paint = new T.MeshLambertMaterial({
  flatShading: true,
  vertexColors: true,
  side: T.DoubleSide,
});
const glassPalette = [
  "#326996",
  "#3b83a9",
  "#1c526e",
  "#68aabd",
  "#357b99",
  "#2a5477",
  "#6587aa",
];
const walls = ["#fff5dc", "#f2fbff", "#d2e1e6", "#e2eee8", "#fffef4"];
const trees = [
  "#198356",
  "#117356",
  "#0a654e",
  "#43a050",
  "#7aba49",
  "#248946",
];
const pi = Math.PI,
  cos = Math.cos,
  sin = Math.sin;
const color = new T.Color();

// Build a reusable skirt of branches. Alternating tips and notches keep
// daylight between the tiers when viewed from the beach.
function evergreenTier() {
  const points = [0, 0.5, 0, 0, -0.28, 0],
    indices: number[] = [];
  for (let j = 0; j < 16; j++) {
    const a = (j * pi) / 8;
    const radius = j % 2 ? 0.32 : 0.5 + 0.043 * sin(3 * a);
    points.push(
      cos(a) * radius,
      (j % 2 ? -0.27 : -0.43) + 0.065 * cos(5 * a),
      sin(a) * radius,
    );
    const b = 2 + j,
      c = 2 + ((j + 1) % 16);
    indices.push(0, c, b, 1, b, c);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  return g;
}
const boughs = evergreenTier();
// Assemble static faces once per island. One geometry per detail level.
export class Model {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  triangle(a: number[], b: number[], c: number[], col: string) {
    const k = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c);
    color.set(col);
    for (let i = 0; i < 3; i++) this.colors.push(color.r, color.g, color.b);
    this.indices.push(k, k + 1, k + 2);
  }
  solid(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    rot = 0,
  ) {
    const attr = g.attributes.position,
      ix = g.index,
      off = this.positions.length / 3,
      c = cos(rot),
      s = sin(rot);
    color.set(col);
    for (let i = 0; i < attr.count; i++) {
      const a = attr.getX(i) * w,
        b = attr.getZ(i) * d;
      this.positions.push(
        x + a * c + b * s,
        y + attr.getY(i) * h,
        z + b * c - a * s,
      );
      this.colors.push(color.r, color.g, color.b);
    }
    for (let i = 0; i < (ix?.count ?? attr.count); i++)
      this.indices.push(off + (ix ? ix.getX(i) : i));
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    rot = 0,
  ) {
    this.solid(cube, x, y, z, w, h, d, col, rot);
  }
  mesh(material: T.Material = paint) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }
}
export const ground = 0.38;
export function facing(i: Island) {
  const fixed: Record<string, number> = {
    NVDA: 0.54,
    MSFT: -0.54,
    AAPL: -0.32,
    META: 0.24,
    GOOG: -0.63,
    TSM: 0.7,
    "005930.KS": 0.34,
  };
  return fixed[i.company.id] ?? (random(i.seed + 23)() - 0.5) * 1.6;
}
export function turn([x, z]: Pt, angle: number): Pt {
  return [x * cos(angle) + z * sin(angle), z * cos(angle) - x * sin(angle)];
}
export function terrain(i: Island) {
  const m = new Model(),
    rand = random(i.seed);
  const arid = ["Energy", "Industry"].includes(i.company.sector);
  const grass = arid
    ? ["#aebe67", "#b9c36f", "#a6ba68"]
    : ["#77bb55", "#7abc57", "#80c255", "#7abe54"];
  const pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  const p = i.points.map(([x, z]) => [x / siteUnit(i), z / siteUnit(i)] as Pt);
  for (let k = 0; k < p.length; k++) {
    const a = p[k],
      b = p[(k + 1) % p.length];
    const scale = (v: Pt, r: number, y: number) => [v[0] * r, y, v[1] * r];
    const band = (r: number, u: number, h: number, y: number, col: string) => {
      const q = scale(a, r, h),
        t = scale(b, r, h),
        v = scale(a, u, y),
        w = scale(b, u, y);
      m.triangle(t, q, v, col);
      m.triangle(t, v, w, col);
    };
    band(1, 0.989, 0.01, 0.09, "#ffe29e");
    band(0.989, 0.933, 0.09, 0.135, "#ffe6ac");
    band(
      0.933,
      0.902,
      0.135,
      0.315,
      pick(["#bc9762", "#b59969", "#d2ae70", "#a18c65"]),
    );
    band(0.902, 0.88, 0.315, ground, pick(grass));
    band(0.88, 0.63, ground, ground, grass[1]);
    m.triangle(
      scale(a, 0.63, ground),
      [0, ground, 0],
      scale(b, 0.63, ground),
      arid ? "#b9c76c" : "#80bf54",
    );
  }
  // Underwater shelf dissolves into the surrounding ocean.
  const coast = new Model();
  p.forEach((a, k) => {
    const b = p[(k + 1) % p.length];
    const edge = (v: Pt, r: number, y: number) => [v[0] * r, y, v[1] * r];
    coast.triangle(
      edge(a, 1, 0.006),
      edge(a, 1.27, 0.004),
      edge(b, 1.27, 0.004),
      "#ffffff",
    );
    coast.triangle(
      edge(b, 1.27, 0.004),
      edge(b, 1, 0.006),
      edge(a, 1, 0.006),
      "#ffffff",
    );
  });
  const surf = coast.mesh(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying float edge; void main(){edge=(position.y-.004)*500.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying float edge; void main(){float t=clamp(edge,0.,1.);gl_FragColor=vec4(mix(vec3(.06,.85,.82),vec3(.59,.98,.91),t*t),.82*t+.13*step(.94,t));}`,
    }),
  );
  surf.castShadow = false;
  surf.receiveShadow = false;
  const group = new T.Group();
  group.add(m.mesh(), surf);
  group.position.set(i.x, 0, i.z);
  group.scale.setScalar(siteUnit(i));
  return group;
}
// One draw call for the overview. Keep the coastline vertices identical to the close-up.
export function atlasModel(islands: Island[]) {
  const m = new Model();
  for (const i of islands) {
    const { x, z, r, points } = i;
    for (let j = 0; j < points.length; j++) {
      const a = points[j],
        b = points[(j + 1) % points.length];
      const vertex = ([u, v]: Pt, k: number) => [
        x + u * k,
        0.024 * k * r,
        z + v * k,
      ];
      const bright = ["Energy", "Materials", "Industry"].includes(
        i.company.sector,
      );
      m.triangle(
        vertex(b, 0.89),
        vertex(a, 0.89),
        [x, 0.033 * r, z],
        bright ? "#b2c766" : "#77c469",
      );
      m.triangle(vertex(b, 1), vertex(a, 1), vertex(a, 0.89), "#ffdd8b");
      m.triangle(vertex(b, 1), vertex(a, 0.89), vertex(b, 0.89), "#ffdd8b");
    }
    for (let k = -1; k <= 1; k++)
      for (let j = -1; j <= 1; j++) {
        const h = r * (k === 0 && j === 0 ? 0.53 : 0.26);
        m.box(
          x + j * r * 0.23,
          h / 2,
          z + k * r * 0.23,
          r * 0.19,
          h,
          r * 0.18,
          j === k ? "#467288" : "#f5f6ef",
        );
      }
  }
  const mesh = m.mesh();
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}
export function town(i: Island) {
  const m = new Model(),
    rand = random(i.seed);
  for (let k = -2; k <= 2; k++)
    for (let j = -2; j <= 2; j++) {
      const h = 0.35 + rand() * 1.77 * (1 - 0.23 * Math.hypot(j, k));
      m.box(
        j * 0.77,
        h * 0.5,
        k * 0.77,
        0.65,
        h,
        0.65,
        k % 2 ? "#3a7a93" : "#d1e9eb",
      );
      m.box(j * 0.77, h, k * 0.77, 0.64, 0.1, 0.64, "#fffae6");
    }
  const obj = m.mesh();
  obj.position.y = ground;
  obj.rotation.y = facing(i);
  return obj;
}

export const districts: Pt[] = [
  [-2.72, 0.25],
  [2.72, 0.25],
  [0, 3.1],
  [0, -0.8],
];
export function city(i: Island, hubs: number[][] = [], frozen = false) {
  const foliage = frozen ? ["#204553", "#265766", "#305866", "#87b3ba", "#c2e3ed"] : trees;
  const foothills = frozen
    ? ["#75899e", "#99b2c5", "#8097ad", "#c4dced", "#dbeaf7"]
    : ["#7c9276", "#728871", "#497b58", "#719a59", "#819783"];
  let start = 0,
    landmarkEnd = 0;
  const m = new Model(),
    rand = random(i.seed + 1),
    pick = (a: string[]) => a[Math.floor(rand() * a.length)];
  const id = i.company.id,
    sector = i.company.sector;
  const box = m.box.bind(m),
    solid = m.solid.bind(m);
  const flag = pick(["#e85c30", "#28a78a", "#2972ce", "#fdb332"]);
  const tree = (x: number, z: number, h: number) => {
    // Keep a clear sightline to the front walkways on team campuses.
    if (z > 1.7 && z < 3.3 && Math.abs(x) < 2.9 && teamFor(id).length)
      h = Math.min(h, 0.22);
    const col = pick(foliage);
    solid(drum, x, 0.19 * h, z, 0.12 * h, 0.38 * h, 0.12 * h, "#896538");
    if (rand() > 0.42) {
      // Vary crowns without consuming layout randomness or moving a trunk.
      const angle = x * 13 + z * 7;
      const width = h * (0.52 + 0.08 * sin(angle));
      solid(boughs, x, h * 0.46, z, width, 0.52 * h, width, "#185637", angle);
      solid(
        boughs,
        x,
        h * 0.63,
        z,
        width * 0.88,
        0.56 * h,
        width * 0.88,
        col,
        angle + 0.58,
      );
      solid(
        boughs,
        x,
        h * 0.84,
        z,
        width * 0.63,
        0.62 * h,
        width * 0.63,
        col,
        angle + 1.04,
      );
    } else {
      solid(
        rock,
        x - 0.092 * h,
        0.585 * h,
        z,
        h * 0.52,
        h * 0.64,
        h * 0.57,
        "#226741",
        z,
      );
      solid(
        rock,
        x + 0.108 * h,
        0.69 * h,
        z + 0.04 * h,
        h * 0.5,
        h * 0.56,
        h * 0.56,
        col,
        x,
      );
      solid(
        rock,
        x - 0.03 * h,
        0.838 * h,
        z - 0.06 * h,
        h * 0.48,
        h * 0.48,
        h * 0.47,
        col,
        z,
      );
    }
  };
  const tower = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    style = 0,
  ) => {
    const glass = pick(glassPalette),
      wall = pick(walls);
    // Spires, cylindrical glass towers and low terraced offices have different silhouettes.
    if (
      (id === "GOOG" && style === 2) ||
      (id === "META" && style === 1) ||
      (rand() < 0.14 && h > 1.2)
    ) {
      solid(drum, x, h / 2, z, w, h, d, glass);
      for (let j = 0.11; j < h; j += 0.144)
        solid(drum, x, j, z, w + 0.045, 0.028, d + 0.044, wall);
      solid(drum, x, h, z, w + 0.045, 0.065, d + 0.045, wall);
      solid(drum, x, h + 0.06, z, w * 0.76, 0.085, d * 0.75, "#72a9be");
      return;
    }
    box(x, h / 2, z, w, h, d, glass);
    const floors = Math.max(2, Math.floor(h / 0.144));
    for (let k = 0; k < floors; k++) {
      const y = ((k + 0.78) / floors) * h;
      box(
        x,
        y,
        z,
        w + 0.012,
        style === 1 ? 0.065 : 0.025,
        d + 0.012,
        style === 2 ? "#143f5e" : wall,
      );
    }
    for (let a of [-1, 1])
      for (let b of [-1, 1])
        box(x + w * a * 0.48, h * 0.5, z + d * b * 0.48, 0.038, h, 0.038, wall);
    if (style === 2)
      for (let a = -1; a <= 1; a++)
        box(x + a * w * 0.24, h * 0.5, z, 0.019, h, d + 0.014, "#c1e3ed");
    box(x, h + 0.026, z, w + 0.025, 0.058, d + 0.025, wall);
    box(x, h + 0.06, z, w * 0.78, 0.018, d * 0.78, "#9cacb5");
    box(x - 0.02, h + 0.106, z, w * 0.4, 0.08, d * 0.43, "#e5eff0");
    if (h > 1.9) {
      box(x, h + 0.26, z, 0.018, 0.4, 0.018, "#ffffff");
      box(x, h + 0.45, z, 0.035, 0.04, 0.035, "#fc5635");
    }
  };
  function warehouse(x: number, z: number, w: number, d: number) {
    box(x, 0.22, z, w, 0.42, d, pick(walls));
    box(x, 0.435, z, w + 0.04, 0.06, d + 0.04, flag);
    for (let u = -1; u <= 1; u++) {
      box(
        x + w * u * 0.29,
        0.14,
        z + d * 0.505,
        w * 0.19,
        0.22,
        0.02,
        "#45637a",
      );
      box(x + w * u * 0.29, 0.482, z, w * 0.19, 0.03, d * 0.77, "#447597");
    }
  }
  function turbine(x: number, z: number) {
    solid(drum, x, 0.55, z, 0.058, 1.1, 0.058, "#f5ffff");
    hubs.push([x, z]);
    solid(ball, x, 1.1, z + 0.02, 0.12, 0.12, 0.12, "#f8ffff");
  }
  const gallery = campusPlan(i);
  const expanded = gallery.coords.length > lots.length;
  // Terraced foothills, trees and outlying reefs.
  const angle = rand() * 1.5 - 2.32;
  for (let j = 0; j < 10; j++) {
    const t = angle + (rand() - 0.5) * 1.12,
      x = cos(t) * 3.36,
      z = sin(t) * 3.36;
    if (z > -2.84) continue;
    const h = 0.47 + rand() ** 1.6 * 1.35,
      w = 0.75 + rand() * 0.88;
    solid(
      rock,
      x,
      0.04,
      z,
      w,
      h * 1.7,
      w,
      pick(foothills),
      t,
    );
    if (h > 1.38)
      solid(rock, x, 0.61 * h, z, w * 0.35, h * 0.58, w * 0.36, "#fafcf1", t);
  }
  for (let j = 0; j < 198; j++) {
    const t = rand() * 2 * pi,
      r = 2.69 + rand() * ((i.siteRadius ?? 5) * 0.91 - 2.69),
      x = cos(t) * r,
      z = sin(t) * r;
    const p =
      i.points[
        Math.round(((t - facing(i) + pi * 2) / (2 * pi)) * i.points.length) %
          i.points.length
      ];
    if (
      (expanded &&
        Math.abs(x) > 2.4 &&
        Math.abs(x) < gallery.inner + gallery.columns * gallery.pitch + 0.33 &&
        Math.abs(z) < 2.1) ||
      (Math.abs(x) < 2.84 && Math.abs(z) < 2.7) ||
      (Math.hypot(...p) / siteUnit(i)) * 0.825 < r ||
      (x < -2.5 && x > -3.4 && z > -0.3 && z < 1.6) ||
      (z > 1.91 && z < 3.95 && Math.abs(x) < 3.25) ||
      Math.abs(x) < 0.36 ||
      Math.abs(z) < 0.26
    )
      continue;
    if (j % 8 === 0) solid(rock, x, 0.06, z, 0.33, 0.29, 0.37, "#95a48c", t);
    else tree(x, z, 0.3 + rand() * 0.57);
  }
  for (let j = 0; j < 18; j++) {
    const [a, b] = turn(
      i.points[Math.floor(rand() * i.points.length)],
      -facing(i),
    );
    const r = (1 / siteUnit(i)) * (1 + rand() * 0.18),
      h = 0.09 + rand() * 0.19;
    solid(rock, a * r, -0.38, b * r, h * 1.7, h * 1.3, h * 1.4, "#97a19b", j);
  }
  // A pedestrian ring outside the vehicle lanes, with links to the studios.
  for (const side of [-1, 1]) {
    box(side * 2.59, 0.018, 0, 0.4, 0.039, 5.2, "#eee4ca");
    box(0, 0.019, side * 2.43, 5.57, 0.039, 0.36, "#eee4ca");
    // Mark crossings and provide a central pedestrian access to each gallery.
    for (const z of [-1.4, 0.38, 1.4]) {
      for (let lane = -2; lane <= 2; lane++)
        box(side * 2.28, 0.053, z + lane * 0.075, 0.2, 0.006, 0.034, "#fbf6dd");
    }
    if (expanded && (side === 1 || gallery.sides === 2)) {
      const { pitch, columns, rows, inner, aisle } = gallery;
      const width = columns * pitch;
      const laneZ = rows % 2 === 0 ? 0 : -pitch / 2;
      box(
        side * (inner + width / 2),
        0.006,
        0,
        width + 0.06,
        0.02,
        pitch * rows + (rows > 1 ? aisle : 0) + 0.05,
        "#bbcdc5",
      );
      if (rows > 1) {
        box(
          side * ((inner + width + 2.75) / 2),
          0.018,
          laneZ,
          inner + width - 2.75,
          0.037,
          aisle,
          "#f9edce",
        );
        for (const sign of [-1, 1]) {
          const x = side * 2.85,
            z = laneZ + sign * 0.22;
          box(x, 0.15, z, 0.033, 0.25, 0.033, "#284956");
          box(x, 0.29, z, 0.083, 0.07, 0.083, "#fff2b8");
          box(x, 0.33, z, 0.091, 0.021, 0.091, "#284956");
        }
      }
    }
  }
  // A connected grid with light concrete sidewalks.
  box(0, 0.012, 0, 4.74, 0.028, 4.55, "#bfd1cb");
  for (const z of [-2.1, 0.38, 2.14]) {
    box(0, 0.034, z, 5.12, 0.018, 0.245, "#516371");
    for (let j = -12; j <= 12; j++)
      box(j * 0.2, 0.046, z, 0.105, 0.008, 0.014, "#fff9c8");
  }
  for (const x of [-2.28, -0.89, 0.89, 2.28]) {
    box(x, 0.035, 0, 0.22, 0.019, 4.41, "#516371");
    for (let j = -10; j <= 10; j++)
      box(x, 0.048, j * 0.2, 0.015, 0.008, 0.091, "#fff3c5");
  }
  for (let j = 0; j < 6; j++) {
    const x = rand() * 4.3 - 2.25,
      z = ".38";
    box(
      x,
      0.086,
      +z + 0.056,
      0.134,
      0.069,
      0.065,
      pick(["#f36542", "#ffda58", "#e8f8ff", "#377eb6"]),
    );
  }
  for (const x of [-1.07, 1.07])
    for (let j = 0; j < 8; j++) tree(x, -1.86 + j * 0.518, 0.31);
  const factory = isPlant(i);
  const height = sector === "Finance" ? 1.35 : 1;
  const space = ["SPCX", "BLUEORIGIN"].includes(id);
  if (space) {
    // A silver launch vehicle beside a lattice service tower and a pair of high bays.
    box(0, 0.08, -0.82, 1.68, 0.11, 1.95, "#99adba");
    solid(drum, 0.27, 0.16, -0.73, 0.94, 0.15, 0.94, "#465663");
    for (const dir of [-1, 1]) {
      for (const z of [-0.94, -0.52])
        box(-0.4 + dir * 0.19, 1.58, z, 0.065, 3.12, 0.065, "#324559");
    }
    for (let j = 0; j < 12; j++)
      box(
        -0.4,
        0.29 + j * 0.25,
        -0.73,
        0.46,
        0.065,
        0.51,
        j % 3 === 0 ? "#dc6a3c" : "#5c6877",
      );
    if (id !== "SPCX") box(-0.07, 2.18, -0.73, 0.71, 0.11, 0.69, "#e48535");
    for (const x of [-1.72, 1.72]) {
      box(x, 1, -0.91, 1, 2, 1.74, "#cddbe0");
      box(x, 1, -0.025, 0.74, 1.92, 0.03, "#263d52");
      box(x, 2.02, -0.91, 1.07, 0.06, 1.78, "#f9fafb");
      for (let j = 0; j < 5; j++)
        box(x, 2.08, -1.58 + j * 0.33, 0.83, 0.05, 0.18, "#7799a9");
    }
  } else if (id === "BMW.DE") {
    for (const x of [-0.395, 0.395])
      for (const z of [-1.28, -0.49]) {
        solid(drum, x, 1.43, z, 0.79, 2.56, 0.79, "#335a75");
        for (let j = 0; j < 21; j++)
          solid(
            drum,
            x,
            0.25 + j * 0.122,
            z,
            0.82,
            j === 10 ? 0.105 : 0.041,
            0.82,
            "#deecf2",
          );
        solid(drum, x, 2.75, z, 0.82, 0.12, 0.82, "#fefefe");
        solid(drum, x, 2.82, z, 0.49, 0.05, 0.49, "#547a9c");
      }
  } else if (id === "TSLA") {
    start = m.indices.length;
    box(0, 0.38, -0.87, 1.56, 0.71, 2.11, "#d0d4d5");
    box(0, 0.78, -0.87, 1.61, 0.12, 2.16, "#f6f5ef");
    box(0, 0.49, 0.2, 1.55, 0.34, 0.052, "#265674");
    for (let j = 0; j < 9; j++)
      for (const x of [-0.5, 0, 0.5])
        box(x, 0.86, -1.78 + j * 0.22, 0.46, 0.05, 0.18, "#37587b");
    for (const x of [-0.53, -0.2, 0.16, 0.51])
      box(x, 0.23, 0.223, 0.16, 0.36, 0.062, "#c43933");
    landmarkEnd = m.indices.length;
  } else if (id === "JPM") {
    for (let j = 0; j < 4; j++) {
      const w = 1.54 - j * 0.29;
      box(0, 0.53 + j * 0.86, -0.82, w, 0.87, 1.02, "#203f54");
      for (let k = -4; k <= 4; k++)
        box((k * w) / 9, 0.53 + j * 0.86, -0.82, 0.028, 0.87, 1.04, "#d9ad77");
      box(0, 0.96 + j * 0.86, -0.82, w + 0.04, 0.04, 1.055, "#edcd9a");
    }
  } else if (id === "TCEHY") {
    for (const x of [-0.51, 0.51]) {
      const h = x > 0 ? 2.5 : 3.18;
      box(x, h / 2, -0.83, 0.6, h, 0.98, "#347193");
      for (let k = 0; k < 6; k++)
        box(x - 0.25 + k * 0.1, h / 2, -0.83, 0.023, h, 1, "#a7dbec");
    }
    for (const y of [0.43, 1.37, 2.31])
      box(0, y, -0.83, 1.69, 0.25, 1.06, "#db9059");
  } else if (id === "INFY") {
    box(0, 0.38, -1.27, 1.6, 0.74, 0.73, "#f2e2c0");
    for (let j = -4; j <= 4; j++)
      solid(drum, j * 0.18, 0.36, -0.83, 0.095, 0.72, 0.095, "#faf6ec");
    box(0, 0.78, -1.14, 1.7, 0.12, 1.01, "#fff6ec");
    solid(ball, 0, 0.84, -1.12, 0.91, 0.83, 0.91, "#669ab4");
    for (const x of [-0.56, 0.56]) tree(x, -0.31, 0.49);
  } else if (id === "NVDA") {
    start = m.indices.length;
    for (const side of [-1, 1]) {
      const x = side * 0.74,
        z = -0.86,
        rot = side > 0 ? pi : 0;
      const tri = new T.CylinderGeometry(0.89, 0.89, 1, 3);
      solid(tri, x, 0.41, z, 1, 0.77, 1, "#254e60", rot);
      for (let j = 0; j < 4; j++)
        solid(
          tri,
          x,
          0.19 + j * 0.21,
          z,
          1.04,
          0.05,
          1.04,
          j === 2 ? "#98cd39" : "#f8fcfc",
          rot,
        );
      for (let j = 0; j < 3; j++) {
        const pt = (k: number) => [
          x + Math.sin(rot + (k * 2 * pi) / 3) * 1.05,
          0.89,
          z + Math.cos(rot + (k * 2 * pi) / 3) * 1.05,
        ];
        const u = pt(j),
          v = pt(j + 1);
        m.triangle(u, v, [x, 1.25, z], ["#d9edf1", "#ffffff", "#a9c3d4"][j]);
        m.triangle(
          u.map((v, k) => v * 0.43 + [x, 1.28, z][k] * 0.57),
          v.map((n, k) => n * 0.43 + [x, 1.28, z][k] * 0.57),
          [x, 1.28, z],
          "#6f9dac",
        );
      }
      tri.dispose();
    }
    landmarkEnd = m.indices.length;
  } else if (id === "AMZN") {
    start = m.indices.length;
    for (let j = -1; j <= 1; j++) {
      const size = j === 0 ? 1.18 : 0.82;
      solid(ball, j * 0.74, size * 0.47, -0.8, size, size, size, "#60b0ab");
      for (let k = -2; k <= 2; k++) {
        const r = size * Math.sqrt(1 - (k * 0.31) ** 2);
        solid(
          drum,
          j * 0.74,
          size * (0.47 + k * 0.155),
          -0.8,
          r,
          0.028,
          r,
          "#deeff3",
        );
      }
    }
    landmarkEnd = m.indices.length;
  } else if (id === "META") {
    box(0, 0.39, -0.85, 1.68, 0.74, 2, "#356179");
    box(0, 0.79, -0.85, 1.84, 0.09, 2.08, "#79b748");
    box(0, 0.85, -0.85, 0.22, 0.03, 2.04, "#ffe6ab");
    for (let j = 0; j < 12; j++)
      tree(j % 2 ? 0.47 : -0.47, -1.72 + Math.floor(j / 2) * 0.33, 0.44);
  } else if (id === "GOOG") {
    start = m.indices.length;
    box(0, 0.35, -0.85, 1.71, 0.68, 1.93, "#357283");
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const x = i * 0.64,
          z = -0.85 + j * 0.68;
        for (let k = 0; k < 4; k++) {
          const pt = (a: number) => [
            x + 0.48 * Math.cos(pi / 4 + (a * pi) / 2),
            0.7,
            z + 0.5 * Math.sin(pi / 4 + (a * pi) / 2),
          ];
          m.triangle(
            pt(k),
            pt(k + 1),
            [x, 1.19, z],
            ["#28628a", "#73b2c7", "#cbeced", "#488ca5"][k],
          );
        }
        box(x, 1.18, z, 0.13, 0.04, 0.13, "#fffbed");
      }
    landmarkEnd = m.indices.length;
  } else if (id === "MSFT") {
    for (const j of [-1, 1])
      for (const k of [-1, 1])
        tower(0.45 * j, -0.9 + 0.55 * k, 0.72, 0.83, 0.64);
  } else if (id === "AAPL") {
    start = m.indices.length;
    for (let j = 0; j < 48; j++) {
      const t = (j * pi) / 24,
        x = 0.79 * cos(t),
        z = -0.76 + 0.79 * sin(t);
      box(x, 0.32, z, 0.38, 0.57, 0.126, "#2e6078", -t);
      for (let k = 0; k < 5; k++)
        box(x, 0.18 + k * 0.122, z, 0.412, 0.03, 0.135, "#f2fcff", -t);
      box(x, 0.695, z, 0.315, 0.03, 0.115, "#54788c", -t);
    }
    for (let j = 0; j < 10; j++)
      tree(rand() * 0.64 - 0.32, -0.76 + rand() * 0.65 - 0.33, 0.4);
    landmarkEnd = m.indices.length;
  } else if (id === "CRM") {
    start = m.indices.length;
    tower(0, -0.85, 1.02, 1.05, 2.85);
    landmarkEnd = m.indices.length;
  } else if (factory) {
    warehouse(0, -0.56, 1.4, 1.38);
    for (let j = -1; j <= 1; j++)
      solid(drum, j * 0.47, 0.46, -1.63, 0.34, 0.91, 0.34, "#dce4ea");
    if (sector === "Energy") for (const x of [-2.45, 2.52]) turbine(x, -1.24);
  } else {
    tower(-0.31, -0.71, 0.675, 0.69, 2.05 + rand() * 1.4, 2);
    tower(0.42, -1.42, 0.53, 0.77, 1.36 + rand(), 1);
    tower(0.45, -0.39, 0.46, 0.66, 1 + rand() * 1.23);
    tower(-0.31, -1.58, 0.56, 0.6, 0.69 + rand() * 0.72);
  }
  const plots: [number, number][] = [];
  const rearPlots: [number, number][] = [];
  const addresses = plan(i);
  const tenants = new Map<number, number>();
  for (const [j, k] of addresses) tenants.set(k, j);
  const tenant = (lot: number) => tenants.get(lot);
  for (const dir of [-1, 1]) {
    const rear = m.indices.length;
    const rearPart = tenant(dir < 0 ? 3 : 4);
    const site =
      rearPart === undefined
        ? undefined
        : facility(id, areasFor(i.company)[rearPart]);
    if (space) {
      /* high bays above */
    } else if (dir === -1 && solarSites[id]) {
      solarField(m, id, true);
    } else if (id === "PLD" && dir === -1) {
      logisticsDepot(m, true, true);
    } else if (cloudSide(id) === dir) {
      warehouse(dir * 1.66, -0.88, 1, 1.81);
      for (let j = 0; j < 5; j++)
        for (let k of [-1, 1]) {
          const x = dir * 1.66 + k * 0.21,
            z = -1.56 + j * 0.34;
          box(x, 0.85, z, 0.36, 0.18, 0.29, "#dae7e8");
          solid(drum, x, 0.96, z, 0.22, 0.04, 0.22, "#46596b");
        }
    } else if (site) {
      drawFacility(m, site, dir);
    } else if (
      factory ||
      id === "005930.KS" ||
      id === "AAPL" ||
      id === "NVDA" ||
      sector === "Electronics"
    ) {
      warehouse(dir * 1.64, -0.65, 0.91, 1.42);
      for (let j = 0; j < 4; j++)
        box(
          dir * 1.68,
          0.18,
          -1.72 + j * 0.13,
          0.86,
          0.28,
          0.104,
          pick(["#d85e34", "#297c92", "#ffc847"]),
        );
    } else {
      for (let j = 0; j < 3; j++)
        tower(
          dir * (1.62 + rand() * 0.15),
          -1.56 + j * 0.744,
          0.6 + rand() * 0.2,
          0.52,
          height * (0.53 + rand() * 1.29),
          j,
        );
    }
    rearPlots.push([rear, m.indices.length]);
    const plot = m.indices.length;
    const k = dir < 0 ? 0 : 1;
    const j = tenant(k);
    if (j !== undefined) buildLot(m, i, k, j);
    else {
      tree(dir * 1.65, 1, 0.54);
      tree(dir * 1.43, 1.51, 0.39);
      box(dir * 1.6, 0.05, 1.26, 1, 0.04, 1.26, "#85c561");
    }
    plots.push([plot, m.indices.length]);
  }
  const park = m.indices.length;
  if (!factory) {
    const j = tenant(2);
    if (j !== undefined) buildLot(m, i, 2, j);
    else {
      box(0, 0.047, 1.24, 1.4, 0.04, 1.21, "#85c561");
      solid(drum, 0, 0.09, 1.24, 0.65, 0.1, 0.65, "#38cbe8");
    }
  }
  plots.push([park, m.indices.length]);
  if (id === "KEP") {
    // A transmission spur links the substation to the local distribution grid.
    for (const x of [-2.7, -1.56]) {
      for (const d of [-1, 1]) {
        box(x + d * 0.072, 0.52, -1.75, 0.035, 1.04, 0.05, "#547280");
        box(x, 0.69 + d * 0.21, -1.75, 0.53, 0.042, 0.052, "#36576b");
        for (const z of [-1, 1])
          box(
            x + z * 0.217,
            0.76 + d * 0.21,
            -1.75,
            0.048,
            0.11,
            0.054,
            "#87bfa8",
          );
      }
    }
    for (const dx of [-0.217, 0.217])
      for (const y of [0.605, 1.025])
        box(-2.13 + dx, y, -1.75, 1.14, 0.014, 0.014, "#243c4e");
  }
  // Wharf and breakwater.
  const end =
    Math.hypot(...i.points[Math.round(22 - (facing(i) * 44) / pi)]) /
    siteUnit(i);
  box(0, 0.026, 2.96, 0.32, 0.036, 1.64, "#d2c595");
  box(0, -0.132, (end + 4.9) / 2, 0.41, 0.078, end - 2.42, "#b67c4a");
  box(0.16, -0.12, end + 1, 0.95, 0.11, 0.36, "#c69560");
  for (let j = 0; j < 4; j++)
    box(-0.16 + j * 0.2, -0.025, end + 1, 0.087, 0.12, 0.096, "#805841");
  // Offshore wind farm. The lighthouse belongs to Alphabet alone.
  if (
    tenants.has(8) ||
    ["MSFT", "TSM", "005930.KS"].includes(id) ||
    sector === "Energy"
  ) {
    turbine(-2.94, 1.15);
    turbine(-2.94, 0.17);
  }
  // A timber promenade connects the garden and the wharf.
  box(0, 0.034, 3.05, 1.17, 0.067, 1.12, "#a9744a");
  for (const dir of [-1, 1]) {
    box(0.57 * dir, 0.135, 3.05, 0.043, 0.118, 1.14, "#fff1d0");
    for (const z of [2.52, 3.58])
      box(0.57 * dir, 0.15, z, 0.075, 0.21, 0.075, "#694333");
  }
  for (let a = -4; a <= 4; a++)
    box(0, 0.074, 3.05 + a * 0.12, 1.15, 0.018, 0.112, "#e7b980");
  for (const k of [6, 7]) {
    const j = tenant(k);
    if (j !== undefined) buildLot(m, i, k, j);
  }
  // Timber work terraces just off the public waterfront path.
  for (const side of [-1, 1]) {
    const x = side * 1.98;
    box(x, 0.016, 3.09, 0.79, 0.036, 1.07, "#9c7351");
    for (let k = 0; k < 10; k++)
      box(x, 0.038, 2.61 + k * 0.106, 0.78, 0.013, 0.099, "#e4c8a0");
    for (const offset of [-0.35, 0.35]) {
      box(x + offset, 0.116, 3.58, 0.068, 0.16, 0.064, "#76593e");
      box(x + offset, 0.203, 3.58, 0.073, 0.024, 0.076, "#fff5cc");
    }
    box(x, 0.158, 3.58, 0.7, 0.039, 0.046, "#f5eddd");
    const planter = x + side * 0.46;
    box(planter, 0.08, 3.03, 0.14, 0.14, 0.75, "#eef4e9");
    for (let j = -2; j <= 2; j++)
      solid(
        ball,
        planter,
        0.176,
        3.03 + j * 0.144,
        0.18,
        0.16,
        0.17,
        j % 2 ? "#38866d" : "#6fae63",
      );
  }
  // Low residential buildings and terraces near the harbour.
  for (let side of [-1, 1])
    for (let k = 0; k < 3; k++) {
      if (tenant(side < 0 ? 6 : 7) !== undefined) continue;
      const x = side * (0.79 + k * 0.257),
        z = 2.82 + 0.18 * rand();
      if (Math.hypot(x, z) > 3.52) continue;
      const h = 0.11 + rand() * 0.19;
      box(x, h / 2, z, 0.217, h, 0.3, pick(walls));
      solid(
        pine,
        x,
        h + 0.05,
        z,
        0.343,
        0.15,
        0.43,
        pick(["#d25335", "#f38753", "#487697"]),
        pi / 4,
      );
    }
  // Low exhibition platforms share the city mesh. A detailed model
  // occupies its own platform when the visitor inspects a product.
  const galleryPlots: [number, number][] = [];
  for (const [part, k] of gallery.addresses) {
    if (k < lots.length) continue;
    const [x, z] = gallery.coords[k],
      d = gallery.pitch;
    const label = areasFor(i.company)[part];
    const digital =
      /software|cloud|platform|AI|app|studio|services|os$|web/i.test(label);
    const hardware =
      /chip|phone|car|model|power|battery|device|watch|mac|ipad/i.test(label);
    const trim = hardware ? "#e59a40" : digital ? "#329e90" : "#3986ac";
    box(x, 0.018, z, d * 0.93, 0.038, d * 0.93, "#e3ebe2");
    box(x, 0.044, z, d * 0.84, 0.02, d * 0.8, trim);
    box(x, 0.06, z, d * 0.68, 0.018, d * 0.64, "#f5f4e8");
    const startIndex = m.indices.length;
    const height = d * (hardware ? 0.24 : digital ? 0.36 : 0.31);
    box(x, 0.07 + height / 2, z, d * 0.57, height, d * 0.52, "#28627a");
    box(x, 0.07 + height, z, d * 0.66, d * 0.06, d * 0.61, "#fbfaf3");
    if (hardware) {
      for (const side of [-1, 1])
        box(
          x + side * d * 0.14,
          0.07 + height * 0.45,
          z + 0.266 * d,
          d * 0.18,
          height * 0.86,
          0.015,
          "#c8d5da",
        );
    } else {
      box(
        x,
        0.075 + height,
        z,
        d * 0.43,
        d * 0.1,
        d * 0.32,
        digital ? "#4d96a4" : "#bdcfd6",
      );
      box(
        x,
        0.07 + height * 0.5,
        z + d * 0.26,
        d * 0.54,
        d * 0.06,
        0.012,
        "#9ae2ec",
      );
    }
    galleryPlots.push([startIndex, m.indices.length]);
  }
  const object = m.mesh();
  object.userData.plots = [...plots, ...rearPlots, ...galleryPlots];
  if (landmarkEnd > start) object.userData.landmark = [start, landmarkEnd];
  object.position.y = ground;
  object.rotation.y = facing(i);
  return object;
}
