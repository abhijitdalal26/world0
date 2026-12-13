import * as T from "three";
import type { Model } from "./terrain";

const tire = new T.CylinderGeometry(0.34, 0.34, 0.23, 20).rotateX(Math.PI / 2);
const rim = new T.CylinderGeometry(0.225, 0.225, 0.25, 16).rotateX(Math.PI / 2);
const cap = new T.CylinderGeometry(0.1, 0.1, 0.27, 10).rotateX(Math.PI / 2);
const ink = "#111d30",
  glass = "#1c394d",
  silver = "#bdcbd4";
export function carPaint(id: string, label: string, accent: string) {
  if (/Cybertruck|Cybercab|Robotaxi/i.test(label)) return silver;
  if (id === "TSLA") return "#fafcff";
  if (id === "RACE") return "#f43437";
  if (/mini cooper/i.test(label)) return "#137964";
  if (/mustang|corvette/i.test(label)) return "#e43827";
  return accent;
}
// Cross sections form a continuous cabin, sloping bonnet and wheel shoulders.
export function vehicle(m: Model, id: string, label: string, accent: string) {
  const paint = carPaint(id, label, accent),
    b = m.box.bind(m);
  const cab = /cybercab|robotaxi/i.test(label),
    angular = /cybertruck/i.test(label);
  const suv =
    /Model [XY]|suv|rav4|bronco|cr-v|tiguan|cruiser|tucson|ioniq 5|ev9|fortuner|explorer|santa fe|sorento|sportage|x[35]|patrol|wrangler|scorpio|thar/i.test(
      label,
    );
  const coupe = id === "RACE" || /Model S|mustang|911|corvette/i.test(label);
  const pickup = /f-150|pickup|ranger|silverado|sierra|ram 1500|hilux/i.test(
    label,
  );
  const bus = /transit|sprinter|id. buzz|vans/i.test(label);
  const length = cab ? 0.91 : pickup || angular ? 1.12 : 1;
  const h = bus ? 1.78 : suv || pickup ? 1.45 : coupe ? 1.09 : 1.26;
  const profile = angular
    ? [
        [-1.66, 0.84, 0.65],
        [-1.24, 0.99, 0.69],
        [0.03, 1.49, 0.69],
        [1.44, 0.83, 0.68],
        [1.67, 0.72, 0.61],
      ]
    : cab
      ? [
          [-1.59, 0.72, 0.56],
          [-1.22, 0.84, 0.68],
          [-0.37, 1.27, 0.71],
          [0.13, 1.26, 0.71],
          [1.22, 0.77, 0.69],
          [1.59, 0.63, 0.56],
        ]
      : [
          [-1.6, 0.76, 0.55],
          [-1.38, bus || suv ? h - 0.1 : 0.84, 0.66],
          [-0.84, pickup ? 0.85 : h - 0.08, 0.69],
          [-0.49, h, 0.7],
          [0.17, h, 0.7],
          [0.49, h - 0.07, 0.7],
          [1.02, bus ? 1.18 : 0.79, 0.66],
          [1.46, 0.72, 0.61],
          [1.62, 0.55, 0.5],
        ];
  const quad = (
    a: number[],
    b: number[],
    c: number[],
    d: number[],
    color: string,
  ) => {
    m.triangle(a, b, c, color);
    m.triangle(c, d, a, color);
  };
  const rings = profile.map(([x, roof, w]) => {
    const belt = Math.min(roof - 0.01, suv ? 0.89 : 0.78);
    return [
      [0.26, w * 0.87],
      [0.43, w],
      [belt, w],
      [roof, w * 0.76],
      [roof, -w * 0.76],
      [belt, -w],
      [0.43, -w],
      [0.26, -w * 0.87],
    ].map(([y, z]) => [length * x, y, z]);
  });
  for (let j = 1; j < rings.length; j++) {
    const p = rings[j - 1],
      q = rings[j];
    const high = profile[j - 1][1] > 0.92 || profile[j][1] > 0.92;
    for (let k = 0; k < 8; k++) {
      const next = (k + 1) % 8;
      const face =
        k === 7
          ? ink
          : high && k >= 2 && k <= 4
            ? k === 3 && ((angular && j === 2) || (cab && j === 2) || bus)
              ? paint
              : k === 3
                ? glass
                : ink
            : paint;
      quad(p[k], p[next], q[next], q[k], face);
    }
  }
  for (const ring of [rings[0], rings[rings.length - 1]])
    for (let j = 1; j < 7; j++)
      m.triangle(ring[0], ring[j], ring[j + 1], paint);
  for (const s of [-1, 1]) {
    const front = profile.at(-1)![0] * length,
      rear = profile[0][0] * length;
    b(
      front,
      0.46,
      s * 0.325,
      0.038,
      0.065,
      cab || angular ? 0.63 : 0.29,
      "#dffaff",
    );
    b(rear, 0.61, s * 0.32, 0.041, 0.073, 0.46, "#ff473e");
    b(0, 0.32, s * 0.667, 1.49, 0.085, 0.04, ink);
    if (!cab && !angular) {
      b(-0.09, (0.81 + h) / 2, s * 0.628, 0.065, h - 0.8, 0.065, ink);
      b(0.42, 0.85, s * 0.735, 0.183, 0.085, 0.13, paint);
    }
    for (const x of [-1.05, 1.05]) {
      const u = x * length,
        z = s * 0.66;
      m.solid(tire, u, 0.35, z, 1, 1, 1, ink);
      m.solid(rim, u, 0.35, z, 1, 1, 1, cab ? "#8698a5" : "#c4d2d5");
      m.solid(cap, u, 0.35, z, 1, 1, 1, ink);
    }
  }
}
