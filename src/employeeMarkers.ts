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
  // Rank the crowd once. Reserve a free screen region per marker and
  // keep established targets ahead of unassigned profiles.
  const rank = (k: number) =>
    (k % 2 === 0 ? 40 : 0) + (100 * points[k][1]) / bottom;
  const candidates = points
    .map((_, k) => k)
    .filter((k) => {
      const [x, y] = points[k];
      return (
        x >= size / 2 &&
        x <= right - size / 2 &&
        y >= top + size / 2 &&
        y <= bottom - size / 2 &&
        !occupied.some(
          ([cx, cy, w, h]) =>
            Math.abs(x - cx) < w + size * 0.45 &&
            Math.abs(y - cy) < h + size * 0.45,
        )
      );
    })
    .sort((a, b) => rank(b) - rank(a));
  const free = new Set(candidates);
  function assign(slot: number, k: number) {
    if (!free.has(k)) return;
    selected[slot] = k;
    const [x, y] = points[k];
    for (const other of free) {
      const [a, b] = points[other];
      if (Math.hypot(x - a, y - b) < size) free.delete(other);
    }
  }
  if (held >= 0 && held < last.length) assign(held, last[held]);
  last.forEach((k, slot) => {
    if (selected[slot] < 0) assign(slot, k);
  });
  const available = free.values();
  for (let slot = 0; slot < last.length && free.size; slot++) {
    if (selected[slot] !== -1) continue;
    const next = available.next();
    if (next.done) break;
    assign(slot, next.value);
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
