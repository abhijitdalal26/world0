// A small sense of planing speed comes from a wider lens rather than camera
// shake or a screen-space effect. The chase distance and touch HUD stay put.
export const neutralFov = 54;
const maximumOpening = 3.5;
const clamp = (x: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, x));
const smooth = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};
export function createChaseLens() {
  let fov = neutralFov;
  return (
    speed: number,
    aspect: number,
    cover: number,
    dt: number,
    options: {
      reduced: boolean;
      preview: boolean;
      reset: boolean;
      paused: boolean;
    },
  ) => {
    // At narrow widths framing tricks is more important than an expanding
    // field of view. The locker should always have consistent kit scale.
    if (options.reduced || options.preview || aspect < 0.8 || options.reset) {
      fov = neutralFov;
      return fov;
    }
    if (options.paused) return fov;
    const target =
      neutralFov +
      maximumOpening *
        smooth(8, 14, speed) *
        smooth(0.8, 1.25, aspect) *
        (1 - smooth(0.05, 0.55, cover));
    // At most 2 degrees/sec, even when a carver exits the barrel abruptly.
    // The slowly eased motion is deliberately slower than lean.
    const step = clamp(
      (target - fov) * -Math.expm1(-2.4 * dt),
      -2 * dt,
      2 * dt,
    );
    fov = clamp(fov + step, neutralFov, neutralFov + maximumOpening);
    return fov;
  };
}
