import { MathUtils } from "three";

// Coordinates in the expanded surfing map. South of the ice shelf
// the original climate and coast materials remain unchanged.
export const snowline = { x: -23, z: -412, heading: Math.PI };
export const thaw = 322,
  frozen = 362;
export const frostGLSL = `float polarWeight(float z){return smoothstep(${thaw}.0,${frozen}.0,-z);}`;

export function polarWeight(z: number) {
  return MathUtils.smoothstep(-z, thaw, frozen);
}

// Coordinates mark the lip. The first two form a northbound line, the
// third runs west along the glacier with room for a longer flight.
export const kickers = [
  {
    x: -23,
    z: -418.6,
    dx: 0,
    dz: -1,
    length: 3.3,
    height: 0.83,
    width: 2.45,
    lift: 6.4,
  },
  {
    x: -23,
    z: -427.8,
    dx: 0,
    dz: -1,
    length: 3.4,
    height: 1.06,
    width: 2.6,
    lift: 7.4,
  },
  {
    x: -34,
    z: -434.05,
    dx: -1,
    dz: 0,
    length: 4,
    height: 1.34,
    width: 4.3,
    lift: 9,
  },
];
