import { shelter } from "./wildCoasts";
import { funnel } from "./tides";
import { giantWave } from "./oceanRegions";
import { findBoard, type BoardId } from "./loadout";

// Each term is amplitude, x frequency, z frequency and angular speed.
// The shader and rider use the same crests, including their sharp second harmonic.
export const swells = [
  [1.52, 0.066, 0.147, 1.04],
  [0.49, -0.124, 0.06, 0.68],
  [0.16, 0.31, -0.09, 1.48],
];
// Bend the primary swell along its crest. The renderer uses the same constants.
export const sweep = { x: 0.042, z: -0.019, speed: 0.18, amplitude: 0.69 };
// One tall crest in four. The compact shoulder has zero value and
// derivative on either side, leaving the three regular crests unchanged.
export const setPeriod = 8 * Math.PI;
export const setPeak = 1.05;
// A shoaling set has a long trailing shoulder and a steep leading face.
// The warp and its derivative vanish at the join to the ordinary swell.
export const setSkew = 0.43;
export function setOffset(phase: number) {
  const delta = phase - Math.PI / 2;
  return delta - Math.round(delta / setPeriod) * setPeriod;
}
export function primaryPhase(x: number, z: number, time: number) {
  const [, k, l, w] = swells[0];
  return (
    k * x +
    l * z -
    w * time +
    sweep.amplitude * Math.sin(sweep.x * x + sweep.z * z - sweep.speed * time)
  );
}
export const lipStart = 0.86;
export const lipTop = 0.978;
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const smooth = (n: number) => {
  const t = clamp(n, 0, 1);
  return t * t * (3 - 2 * t);
};

export function crestStrength(phase: number) {
  const t = Math.max(
    0,
    Math.min(1, (Math.sin(phase) - lipStart) / (lipTop - lipStart)),
  );
  return t * t * (3 - 2 * t);
}
export function surface(x: number, z: number, time: number) {
  let height = 0,
    dx = 0,
    dz = 0,
    heightRate = 0;
  let crest = 0,
    faceDrive = 0,
    swellX = 0,
    swellZ = 0,
    swellSpeed = 0;
  for (let index = 0; index < swells.length; index++) {
    const [a, k, l, w] = swells[index];
    let p = k * x + l * z - w * time,
      kx = k,
      kz = l,
      angularSpeed = w;
    if (index === 0) {
      const bend = sweep.x * x + sweep.z * z - sweep.speed * time;
      p += sweep.amplitude * Math.sin(bend);
      const derivative = sweep.amplitude * Math.cos(bend);
      kx += sweep.x * derivative;
      kz += sweep.z * derivative;
      crest = crestStrength(p);
      const offset = setOffset(p);
      if (Math.abs(offset) < Math.PI) {
        const face = offset + setSkew * Math.sin(offset) ** 2;
        const shoulder = 0.5 + 0.5 * Math.cos(face);
        const gradient =
          -a *
          setPeak *
          shoulder *
          Math.sin(face) *
          (1 + setSkew * Math.sin(2 * offset));
        height += a * setPeak * shoulder * shoulder;
        dx += gradient * kx;
        dz += gradient * kz;
        heightRate -= gradient * (w + sweep.speed * derivative);
      }
      // Local normal and phase speed of the moving primary swell. Include
      // the time derivative of the same crest bend used by the shader.
      const k = Math.hypot(kx, kz);
      swellX = kx / k;
      swellZ = kz / k;
      angularSpeed += sweep.speed * derivative;
      swellSpeed = angularSpeed / k;
      // This face descends in the same direction as the swell travels. The
      // back slope can supply gravity but cannot tow the rider forward.
      faceDrive = Math.max(0, -(Math.cos(p) + 0.36 * Math.sin(2 * p)));
    }
    height += a * (Math.sin(p) - 0.18 * Math.cos(2 * p));
    const slope = a * (Math.cos(p) + 0.36 * Math.sin(2 * p));
    dx += slope * kx;
    dz += slope * kz;
    heightRate -= slope * angularSpeed;
  }
  const calm = shelter(x * 0.32, z * 0.32);
  if (calm) {
    dx = dx * calm.amp + height * calm.dx;
    dz = dz * calm.amp + height * calm.dz;
    height *= calm.amp;
    heightRate *= calm.amp;
    faceDrive *= calm.amp;
    crest *= calm.amp;
  }
  const bowl = funnel(x * 0.32, z * 0.32);
  if (bowl) {
    dx = dx * bowl.blend + height * bowl.bx + bowl.dx;
    dz = dz * bowl.blend + height * bowl.bz + bowl.dz;
    height = height * bowl.blend + bowl.height;
    heightRate *= bowl.blend;
    faceDrive *= bowl.blend;
    crest *= bowl.blend;
  }
  const giant = giantWave(x, z, time);
  if (giant) {
    height += giant.height;
    dx += giant.dx;
    dz += giant.dz;
    heightRate += giant.rate;
    crest = Math.max(crest, Math.min(1, giant.height / 4));
  }
  return {
    height,
    dx,
    dz,
    heightRate,
    crest,
    faceDrive,
    swellX,
    swellZ,
    swellSpeed,
  };
}
export type Ride = ReturnType<typeof newRide>;
export const newRide = (
  x: number,
  z: number,
  heading: number,
  boardId: BoardId = "compass",
) => ({
  boardId,
  x,
  z,
  // heading is the travel direction; an odd half-turn lands riding switch.
  heading,
  switchStance: false,
  speed: 5,
  lean: 0,
  air: 0,
  vertical: 0,
  spin: 0,
  charge: 0,
  grab: false,
  // Jump and grab share an input, but not the same press.
  jumpInputConsumed: false,
  elapsed: 0,
  score: 0,
  message: "",
  notice: 0,
  recovery: 0,
  compression: 0,
  touchError: 0,
  touchAt: -10,
  touchSide: 0,
  landedAir: false,
  pumpLoad: 0,
  rail: 0,
  sprayKick: 0,
  evadeAt: -10,
  evadeSide: 0,
  turn: 0,
  direction: 0,
  lastArc: 0,
  neutralTime: 0,
});

