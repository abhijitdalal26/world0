import * as T from "three";
import { Model } from "./terrain";
type Site = {
  label: string;
  kind: "Floating wind" | "Offshore wind" | "Onshore wind" | "Turbine supply";
  note: string;
  url: string;
};
export const wind: Record<string, Site> = {
  EQNR: {
    label: "Offshore wind power",
    kind: "Floating wind",
    note: "Equinor’s Hywind Tampen supplies offshore platforms in the North Sea. Floating foundations let the turbines work in deep water.",
    url: "https://www.equinor.com/energy/hywind-tampen",
  },
  "IBE.MC": {
    label: "Offshore wind",
    kind: "Offshore wind",
    note: "At Iberdrola’s Wikinger wind farm in Germany, steel lattice foundations called jackets support the turbines above the water.",
    url: "https://www.iberdrola.com/about-us/power/offshore-wind-energy/offshore-wind-turbines-foundations",
  },
  NEE: {
    label: "Wind power",
    kind: "Onshore wind",
    note: "NextEra Energy Resources works with landowners to find sites for turbines and plan access roads across their properties.",
    url: "https://www.nexteraenergyresources.com/content/dam/neer/us/en/pdf/NEER-2021-Our-Wind-Energy-Business.pdf#page=3",
  },
  GEV: {
    label: "Wind turbines",
    kind: "Turbine supply",
    note: "GE Vernova makes blades and nacelles in India. The nacelle is the housing on top of the tower behind the rotor.",
    url: "https://www.gevernova.com/regions/asia/in",
  },
  "ENR.F": {
    label: "Wind power",
    kind: "Turbine supply",
    note: "Siemens Gamesa, part of Siemens Energy, announced plans to manufacture blades in Hull for ScottishPower’s East Anglia TWO offshore project.",
    url: "https://assets.siemens-energy.com/dam/ebf9a05b-c09d-473a-83d7-b22501331cfe/siemens-gamesa-press-release-ScottishPower-offshore-east-anglia-two-deal-november-2024-pdf_Original%20file.pdf#page=1",
  },
};
export function windSite(id: string, label: string) {
  const s = wind[id];
  return s && s.label === label ? s : undefined;
}
const tower = new T.CylinderGeometry(0.045, 0.083, 1, 14),
  hub = new T.SphereGeometry(0.09, 14, 8);
const white = "#f8fcff",
  yellow = "#ffad15";
function blade(
  m: Model,
  x: number,
  y: number,
  z: number,
  a: number,
  l: number,
) {
  const pt = (u: number, v: number) => [
    x + l * (u * Math.cos(a) - v * Math.sin(a)),
    y + l * (v * Math.cos(a) + u * Math.sin(a)),
    z,
  ];
  const root = pt(-0.024, 0),
    shoulder = pt(-0.08, 0.24),
    tip = pt(-0.035, 1),
    edge = pt(0.052, 0.2);
  m.triangle(root, shoulder, edge, white);
  m.triangle(pt(-0.03, 0.24), tip, edge, white);
  m.triangle(shoulder, tip, pt(-0.03, 0.24), "#c3ddeb");
}
export function windModel(m: Model, site: Site) {
  const supply = site.kind === "Turbine supply",
    ocean = site.kind === "Floating wind" || site.kind === "Offshore wind";
  const b = m.box.bind(m);
  b(
    0,
    0.06,
    0,
    3.36,
    0.12,
    2.4,
    supply ? "#778894" : ocean ? "#1889b5" : "#87bd55",
  );
  if (ocean)
    for (let i = 0; i < 21; i++)
      b(
        1.42 * Math.sin(i * 46),
        0.125,
        1.06 * Math.cos(i * 18),
        0.16,
        0.012,
        0.04,
        "#82e5ea",
      );
  if (supply) {
    for (let j = 0; j < 3; j++) {
      const z = 0.38 + j * 0.31;
      for (const x of [-0.88, 0.55]) b(x, 0.22, z, 0.1, 0.19, 0.28, yellow);
      // Blade racks in the foreground.
      b(-0.17, 0.35, z, 1.58, 0.09, 0.14, white);
      m.triangle([0.6, 0.31, z], [0.6, 0.4, z], [1.53, 0.35, z], white);
    }
    b(1.08, 0.35, -0.58, 0.76, 0.45, 0.69, white);
    for (let j = 0; j < 5; j++)
      b(0.82 + j * 0.13, 0.36, -0.23, 0.05, 0.24, 0.02, "#245776");
  } else if (!ocean) {
    b(0, 0.125, -0.5, 2.7, 0.015, 0.19, "#ebdaac");
    b(0, 0.125, 0.34, 0.2, 0.015, 1.72, "#ebdaac");
  }
  const rotors: T.Mesh[] = [];
  for (const [x, z, s] of supply
    ? [[-0.48, -0.52, 1.23]]
    : [
        [-1, -0.5, 0.85],
        [1, -0.5, 0.85],
        [0, 0.58, 0.95],
      ]) {
    const y = 0.14 + 1.42 * s;
    m.solid(tower, x, (y + 0.14) / 2, z, s, y - 0.14, s, white);
    m.solid(hub, x, y, z + 0.17, s, s, s, white);
    b(x, y, z - 0.054, 0.18 * s, 0.155 * s, 0.38, white);
    if (site.kind === "Floating wind") {
      b(x, 0.22, z, 0.28, 0.24, 0.28, yellow);
      b(x, 0.32, z, 0.33, 0.04, 0.33, "#27394f");
    } else if (ocean) {
      for (const k of [-1, 1]) {
        b(x + k * 0.12, 0.298, z, 0.04, 0.36, 0.19, yellow);
        m.triangle(
          [x + k * 0.14, 0.13, z + 0.1],
          [x + k * 0.09, 0.13, z + 0.1],
          [x - k * 0.12, 0.47, z + 0.1],
          yellow,
        );
      }
      b(x, 0.48, z, 0.34, 0.045, 0.29, yellow);
    }
    const r = new Model();
    for (let j = 0; j < 3; j++)
      blade(r, 0, 0, 0, (j * 2 * Math.PI) / 3, 0.98 * s);
    const rotor = r.mesh();
    rotor.name = "Wind rotor";
    rotor.position.set(x, y, z + 0.17);
    rotors.push(rotor);
  }
  return rotors;
}
