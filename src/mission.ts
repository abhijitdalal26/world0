// Fictional show time in seconds. All distances are in island model units.
export const duration = 60;
export const periods = [300, 600, 900] as const;
export function preferredPeriod() {
  try {
    const seconds = Number(localStorage.getItem("world0.flightInterval"));
    return periods.find((v) => v === seconds) ?? periods[0];
  } catch {
    return periods[0];
  }
}
// Keep ascent and recovery the same speed at every repeat interval.
export function showTime(seconds: number, period: number) {
  const cycle = Math.max(0, seconds) % period;
  if (cycle <= 8) return cycle;
  if (cycle <= 53) return 8 + ((cycle - 8) * 25) / 45;
  if (cycle <= period - 47) return 33 + ((cycle - 53) * 3) / (period - 100);
  return 36 + ((cycle - period + 47) * 24) / 47;
}
export function clockTime(phase: number, period: number) {
  if (phase <= 8) return phase;
  if (phase <= 33) return 8 + ((phase - 8) * 45) / 25;
  if (phase <= 36) return 53 + ((phase - 33) * (period - 100)) / 3;
  return period - 47 + ((phase - 36) * 47) / 24;
}
export const events = [
  [0, "Loading propellant"],
  [5, "Countdown"],
  [8, "Liftoff"],
  [15, "Stage separation"],
  [19, "Starship in space"],
  [22, "Booster returning"],
  [28, "Tower catch"],
  [32, "Booster on mount"],
  [33, "In orbit"],
  [36, "Starship returning"],
  [44, "Landing approach"],
  [49, "Ship catch"],
  [53, "Restacking"],
  [57, "Ready again"],
] as const;
const smooth = (t: number, a: number, b: number) => {
  const f = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return f * f * (3 - 2 * f);
};
export function mission(t: number) {
  const s = (a: number, b: number) => smooth(t, a, b);
  const label = events.reduce<string>(
    (l, [a, n]) => (t >= a ? n : l),
    events[0][1],
  );
  const ascent = Math.max(0, Math.min(1, (t - 8) / 7));
  const rise = 6.225 * ascent * ascent;
  const arc = s(15, 20);
  const descend = s(20, 29);
  const returnShip = s(36, 50);
  const boosterY =
    0.29 +
    rise +
    1.92 * (1 - (1 - arc) ** 2) -
    7.485 * descend -
    0.66 * s(30, 33);
  const boosterX = 0.27 + 1.22 * s(15, 20) * (1 - s(20, 27));
  const shipY =
    t < 36
      ? 0.29 + 1.92 + rise + 3.3 * Math.max(0, t - 15)
      : 25.42 - 22.7 * returnShip - 0.51 * s(52, 57);
  const shipX = t < 36 ? 0.27 + 2.8 * s(15, 20) : 0.27 - 1.85 * (1 - s(37, 48));
  const jaw =
    0.42 -
    0.23 * s(26, 29) +
    0.23 * s(33, 34) -
    0.23 * s(47, 50) +
    0.23 * s(57, 59);
  const carriage =
    1.12 +
    1.51 * s(19, 26) -
    0.66 * s(30, 33) +
    1.14 * s(35, 46) -
    0.51 * s(52, 57) -
    1.48 * s(58, 60);
  return {
    label,
    boosterY,
    boosterX,
    shipY,
    shipX,
    carriage,
    jaw,
    shipAngle: -0.47 * s(15, 20) + (0.47 + 1.24) * s(24, 35) - 1.24 * s(42, 48),
    boosterAngle: -0.21 * s(15, 18) + 0.4 * s(18, 21) - 0.19 * s(21, 26),
    boostFire: s(7, 8) * (1 - s(14.8, 15.3)) + s(23, 25) * (1 - s(28.3, 29)),
    shipFire: s(15.2, 16) * (1 - s(20, 21)) + s(45, 47) * (1 - s(49, 50)),
    // Follow the stack, hold for the booster catch, then widen for reentry.
    view:
      1.55 * s(9, 16) * (1 - s(20, 29)) + 3.55 * s(33, 36) * (1 - returnShip),
    load: s(0, 4.7) * (1 - s(6, 7)),
    vapor: s(0, 1) * (1 - s(5, 7)),
    visible: t < 22 || t >= 36,
  };
}