// Presentation only. A crest moving up to meet the board shortens the
// time available to open the arms and level the deck. Both speeds are in
// simulation units per second, including motion along the sloping face.
export function landingBrace(clearance: number, relativeSpeed: number) {
  if (clearance <= 0 || relativeSpeed >= 0) return 0;
  const closing = -relativeSpeed;
  const reach = clamp(0.18 + closing * 0.19, 0.4, 1.55);
  return (
    smooth(closing / 2.2) * (1 - smooth((clearance - 0.14) / (reach - 0.14)))
  );
}

export const boardYaw = (r: Ride) =>
  r.heading + (r.switchStance ? Math.PI : 0) + r.spin;

// Discrete, one-tick scoring signals for optional courses. HUD messages can
// be overwritten by unrelated events (a gate, for instance) on the same tick.
export type RideEvent =
  | { kind: "landing"; halfTurns: number; grab: boolean; points: number }
  | { kind: "cutback"; points: number }
  | { kind: "wipeout" };

// A short tap can start and finish between physics ticks on a busy phone.
// Only a real button release gets the minimum impulse, never a cancelled touch.
export function releaseJump(r: Ride) {
  if (!r.air && !r.recovery && !r.jumpInputConsumed)
    r.charge = Math.max(r.charge, 0.08);
}

function clearArc(r: Ride) {
  r.turn = r.direction = r.lastArc = r.neutralTime = 0;
}

