// Percentages are relative to each channel's calibrated maximum.
export const defaultLevels = { music: 80, surf: 22, effects: 70 };
export type Levels = typeof defaultLevels;
export const mixKey = "world0.surf.mix";

export function audioLevels(raw: Partial<Levels> | null): Levels {
  function read(key: keyof Levels) {
    const n = raw?.[key];
    return typeof n === "number" && Number.isFinite(n)
      ? Math.max(0, Math.min(100, Math.round(n)))
      : defaultLevels[key];
  }
  return { music: read("music"), surf: read("surf"), effects: read("effects") };
}

export function savedLevels() {
  try {
    return audioLevels(JSON.parse(localStorage.getItem(mixKey) ?? "null"));
  } catch {
    return { ...defaultLevels };
  }
}
