import * as T from "three";
import { Model } from "../terrain";
import { riderScale as unit } from "./mapWater";
import type { Ride } from "./ride";

import { kickers } from "./polar";
type Ramp = (typeof kickers)[number];
const along = (a: Ramp, x: number, z: number) =>
  (x - a.x) * a.dx + (z - a.z) * a.dz;
const across = (a: Ramp, x: number, z: number) =>
  (x - a.x) * a.dz - (z - a.z) * a.dx;
export const slope = (a: Ramp) => (a.height + 0.25) / a.length;
const deck = (a: Ramp, d: number) => a.height + slope(a) * d;

export function rampAt(x: number, z: number, approach = 0) {
  if (z > -409 || x < -37 || x > -20) return;
  for (const a of kickers) {
    const d = along(a, x, z);
    if (
      d <= 0 &&
      d >= -a.length - approach &&
      Math.abs(across(a, x, z)) <= a.width / 2
    )
      return a;
  }
}

export function iceSurface(x: number, z: number, sea: number) {
  const a = rampAt(x, z);
  if (!a) return;
  const y = deck(a, along(a, x, z));
  if (y > sea) return { a, y };
}

// Called after the fixed step. Transfer the height above the moving sea
// into the same ballistic arc used for normal jumps, exactly once.
export function slide(
  r: Ride,
  x: number,
  z: number,
  sea: number,
  grounded: boolean,
) {
  const nx = r.x * unit,
    nz = r.z * unit;
  const from = rampAt(x, z),
    to = rampAt(nx, nz);
  if (!from && !to) return false;
  if (to) {
    const y = deck(to, along(to, nx, nz)) - sea;
    if (!from && y > 0.24 + r.air * unit) {
      // The high back and sides are solid. Deflect along the edge.
      const back = along(to, x, z) > 0;
      const sign = back ? 1 : Math.sign(across(to, x, z));
      const ux = back ? to.dx : to.dz * sign,
        uz = back ? to.dz : -to.dx * sign;
      const tangent =
        Math.sign(Math.sin(r.heading) * uz - Math.cos(r.heading) * ux) || 1;
      r.x = x / unit;
      r.z = z / unit;
      r.heading = Math.atan2(
        0.36 * ux + tangent * uz,
        0.36 * uz - tangent * ux,
      );
      r.speed = Math.min(5, r.speed);
      return false;
    }
    if (!grounded && r.vertical < 0 && r.air > 0 && y >= r.air * unit) {
      r.air = r.spin = r.vertical = 0;
      r.compression = 0.45;
    }
    if (!r.air && !r.recovery && y > 0) r.speed = Math.max(6, r.speed);
  }
  if (!from || !grounded || r.recovery || (to && !r.air)) return false;
  const lip = along(from, nx, nz) > 0;
  const lift = deck(from, Math.min(0, along(from, nx, nz))) - sea;
  if (lift <= 0 && !lip) return false;
  r.air = Math.max(0.01, r.air + lift / unit);
  if (lip || to) {
    const forward =
      Math.sin(r.heading) * from.dx + Math.cos(r.heading) * from.dz;
    r.vertical = Math.max(
      r.vertical,
      from.lift + Math.min(1, (r.speed - 8) * 0.12) + r.charge * 0.9,
    );
    if (lip && forward > 0.65)
      r.speed = Math.min(r.speed, from === kickers[2] ? 14 : 10);
    r.message = "Ice launch";
    r.notice = 0.85;
  } else r.vertical = 0;
  r.charge = r.spin = 0;
  r.grab = false;
  return true;
}

export function iceRamps() {
  const m = new Model();
  for (const a of kickers) {
    const w = a.width / 2;
    function p(u: number, d: number, h = deck(a, d)) {
      return [a.x + d * a.dx + u * a.dz, h, a.z + d * a.dz - u * a.dx];
    }
    function quad(
      v: number[],
      b: number[],
      c: number[],
      e: number[],
      color: string,
      shade = color,
    ) {
      m.triangle(v, b, c, color);
      m.triangle(v, c, e, shade);
    }
    const l = -a.length;
    quad(p(-w, l), p(w, l), p(w, 0), p(-w, 0), "#80dbe9", "#99e9f5");
    // Raise the frost edging and arrows slightly above the ice.
    const edge = (u: number, d: number) => p(u, d, deck(a, d) + 0.006);
    for (const s of [-1, 1]) {
      const u = s * w;
      quad(
        p(u, l, -0.32),
        p(u, 0, a.height - 0.15),
        p(u, 0, -0.65),
        p(u, l, -0.65),
        "#289ec7",
        "#196fa3",
      );
      quad(
        p(u, l),
        p(u, 0),
        p(u, 0, a.height - 0.15),
        p(u, l, -0.32),
        "#efffff",
        "#abe6ff",
      );
      quad(
        edge(u, l),
        edge(u - s * 0.12, l),
        edge(u - s * 0.12, 0),
        edge(u, 0),
        "#ffffff",
      );
      for (const d of [-0.76, -1.52, -2.28]) {
        const t = (v: number, b: number) => p(v, b, deck(a, b) + 0.009);
        quad(
          t(0, d - 0.095),
          t(s * 0.64 * w, d - 0.435),
          t(s * 0.64 * w, d - 0.57),
          t(0, d - 0.23),
          "#1573a0",
        );
        quad(
          t(0, d + 0.055),
          t(s * 0.64 * w, d - 0.285),
          t(s * 0.64 * w, d - 0.435),
          t(0, d - 0.095),
          "#ffce43",
        );
      }
    }
    quad(
      p(-w, 0, a.height - 0.13),
      p(w, 0, a.height - 0.13),
      p(w, 0, -0.66),
      p(-w, 0, -0.66),
      "#55b6de",
      "#297ea6",
    );
    quad(
      p(-w, 0),
      p(w, 0),
      p(w, 0, a.height - 0.13),
      p(-w, 0, a.height - 0.13),
      "#eaffff",
    );
  }
  const mesh = m.mesh(
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.43,
      flatShading: true,
    }),
  );
  mesh.name = "Snowline ice jumps";
  return mesh;
}
