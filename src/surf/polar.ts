import { dens } from "./denSites";
import { MathUtils } from "three";

// A single shelf extending west from ExxonMobil. Use identical horizontal
// and vertical limits for the camera, ice field, water and beach shaders.
export const thaw = 570,
  west = -235,
  east = -25;
export const frostGLSL = `float polarWeight(vec2 p){
  vec3 edge=vec3(-p.y-${thaw}.0,p.x-(${west}.0),${east}.0-p.x);
  return smoothstep(0.,5.,min(edge.x,min(edge.y,edge.z)));
}`;
export function polarWeight(x: number, z: number) {
  return MathUtils.smoothstep(Math.min(-z - thaw, x - west, east - x), 0, 5);
}

export type RampStyle =
  "ice" | "bamboo" | "stone" | "neon" | "rocket" | "wreck";

export interface Ramp {
  id: string;
  name: string;
  style: RampStyle;
  x: number;
  z: number;
  dx: number;
  dz: number;
  run: number;
  width: number;
  length: number;
  height: number;
  lift: number;
}

// Positions are the lips, in surf coordinates. Reserve the last 14 units
// after each lip for the landing and give every run its own entrance.
const wrecks: Ramp[] = dens.map((site, index) => ({
  name: ["Dawn Wreck", "Drift Wreck", "Dusk Wreck", "Storm Wreck"][index],
  x: site.x + 16,
  z: site.z + 5,
  id: "wreck-" + index,
  style: "wreck",
  dx: -1,
  dz: 0,
  run: 40,
  width: 3.6,
  length: 4.6,
  height: 1.2,
  lift: 8.5,
}));

export const kickers: Ramp[] = [
  {
    id: "snowline",
    name: "Glacier Pass",
    style: "ice",
    run: 40,
    x: -45,
    z: -598,
    dx: 1,
    dz: 0,
    length: 3.3,
    height: 0.83,
    width: 2.45,
    lift: 6.4,
  },
  {
    id: "blue-ice",
    name: "Blue Shelf",
    style: "ice",
    run: 40,
    x: -116,
    z: -576,
    dx: -1,
    dz: 0,
    length: 3.4,
    height: 1.06,
    width: 2.6,
    lift: 7.4,
  },
  {
    id: "west-ice",
    name: "Western Reach",
    style: "ice",
    run: 42,
    x: -205,
    z: -593,
    dx: -1,
    dz: 0,
    length: 4,
    height: 1.34,
    width: 4.3,
    lift: 9,
  },
  {
    id: "bamboo",
    name: "Lighthouse Cove",
    style: "bamboo",
    run: 40,
    x: -27,
    z: -35,
    dx: 0,
    dz: -1,
    length: 3.8,
    height: 0.85,
    width: 3.1,
    lift: 6.6,
  },
  {
    id: "palms",
    name: "Amazon Palms",
    style: "bamboo",
    run: 41,
    x: -284,
    z: -222,
    dx: -1,
    dz: 0,
    length: 4.1,
    height: 0.98,
    width: 3.4,
    lift: 7,
  },
  {
    id: "stone",
    name: "Apple Bluff",
    style: "stone",
    run: 40,
    x: 64,
    z: 12,
    dx: 0,
    dz: 1,
    length: 4.1,
    height: 1.12,
    width: 2.9,
    lift: 7.6,
  },
  {
    id: "basalt",
    name: "Tesla Ridge",
    style: "stone",
    run: 40,
    x: 208,
    z: -344,
    dx: 1,
    dz: 0,
    length: 4.3,
    height: 1.22,
    width: 3.2,
    lift: 8,
  },
  {
    id: "neon",
    name: "Pacific Glow",
    style: "neon",
    run: 43,
    x: 245,
    z: -38,
    dx: 0,
    dz: -1,
    length: 5,
    height: 1.41,
    width: 4.3,
    lift: 9.5,
  },
  {
    id: "pulse",
    name: "Deep Pulse",
    style: "neon",
    run: 43,
    x: -357,
    z: -390,
    dx: 1,
    dz: 0,
    length: 5.3,
    height: 1.54,
    width: 4.6,
    lift: 9.8,
  },
  {
    id: "rocket",
    name: "Starbase",
    style: "rocket",
    run: 43,
    x: 246,
    z: -206,
    dx: 1,
    dz: 0,
    length: 5.8,
    height: 1.75,
    width: 4.8,
    lift: 11.8,
  },
  ...wrecks,
];

export const rampStarts = kickers.map(
  ({ id, name, style, x, z, dx, dz, run }) => ({
    id,
    name,
    style,
    x: x - run * dx,
    z: z - run * dz,
    heading: Math.atan2(dx, dz),
  }),
);
export const iceStarts = rampStarts.filter((s) => s.style === "ice");

export function inRun(x: number, z: number, radius: number) {
  return kickers.some((a) => {
    const d = MathUtils.clamp((x - a.x) * a.dx + (z - a.z) * a.dz, -a.run, 14);
    return (
      Math.hypot(x - a.x - a.dx * d, z - a.z - a.dz * d) <
      radius + a.width / 2 + 1.25
    );
  });
}
