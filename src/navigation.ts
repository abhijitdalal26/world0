import type { Island } from "./layout";

export function mapBounds(islands: Pick<Island, "x" | "z" | "outer">[]) {
  const minX = Math.min(...islands.map((i) => i.x - i.outer));
  const maxX = Math.max(...islands.map((i) => i.x + i.outer));
  const minZ = Math.min(...islands.map((i) => i.z - i.outer));
  const maxZ = Math.max(...islands.map((i) => i.z + i.outer));
  return { minX, maxX, minZ, maxZ };
}

// A fitted sector or a panel offset may already lie outside the nominal
// range. Let a drag come back gradually instead of snapping to an edge.
export function limitStep(
  value: number,
  previous: number,
  min: number,
  max: number,
) {
  return Math.max(
    Math.min(previous, min),
    Math.min(Math.max(previous, max), value),
  );
}

export function wheelGesture() {
  let last = -Infinity,
    kind = "zoom";
  return (
    e: Pick<
      WheelEvent,
      | "timeStamp"
      | "deltaMode"
      | "deltaX"
      | "deltaY"
      | "ctrlKey"
      | "metaKey"
      | "altKey"
    >,
  ) => {
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 320 : 1;
    const dx = e.deltaX * scale,
      dy = e.deltaY * scale;
    const pinch = e.ctrlKey || e.metaKey;
    // Keep one interpretation for a continuous gesture, including its tail.
    if (
      e.timeStamp - last > 180 ||
      e.timeStamp < last ||
      pinch ||
      e.altKey ||
      kind === "pinch" ||
      kind === "tilt"
    )
      kind = pinch
        ? "pinch"
        : e.altKey
          ? "tilt"
          : e.deltaMode === 0 && (Math.abs(dx) > 0 || Math.abs(dy) < 40)
            ? "pan"
            : "zoom";
    last = e.timeStamp;
    const clamp = (n: number, max: number) => Math.max(-max, Math.min(max, n));
    return {
      kind,
      dx: clamp(dx, 85),
      dy: clamp(dy, 85),
      factor: Math.exp(clamp(dy * (kind === "pinch" ? 0.006 : 0.00135), 0.16)),
    };
  };
}
