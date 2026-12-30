// Units are metres in the unscaled Compass rig. At full extension the
// planted foot moves back by exactly the distance the pelvis advances.
export const walkReach = 1.09 / (0.32 * 13);
export const walkSpeed = 1.68;
export const runSpeed = 3.8;
export function approachSpeed(speed: number, target: number, dt: number) {
  const response = speed * target < 0 || target === 0 ? 14 : 8;
  const next = target + (speed - target) * Math.exp(-response * dt);
  return Math.abs(next) < 0.02 && !target ? 0 : next;
}
export function running(stride: number) {
  const k = Math.max(0, Math.min(1, (stride - 1) / 0.15));
  return k * k * (3 - 2 * k);
}
export function reachAt(stride: number) {
  return (walkReach + 0.092 * running(stride)) * Math.min(1, stride);
}
export function landingPhase(run: number) {
  return Math.PI / 2 + 0.52 * run;
}
export function footCycle(phase: number, side: number, stride: number) {
  const run = running(stride);
  const reach = reachAt(stride);
  const local = phase + (side < 0 ? Math.PI : 0);
  const a = Math.atan2(Math.sin(local), Math.cos(local));
  const half = landingPhase(run);
  const contact = Math.PI - half;
  const airborne = Math.abs(a) < half;
  // Hermite swing meets the support segment at the same speed at both
  // ends. A shorter stance creates aerial time between running steps.
  const u = Math.max(-1, Math.min(1, a / half));
  const lift = airborne ? (1 - u * u) ** 2 : 0;
  const across = airborne
    ? u * (contact + 0.5 * Math.PI * (1 - u * u))
    : Math.sign(a) * (Math.PI - Math.abs(a));
  const push =
    run * Math.max(0, airborne ? -u : (-across / contact - 0.48) / 0.52) ** 3;
  const roll = airborne
    ? 0.42 * lift * (1 - u) - 0.1 * u
    : (-0.1 * across) / contact;
  return {
    z: reach * across,
    y:
      lift * Math.min(1, stride) * (0.128 + 0.11 * run) * (1 - 0.65 * u) +
      0.038 * push,
    roll: roll * Math.min(1, stride) + 0.28 * push,
  };
}
