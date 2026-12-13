import { facing } from "./terrain";
import type { Island, Pt } from "./layout";
// Flood from the departure coastline to the first reachable destination port.
// Use the circumscribed radius so the route clears even irregular headlands.
export function passage(a: Island, b: Island, world: Island[]): Pt[] {
  const step = 0.42,
    x = Math.min(a.x, b.x) - 14,
    z = Math.min(a.z, b.z) - 14;
  const w = Math.ceil((Math.abs(a.x - b.x) + 28) / step),
    h = Math.ceil((Math.abs(a.z - b.z) + 28) / step);
  const parent = new Int32Array(w * h).fill(-1),
    queue = new Int32Array(w * h);
  let end = 0;
  const point = (k: number): Pt => [
    x + (k % w) * step,
    z + Math.floor(k / w) * step,
  ];
  for (const i of world) {
    const r = i.outer + 0.36;
    for (
      let j = Math.max(0, Math.ceil((i.z - z - r) / step));
      j < Math.min(h, (i.z - z + r) / step);
      j++
    )
      for (
        let k = Math.max(0, Math.ceil((i.x - x - r) / step));
        k < Math.min(w, (i.x - x + r) / step);
        k++
      ) {
        if ((x + k * step - i.x) ** 2 + (z + j * step - i.z) ** 2 < r * r)
          parent[j * w + k] = -2;
      }
  }
  const port = (i: Island) => {
    const x0 = i.x + Math.sin(facing(i)) * (i.outer + 0.54),
      z0 = i.z + Math.cos(facing(i)) * (i.outer + 0.54);
    let best = -1,
      d = Infinity;
    for (let k = 0; k < w * h; k++)
      if (parent[k] !== -2) {
        const [u, v] = point(k),
          distance = (x0 - u) ** 2 + (z0 - v) ** 2;
        if (distance < d) {
          best = k;
          d = distance;
        }
      }
    return best;
  };
  const start = port(a),
    goal = port(b);
  parent[start] = start;
  queue[end++] = start;
  const dirs = [1, -1, w, -w, w + 1, w - 1, 1 - w, -w - 1];
  for (let head = 0; head < end; head++) {
    let k = queue[head];
    if (k === goal) {
      const path = [point(k)];
      while (parent[k] !== k) {
        k = parent[k];
        path.push(point(k));
      }
      path.reverse();
      const result = [path[0]];
      for (let i = 0; i < path.length - 1;) {
        const [u, v] = path[i];
        let j = path.length - 1;
        for (; j > i + 1; j--) {
          const dx = path[j][0] - u,
            dz = path[j][1] - v;
          if (
            world.every((o) => {
              const t = Math.min(
                1,
                Math.max(
                  0,
                  ((o.x - u) * dx + (o.z - v) * dz) / (dx * dx + dz * dz),
                ),
              );
              return (
                (u + t * dx - o.x) ** 2 + (v + t * dz - o.z) ** 2 >
                (o.outer + 0.26) ** 2
              );
            })
          )
            break;
        }
        result.push(path[j]);
        i = j;
      }
      return result;
    }
    if (k % w === 0 || k % w === w - 1) continue;
    for (const d of dirs)
      if (parent[k + d] === -1) {
        parent[k + d] = k;
        queue[end++] = k + d;
      }
  }
  return [];
}
