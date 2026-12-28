// Only scale the WebGL surface. Keep touch targets and HUD at native CSS size.
// Require sustained pressure to drop a level and more headroom to restore it.
const budgets = [900000, 620000, 420000, 300000];
const caps = [1.5, 1.25, 1, 0.875];

export function mobileResolution() {
  let level = 0,
    elapsed = 0,
    frames = 0,
    fastWindows = 0;
  function reset() {
    elapsed = frames = fastWindows = 0;
  }
  return {
    ratio(width: number, height: number, dpr: number) {
      return Math.min(
        dpr,
        caps[level],
        Math.sqrt(budgets[level] / (width * height)),
      );
    },
    reset,
    sample(ms: number) {
      if (ms <= 0 || ms > 350) {
        reset();
        return false;
      }
      elapsed += ms;
      frames++;
      if (elapsed < 1800) return false;
      const mean = elapsed / frames;
      if (mean > 37 && level < budgets.length - 1) level++;
      else if (mean < 21 && level > 0) {
        elapsed = frames = 0;
        if (++fastWindows < 5) return false;
        level--;
      } else {
        reset();
        return false;
      }
      reset();
      return true;
    },
  };
}
