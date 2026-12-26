import type { Scene } from "three";
import { createAmbientBoats } from "./ambientBoats";
import { createAmbientRiders } from "./ambientRiders";
import { createAmbientSky } from "./ambientSky";
import {
  ambientBudget,
  createPosePool,
  planAmbientRoutes,
  type AmbientIsland,
  type BarrelSite,
} from "./ambientRoutes";

// One local population for the surf-mode scene. The map preview, scoring,
// controls and physics never read from it. No texture fetch or timer is needed.
export function createAmbientCoast(
  scene: Scene,
  islands: readonly AmbientIsland[],
  site: BarrelSite,
) {
  let budget = 0,
    closed = false;
  let routes: ReturnType<typeof planAmbientRoutes> | undefined;
  function layers(capacity: number) {
    if (!capacity) return [];
    routes ??= planAmbientRoutes(islands, site);
    return [
      {
        pool: createPosePool(routes, "boat", capacity),
        render: createAmbientBoats(scene, capacity),
      },
      {
        pool: createPosePool(routes, "rider", capacity),
        render: createAmbientRiders(scene, capacity),
      },
      {
        pool: createPosePool(routes, "sky", capacity),
        render: createAmbientSky(scene, capacity),
      },
    ];
  }
  let active: ReturnType<typeof layers> = [];
  const clear = () => {
    for (const layer of active) layer.render.dispose();
    active = [];
  };
  return {
    resize(width: number, height: number, coarse: boolean, reduced: boolean) {
      if (closed) return;
      const size = ambientBudget(width, height, coarse, reduced);
      if (size === budget) return;
      clear();
      budget = size;
      active = layers(size);
    },
    update(
      x: number,
      z: number,
      time: number,
      gate: { x: number; z: number } | undefined,
      snap: boolean,
      heading: number,
    ) {
      for (const layer of active) {
        layer.pool.update(x, z, time, budget, gate, snap, heading);
        layer.render.update(layer.pool.poses, time);
      }
    },
    dispose() {
      closed = true;
      clear();
    },
  };
}
