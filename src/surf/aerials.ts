import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from "three";
import type { Ride } from "./ride";

export type Aerial =
  | "Alley-oop"
  | "Backflip"
  | "Rodeo flip"
  | "Air reverse"
  | "Cork 540"
  | "Method air";
type Sample = (x: number, z: number, t: number) => { height: number };

const automatic: Aerial[] = [
  "Backflip",
  "Rodeo flip",
  "Air reverse",
  "Cork 540",
  "Method air",
];
const minimum: Record<Aerial, number> = {
  "Alley-oop": 0.88,
  Backflip: 0.76,
  "Rodeo flip": 0.85,
  "Air reverse": 0.6,
  "Cork 540": 0.92,
  "Method air": 0.56,
};

// Airborne speed and heading are constant in step(). Bracket the first
// intersection with the moving face, then refine it to within one tick.
// This is done once on a trick request, never in the render loop.
function airtime(r: Ride, sample: Sample) {
  const y = sample(r.x, r.z, r.elapsed).height + r.air;
  const dx = r.speed * Math.sin(r.heading);
  const dz = r.speed * Math.cos(r.heading);
  const clear = (t: number) =>
    y + (r.vertical - 5 * t) * t >
    sample(r.x + dx * t, r.z + dz * t, r.elapsed + t).height;
  let lo = 0;
  for (let hi = 0.125; hi <= 6; hi += 0.125) {
    if (clear(hi)) {
      lo = hi;
      continue;
    }
    for (let i = 0; i < 5; i++) {
      const mid = (lo + hi) / 2;
      if (clear(mid)) lo = mid;
      else hi = mid;
    }
    return lo;
  }
  return 0;
}

export function aerials(random = Math.random) {
  let move: Aerial | undefined;
  let launch: number | undefined, landing: number | undefined;
  let previous: Aerial | undefined;
  let direction = 1,
    phase = 0;
  const angles = new Euler(0, 0, 0, "YXZ");
  const rotation = new Quaternion();
  const offset = new Vector3();

  function reset() {
    launch = landing = move = undefined;
    phase = 0;
  }

  function update(
    r: Ride,
    sample: Sample,
    requested?: Aerial,
    assist = false,
    flightTime?: number,
  ) {
    if (!r.air || r.recovery) return reset();
    launch ??= r.elapsed;
    if (!move) {
      if ((!requested && !assist) || r.elapsed - launch > 0.28) return;
      landing ??= r.elapsed + (flightTime ?? airtime(r, sample));
      const duration = landing - r.elapsed;
      if (requested) {
        if (duration < minimum[requested]) return;
        move = requested;
      } else {
        // Commit once per launch. Favor the takeoff line and vary repeats
        // without ever asking the rider to finish a flip below the surface.
        if (duration < minimum["Method air"]) return;
        const carve = Math.min(1, Math.abs(r.lean));
        const weights = [
          1 + 6 * (1 - carve),
          1 + 6 * carve,
          1 + 2 * carve,
          0.8 + 4 * carve,
          0.8 + 1.5 * (1 - carve),
        ];
        const choices = automatic.filter((name) => duration >= minimum[name]);
        if (choices.length > 1 && previous && choices.includes(previous))
          choices.splice(choices.indexOf(previous), 1);
        const weight = (name: Aerial) => weights[automatic.indexOf(name)];
        let draw =
          random() * choices.reduce((sum, name) => sum + weight(name), 0);
        move = choices.find((name) => (draw -= weight(name)) < 0) ?? choices[0];
      }
      previous = move;
      direction = Math.sign(r.spin || r.lean || 1);
      launch = r.elapsed;
    }
    // Uncoil into the landing with a short margin for the changing slope.
    phase = MathUtils.smoothstep(r.elapsed, launch, landing! - 0.055);
  }

  function apply(root: Object3D, r: Ride) {
    if (!move || !r.air || phase <= 0 || phase >= 1) return;
    const turn = 2 * Math.PI * phase;
    const stance = r.switchStance ? -1 : 1;
    const bank = direction * stance;
    if (move === "Backflip") {
      // Board nose is local +Z. Lift the leading end, including in switch.
      angles.set(-stance * turn, 0, 0);
    } else if (move === "Rodeo flip") {
      // Roll over the shoulder and unwind the yaw as the rail comes down.
      angles.set(
        -stance * 0.48 * Math.sin(turn),
        direction * turn,
        bank * turn,
      );
    } else if (move === "Alley-oop") {
      // Against the carve, lead with the nose, then aim down the face.
      const lift = Math.sin(phase * Math.PI);
      angles.set(
        -stance * 0.62 * Math.sin(turn),
        -direction * turn,
        bank * 0.86 * lift,
      );
    } else if (move === "Cork 540") {
      // Odd half turns on all three YXZ axes finish level and facing forward.
      const whip = 1.5 * turn;
      angles.set(
        -stance * 0.72 * Math.sin(turn) - stance * turn * 0.5,
        direction * whip,
        bank * (turn * 0.5 + 0.82 * Math.sin(turn)),
      );
    } else if (move === "Method air") {
      // Stylish tweaked grab: kick the board sideways high beneath the hips.
      const tweak = Math.sin(Math.PI * phase);
      angles.set(
        -stance * 0.44 * tweak,
        direction * 0.85 * tweak,
        bank * 0.78 * tweak,
      );
    } else {
      // Full-rotation air reverse: kick the tail up, then flatten the rails.
      angles.set(
        -stance * 0.32 * Math.sin(turn),
        direction * turn,
        bank * 0.55 * Math.sin(Math.PI * phase),
      );
    }
    rotation.setFromEuler(angles);
    // Rotate the entire rig around the tucked pelvis, preserving the
    // existing water attitude and player-controlled spin in the parent pose.
    const pivot = 0.52 * root.scale.y;
    offset.set(0, -pivot, 0).applyQuaternion(rotation);
    offset.y += pivot;
    root.position.add(offset.applyQuaternion(root.quaternion));
    root.quaternion.multiply(rotation);
  }

  return {
    update,
    apply,
    reset,
    get move() {
      return move;
    },
    get tuck() {
      return (
        MathUtils.smoothstep(phase, 0, 0.28) *
        (1 - MathUtils.smoothstep(phase, 0.65, 1))
      );
    },
  };
}
