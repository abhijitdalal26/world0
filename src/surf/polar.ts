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
