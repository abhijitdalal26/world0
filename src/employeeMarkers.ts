import type { Pt } from "./layout";

// Pick an available worker for each discovery shortcut. Never shift a target
// off its model to avoid a label. Prefer continuity, then open foreground lanes.
export function pickWorkers(
  points: Pt[],
  occupied: number[][],
  last: number[],
  size: number,
  right: number,
  bottom: number,
  top: number,
  held = -1,
) {
  const selected = last.map(() => -1);
  const used = new Set<number>();
  const slots = last.map((_, i) => i);
  if (held >= 0) slots.unshift(...slots.splice(held, 1));
  for (const slot of slots) {
    let best = -Infinity;
    for (let k = 0; k < points.length; k++) {
      const [x, y] = points[k];
      if (
        used.has(k) ||
        x < size / 2 ||
        x > right - size / 2 ||
        y < top + size / 2 ||
        y > bottom - size / 2
      )
        continue;
      if (
        occupied.some(
          ([cx, cy, w, h]) =>
            Math.abs(x - cx) < w + size * 0.32 &&
            Math.abs(y - cy) < h + size * 0.32,
        )
      )
        continue;
      if (
        [...used].some(
          (j) => Math.hypot(x - points[j][0], y - points[j][1]) < size * 0.85,
        )
      )
        continue;
      const score =
        (last[slot] === k ? 10000 : 0) +
        (k >= points.length - 2 ? 60 : k % 2 === 0 ? 40 : 0) +
        (100 * y) / bottom;
      if (score > best) {
        selected[slot] = k;
        best = score;
      }
    }
    if (selected[slot] >= 0) used.add(selected[slot]);
  }
  return selected;
}

export type CrowdCandidate = { id: string; radius: number; distance: number };
export function closeCampuses(
  candidates: CrowdCandidate[],
  active: Set<string>,
  phone: boolean,
  slow: boolean,
) {
  const enter = phone ? 85 : 135;
  const weight = (c: CrowdCandidate) =>
    c.distance / c.radius - (active.has(c.id) ? 0.15 : 0);
  return candidates
    .filter((c) => c.radius >= enter * (active.has(c.id) ? 0.8 : 1))
    .sort((a, b) => weight(a) - weight(b))
    .slice(0, slow ? 1 : phone ? 2 : 3);
}

// Boxes are centered with half-extents in CSS pixels.
export function fitsName(
  x: number,
  y: number,
  half: number,
  edge: number,
  top: number,
  boxes: number[][],
) {
  return (
    x - half > 5 &&
    x + half < edge - 5 &&
    y > top + 14 &&
    boxes.every(
      ([a, b, w, h]) =>
        Math.abs(a - x) > half + w + 3 || Math.abs(b - y) > h + 13,
    )
  );
}
