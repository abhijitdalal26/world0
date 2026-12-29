import * as T from "three";
import { siteUnit, type Island } from "../layout";

// The atlas scales each campus separately. A pedestrian's shoulders fit
// inside one lane of a 0.22-wide road in the campus's local coordinates.
export const pedestrianScale = (island: Island) =>
  Math.min(0.19, siteUnit(island) * 0.108);

// The sand runs from 0.933 to 1 in the terrain's radial bands. Fade
// across its inner edge so retracing the same path reverses the motion.
export function beachCarry(fraction: number) {
  return T.MathUtils.smoothstep(fraction, 0.933, 0.962);
}

export function streetWalk(
  building: (i: Island) => T.Object3D | undefined,
  obstacles?: (i: Island) => T.Object3D | undefined,
) {
  const ray = new T.Raycaster();
  const hits: T.Intersection[] = [];
  const down = new T.Vector3(0, -1, 0);
  const origin = new T.Vector3(),
    dir = new T.Vector3();
  function first(
    object: T.Object3D,
    direction: T.Vector3,
    range: number,
    extra?: T.Object3D,
  ) {
    ray.set(origin, direction);
    ray.far = range;
    hits.length = 0;
    ray.intersectObject(object, true, hits);
    if (extra) ray.intersectObject(extra, true, hits);
    return hits[0];
  }
  function floor(i: Island, x: number, ground: number, z: number) {
    const town = building(i);
    if (!town) return ground;
    // Only the pavement, raised curbs and pier are walkable. Never cast
    // from above the roofline or snap to the top of a building.
    const step = siteUnit(i) * 0.092;
    origin.set(x, ground + step, z);
    const hit = first(town, down, step);
    return hit ? hit.point.y : ground;
  }
  const normal = new T.Vector3(),
    step = new T.Vector3();
  const normalMatrix = new T.Matrix3();
  function move(
    i: Island,
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
  ) {
    const town = building(i);
    step.set(dx, 0, dz);
    if (!town || !step.lengthSq()) return step;
    const size = pedestrianScale(i);
    origin.set(x, y + size * 1.28, z);
    const radius = size * 0.39;
    const extra = obstacles?.(i);
    const hit = first(
      town,
      dir.copy(step).normalize(),
      step.length() + radius,
      extra,
    );
    if (!hit) return step;
    if (!hit.face) return step.setScalar(0);
    // Project the intended displacement onto the actual facade, even on
    // rotated campuses. A second probe prevents sliding through corners.
    normalMatrix.getNormalMatrix(hit.object.matrixWorld);
    normal.copy(hit.face.normal).applyMatrix3(normalMatrix);
    normal.y = 0;
    normal.normalize();
    step.addScaledVector(normal, -normal.dot(step));
    if (
      step.lengthSq() < 1e-10 ||
      first(town, dir.copy(step).normalize(), step.length() + radius, extra)
    )
      step.setScalar(0);
    return step;
  }
  return { floor, move };
}