export function step(
  r: Ride,
  dt: number,
  pump: boolean,
  steer: number,
  hold: boolean,
  pop: boolean,
  sample = surface,
  railGrip = 1,
  gravity = 10,
): RideEvent | undefined {
  if (!Number.isFinite(dt) || dt <= 0) return;
  let event: RideEvent | undefined;
  // A press used for grabbing (or held during a wipeout) cannot silently
  // become a charge on the ground. Consume releases of that press, while
  // permitting a fresh press even if both edges fell within this tick.
  if (r.jumpInputConsumed && pop) {
    pop = false;
    r.jumpInputConsumed = false;
  }
  if (!hold) r.jumpInputConsumed = false;
  if (r.air > 0 || r.recovery > 0) {
    r.charge = 0;
    if (hold) r.jumpInputConsumed = true;
  }
  const previousTime = r.elapsed;
  r.elapsed += dt;
  r.compression *= Math.exp(-8 * dt);
  r.notice = Math.max(0, r.notice - dt);
  const wave = sample(r.x, r.z, r.elapsed);
  const vx = Math.sin(r.heading),
    vz = Math.cos(r.heading);
  if (r.recovery > 0) {
    r.rail = 0;
    r.pumpLoad = 0;
    r.recovery = Math.max(0, r.recovery - dt);
    return;
  }
  const handling = findBoard(r.boardId).handling;
  r.lean += (steer - r.lean) * (1 - Math.exp(-7 * handling.response * dt));
  if (r.air > 0) {
    r.pumpLoad = 0;
    r.rail *= Math.exp(-11 * dt);
    const startClearance = r.air;
    r.grab ||= hold;
    // Keep the ballistic path in world space while the wave passes below.
    const oldSurface = sample(r.x, r.z, previousTime).height;
    r.x += vx * r.speed * dt;
    r.z += vz * r.speed * dt;
    const newSurface = sample(r.x, r.z, r.elapsed).height;
    const vertical = r.vertical;
    r.vertical -= gravity * dt;
    // Constant acceleration is known exactly between samples.
    r.air += (vertical + r.vertical) * 0.5 * dt + oldSurface - newSurface;
    // Stop a rotation at water contact, not at the end of the physics
    // tick. Otherwise a steer held through a nearly square landing can
    // change the result after the board is already back on the water.
    const flightDt =
      r.air <= 0 ? dt * (startClearance / (startClearance - r.air)) : dt;
    r.spin += steer * 5.4 * flightDt;
    if (r.air <= 0) {
      const closingSpeed =
        (newSurface - oldSurface) / dt - (vertical - gravity * flightDt);
      r.air = 0;
      r.compression = Math.min(1, Math.max(0.18, closingSpeed / 7));
      const halfTurns = Math.round(r.spin / Math.PI);
      const error = Math.abs(r.spin - halfTurns * Math.PI);
      r.landedAir = false;
      r.touchAt = r.elapsed;
      r.touchSide = Math.sign(r.spin - halfTurns * Math.PI);
      r.touchError = error / handling.landingWindow;
      if (error > handling.landingWindow) {
        r.recovery = 0.85;
        r.speed = Math.max(2.2, Math.min(3, r.speed * 0.45));
        r.message = "Splash! Paddle back in";
        event = { kind: "wipeout" };
      } else {
        const points = 30 + Math.abs(halfTurns) * 90 + (r.grab ? 60 : 0);
        r.score += points;
        // A square landing retains most speed. Edge-first or heavy landings
        // that are just inside the safe rotation window dissipate more.
        const impact = clamp(closingSpeed / 12, 0, 1);
        r.speed = Math.max(
          2.2,
          r.speed *
            (1 - impact * 0.06 - (error / handling.landingWindow) * 0.14),
        );
        r.message =
          (halfTurns ? Math.abs(halfTurns) * 180 + "°" : "Clean air") +
          (r.grab ? " + grab" : "") +
          "  +" +
          points;
        // Rotating the board in air doesn't reverse horizontal momentum.
        if (Math.abs(halfTurns) % 2 === 1) r.switchStance = !r.switchStance;
        event = { kind: "landing", halfTurns, grab: r.grab, points };
      }
      r.notice = 2.5;
      r.spin = 0;
      r.grab = false;
    }
    return event;
  } else {
    const slope = -(wave.dx * vx + wave.dz * vz);
    const alongSwell = Math.max(0, wave.swellX * vx + wave.swellZ * vz);
    const phaseMatch = clamp(
      1 - Math.abs(r.speed * alongSwell - wave.swellSpeed) / wave.swellSpeed,
      0,
      1,
    );
    // Paddle harder to catch a wave; paddle assistance tapers at planing
    // speed. Gravity works in either direction. Extra wave work comes only
    // from a moving, downhill face when travelling roughly with its crest.
    const paddle =
      (pump ? 4.75 - 1.2 * smooth((r.speed - 6) / 8) : 0.65) * handling.paddle;
    const wavePush =
      slope > 0 ? wave.faceDrive * alongSwell * (0.6 + 1.2 * phaseMatch) : 0;
    const drag = r.speed * (0.32 + 0.005 * r.speed) * handling.drag;
    // Compress on the rising face and unload down the back. Only a powered,
    // banked turn can store work. Flat water and neutral coasting add none.
    // The fins track behind the rider's hips. Unload more quickly than
    // we engage, so crossing the centreline doesn't fight a reversal.
    const planing = smooth((r.speed - 3) / 8);
    const unloading =
      r.rail * r.lean < 0 || Math.abs(r.lean) < Math.abs(r.rail);
    const response = unloading ? 24 : 18 - 7 * planing;
    r.rail +=
      (r.lean - r.rail) * (1 - Math.exp(-response * handling.response * dt));
    const pressure = Math.abs(r.lean) ** 1.7;
    const load = pump ? pressure * smooth((-slope - 0.02) / 0.16) : 0;
    const released = pump ? r.pumpLoad * smooth((slope - 0.01) / 0.14) : 0;
    r.pumpLoad +=
      (load - r.pumpLoad) * (1 - Math.exp(-dt * (load > r.pumpLoad ? 5 : 2)));
    // Project gravity down the face. A nearly vertical breaker cannot
    // deliver unbounded acceleration. A loaded edge resists side slip.
    const descent = slope / Math.hypot(1, slope);
    const gravityDrive = descent * (14 + 2.3 * smooth((descent - 0.08) / 0.32));
    const crossSlope = wave.dx * vz - wave.dz * vx;
    const bite = Math.min(0.5, Math.max(0, -crossSlope * r.rail));
    const railDrag =
      r.speed *
      (0.057 * pressure + 0.033 * r.rail * r.rail) *
      (1 + 0.32 * load + 0.6 * bite);
    r.speed = clamp(
      r.speed +
        (paddle + gravityDrive + wavePush + 2.6 * released - drag - railDrag) *
          dt,
      2.2,
      17,
    );
    // The board rolls onto a rail before it turns; faster rides require
    // longer arcs for the same lean instead of pivoting on the nose.
    const turnRate =
      1.32 *
      handling.carve *
      (1 - Math.exp(-r.speed / 3.5)) *
      (1 - 0.3 * smooth((r.speed - 8) / 9));
    const edge = r.lean + 0.56 * planing * (r.rail - r.lean);
    const turn =
      edge * turnRate * railGrip * (1 + 0.11 * load + 0.22 * bite) * dt;
    r.heading += turn;
    if (Math.abs(steer) > 0.5) {
      r.neutralTime = 0;
      const direction = Math.sign(steer);
      if (direction !== r.direction) {
        r.lastArc = r.turn;
        r.turn = 0;
        r.direction = direction;
      }
      // Bank only the turn actually made on this rail, not the time spent
      // crossing over from the old rail while the rider's lean catches up.
      r.turn += Math.max(0, direction * turn);
      if (r.lastArc > 0.65 && r.turn > 0.72 && r.speed > 5) {
        r.score += 50;
        r.message = "Cutback  +50";
        r.notice = 2;
        r.lastArc = 0;
        event = { kind: "cutback", points: 50 };
      }
    } else {
      // Allow a brief neutral gap between thumb taps. A long straight ride
      // ends the carve: two unrelated turns must not count as a cutback.
      r.neutralTime += dt;
      if (r.neutralTime >= 0.24) clearArc(r);
    }
    if (hold && !r.jumpInputConsumed && !pop)
      r.charge = Math.min(1, r.charge + dt * 2.3);
    if (pop && !r.jumpInputConsumed && r.charge > 0.06) {
      // The riding board is moving vertically with the water. A pop is an
      // impulse relative to that motion, not an absolute world-Y speed:
      // dH/dt = partial H/partial t + gradient H · horizontal velocity.
      const faceVelocity =
        wave.heightRate +
        r.speed *
          (wave.dx * Math.sin(r.heading) + wave.dz * Math.cos(r.heading));
      const lift = Math.max(0, wave.height);
      // Specialize the board's pop impulse, never the wave velocity
      // inherited at takeoff. Every board rides the same ocean.
      const impulse =
        2.1 + 1.7 * r.charge + lift * 0.8 + wave.crest * 1.85 + r.speed * 0.04;
      r.vertical = faceVelocity + impulse * handling.lift;
      r.air = 0.01;
      r.charge = 0;
      if (hold) r.jumpInputConsumed = true;
      clearArc(r);
      r.spin = 0;
      r.grab = false;
    }
    if (!hold || r.jumpInputConsumed) r.charge = 0;
  }
  r.x += Math.sin(r.heading) * r.speed * dt;
  r.z += Math.cos(r.heading) * r.speed * dt;
  return event;
}

