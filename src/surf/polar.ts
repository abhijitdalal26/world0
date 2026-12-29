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

// Each lip has its own straight approach and open landing zone.
export const kickers = [
  {
    id: "snowline",
    name: "Glacier Pass",
    run: 20,
    x: -36.5,
    z: -593.5,
    dx: 0,
    dz: -1,
    length: 3.3,
    height: 0.83,
    width: 2.45,
    lift: 6.4,
  },
  {
    id: "blue-ice",
    name: "Blue Shelf",
    run: 25,
    x: -116,
    z: -592,
    dx: 1,
    dz: 0,
    length: 3.4,
    height: 1.06,
    width: 2.6,
    lift: 7.4,
  },
  {
    id: "west-ice",
    name: "Western Reach",
    run: 29,
    x: -205,
    z: -578,
    dx: -1,
    dz: 0,
    length: 4,
    height: 1.34,
    width: 4.3,
    lift: 9,
  },
];

export const iceStarts = kickers.map(({ id, name, x, z, dx, dz, run }) => ({
  id,
  name,
  x: x - run * dx,
  z: z - run * dz,
  heading: Math.atan2(dx, dz),
}));
export function inRun(x: number, z: number, radius: number) {
  return kickers.some((a) => {
    const d = MathUtils.clamp((x - a.x) * a.dx + (z - a.z) * a.dz, -a.run, 14);
    return (
      Math.hypot(x - a.x - a.dx * d, z - a.z - a.dz * d) <
      radius + a.width / 2 + 1.25
    );
  });
}
