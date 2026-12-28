import type { Island } from "../layout";

// Stretch only center-to-center distances. Local coast polygons and campuses
// keep their scale, so all of the extra space becomes navigable water.
export const oceanSpacing = 1.25;

export function surfIslands(atlas: readonly Island[]): Island[] {
  return atlas.map((island) => ({
    ...island,
    x: island.x * oceanSpacing,
    z: island.z * oceanSpacing,
  }));
}
