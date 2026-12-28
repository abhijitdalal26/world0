import { MathUtils, type Vector4 } from "three";

const { smoothstep, lerp } = MathUtils;

// Local to the den. Both the whitewater and the wavefront use these anchors.
export function slamImpact(side: number) {
  return { x: side * 7.2, z: 10.5 };
}
const left = slamImpact(-1),
  right = slamImpact(1);

// Animate the arm centreline before the renderer spaces its rings by arc
// length. The last quarter trails the striking section like the end of a whip.
export function poseSlam(p: Vector4, side: number, u: number, age: number) {
  if (age <= -1.8 || age >= 1.7) return;
  const target = side < 0 ? left : right;
  const reach = u / 0.72;
  const tip = Math.max(0, (u - 0.72) / 0.28);
  const arch = Math.sin(Math.PI * Math.min(1, reach));
  const socket = smoothstep(u, 0, 0.33);
  const raise = smoothstep(age, -1.8 + 0.29 * u, -0.74 + 0.24 * u);
  // A broad arch remains open for the return current. The outer arm
  // sweeps inwards and unfolds toward the rider as the shoulder drives down.
  const swing = smoothstep(age, -0.57 + 0.24 * u, -0.21 + 0.24 * u);
  const fold = (1 - swing) * socket;
  const down = smoothstep(
    age,
    -0.35 + 0.18 * (u - 0.72) + 0.07 * tip,
    0.085 + 0.18 * (u - 0.72) + 0.07 * tip,
  );
  const recover = smoothstep(age, 0.16 + 0.32 * u, 1.22 + 0.48 * u);
  const amount = raise * (1 - recover);
  const pull = smoothstep(age, 0.11, 0.62) * (1 - smoothstep(age, 0.62, 1.43));
  const x =
    side * 2.28 +
    (target.x - side * 2.28) * reach +
    side * (2.64 * Math.sin(Math.PI * reach) + 2.1 * fold - 0.62 * tip * tip);
  const z =
    1.05 +
    (target.z - 1.05) * reach -
    fold * (2.2 + 2.7 * tip * tip) -
    0.95 * tip * tip;
  const raised = 0.16 + 8.35 * Math.sin(u * 2.17) - 2.4 * tip * tip;
  const submerged = 0.16 + 4.5 * arch - 0.9 * Math.min(1, reach) - 0.63 * tip;
  const y = lerp(raised, submerged, down) + pull * socket * (1.65 - 0.85 * tip);
  p.x = lerp(p.x, x, amount);
  p.y = lerp(p.y, y, amount);
  p.z = lerp(p.z, z, amount);
}
