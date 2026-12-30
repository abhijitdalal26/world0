import { Vector3 } from "three";

// Sample by simulation time. The head of the ribbon follows this frame's
// board while older samples stay fixed in world space, even in slow motion.
export function rideHistory(segments: number, seconds: number) {
  const period = seconds / segments;
  const points = Array.from({ length: segments }, () => new Vector3());
  let index = 0,
    previous = -1,
    next = 0;
  const from = new Vector3(),
    to = new Vector3();
  function sample(t: number, x: number, y: number, z: number, reset = false) {
    to.set(x, y, z);
    if (reset || previous < 0 || t < previous || t - previous > seconds) {
      for (const point of points) point.copy(to);
      next = t + period;
    } else if (t > previous) {
      while (next <= t) {
        index = (index + 1) % segments;
        points[index].lerpVectors(from, to, (next - previous) / (t - previous));
        next += period;
      }
    }
    from.copy(to);
    previous = t;
  }
  function at(i: number) {
    return i === 0 ? to : points[(index + segments + 1 - i) % segments];
  }
  return { sample, at };
}
