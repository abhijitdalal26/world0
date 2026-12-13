import type { Pt } from "./layout";
// Static profile markers stay separate from the anonymous moving workforce.
export function markerPositions(
  anchors: Pt[],
  occupied: number[][],
  size: number,
) {
  return anchors.map(([x, y]) => {
    let chosen: Pt = [x, y];
    outer: for (let r = 0; r <= size * 4; r += 5) {
      for (let j = 0; j < 16; j++) {
        const a = (j * Math.PI) / 8,
          tx = Math.round(x + r * Math.cos(a)),
          ty = Math.round(y + r * Math.sin(a));
        if (
          occupied.every(
            ([cx, cy, w, h]) =>
              Math.abs(cx - tx) > w + size / 2 ||
              Math.abs(cy - ty) > h + size / 2,
          )
        ) {
          chosen = [tx, ty];
          break outer;
        }
      }
    }
    occupied.push([...chosen, size / 2 + 1, size / 2 + 1]);
    return chosen;
  });
}