// Project a board out of a solid shoreline before deflecting its inward
// velocity. A shallow contact keeps the tangent and most of its speed; a
// square hit loses much more. Unlike snapping to a radial heading, the
// result lets a rider keep carving alongside an island.
export function deflect(r: Ride, nx: number, nz: number) {
  const vx = Math.sin(r.heading),
    vz = Math.cos(r.heading);
  const inward = -(vx * nx + vz * nz);
  if (inward <= 0) return 0;
  const side = vx * nz - vz * nx;
  // Head-on approaches have no tangent to preserve. Honor the rider's
  // lean to choose the escape direction, with a stable default.
  const sign =
    Math.abs(side) > 0.035 ? Math.sign(side) : -Math.sign(r.lean || 1);
  const out = 0.1 + 0.3 * inward;
  const tangent = Math.sqrt(1 - out * out) * sign;
  r.heading = Math.atan2(nx * out + nz * tangent, nz * out - nx * tangent);
  r.speed = Math.max(2.2, r.speed * (1 - 0.5 * inward ** 1.2));
  if (inward > 0.6) {
    r.lean *= 0.4;
    clearArc(r);
  }
  return inward;
}

export function resolveIslandContact(
  r: Ride,
  island: { x: number; z: number; r: number },
  event?: RideEvent,
) {
  const dx = r.x - island.x,
    dz = r.z - island.z;
  const d = Math.hypot(dx, dz);
  if (d >= island.r + 0.65) return false;
  // Handle an exact center placement without leaving the board inside land.
  const nx = d ? dx / d : -Math.sin(r.heading);
  const nz = d ? dz / d : -Math.cos(r.heading);
  r.x = island.x + nx * (island.r + 0.68);
  r.z = island.z + nz * (island.r + 0.68);
  const impact = deflect(r, nx, nz);
  if (r.air > 0 || event?.kind === "landing") {
    // Don't bank an aerial that strikes land, including one that crossed
    // the water surface on this same simulation tick.
    if (event?.kind === "landing") {
      r.score -= event.points;
      if (Math.abs(event.halfTurns) % 2 === 1) r.switchStance = !r.switchStance;
    }
    r.air = r.vertical = r.spin = r.charge = 0;
    r.grab = false;
    r.compression = Math.max(r.compression, 0.7);
    r.recovery = Math.max(r.recovery, 0.55);
    r.speed = Math.min(3.4, r.speed);
    r.message = "Shore break! Paddle back in";
    r.notice = 1.8;
    clearArc(r);
  } else if (impact > 0.35) {
    r.message = "Shore break · carve back into open water";
    r.notice = 1.4;
  }
  return true;
}

export function resolveOuterSwell(r: Ride, boundary: number) {
  const d = Math.hypot(r.x, r.z);
  if (d <= boundary) return false;
  const nx = -r.x / d,
    nz = -r.z / d;
  r.x = -nx * (boundary - 0.08);
  r.z = -nz * (boundary - 0.08);
  deflect(r, nx, nz);
  return true;
}
