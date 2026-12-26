// Each term is amplitude, x frequency, z frequency and angular speed.
// The shader and rider use the same crests, including their sharp second harmonic.
export const swells = [
  [1.52, 0.066, 0.147, 1.04],
  [0.49, -0.124, 0.06, 0.68],
  [0.16, 0.31, -0.09, 1.48],
];
// Bend the primary swell along its crest. The renderer uses the same constants.
export const sweep = { x: 0.042, z: -0.019, speed: 0.18, amplitude: 0.69 };
export const lipStart = 0.86;
export const lipTop = 0.978;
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
    dz = 0;
  let crest = 0;
  for (let index = 0; index < swells.length; index++) {
    const [a, k, l, w] = swells[index];
    let p = k * x + l * z - w * time,
      kx = k,
      kz = l;
    if (index === 0) {
      const bend = sweep.x * x + sweep.z * z - sweep.speed * time;
      p += sweep.amplitude * Math.sin(bend);
      const derivative = sweep.amplitude * Math.cos(bend);
      kx += sweep.x * derivative;
      kz += sweep.z * derivative;
      crest = crestStrength(p);
    }
    height += a * (Math.sin(p) - 0.18 * Math.cos(2 * p));
    const slope = a * (Math.cos(p) + 0.36 * Math.sin(2 * p));
    dx += slope * kx;
    dz += slope * kz;
  }
  return { height, dx, dz, crest };
}
export type Ride = ReturnType<typeof newRide>;
export const newRide = (x: number, z: number, heading: number) => ({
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
  elapsed: 0,
  score: 0,
  message: "",
  notice: 0,
  recovery: 0,
  compression: 0,
  turn: 0,
  direction: 0,
  lastArc: 0,
  neutralTime: 0,
});

export const boardYaw = (r: Ride) =>
  r.heading + (r.switchStance ? Math.PI : 0) + r.spin;

// Discrete, one-tick scoring signals for optional courses. HUD messages can
// be overwritten by unrelated events (a gate, for instance) on the same tick.
export type RideEvent =
  | { kind: "landing"; halfTurns: number; grab: boolean; points: number }
  | { kind: "cutback"; points: number }
  | { kind: "wipeout" };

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
): RideEvent | undefined {
  if (!Number.isFinite(dt) || dt <= 0) return;
  let event: RideEvent | undefined;
  const previousTime = r.elapsed;
  r.elapsed += dt;
  r.compression *= Math.exp(-8 * dt);
  r.notice = Math.max(0, r.notice - dt);
  const wave = surface(r.x, r.z, r.elapsed);
  const vx = Math.sin(r.heading),
    vz = Math.cos(r.heading);
  if (r.recovery > 0) {
    r.recovery = Math.max(0, r.recovery - dt);
    return;
  }
  r.lean += (steer - r.lean) * (1 - Math.exp(-7 * dt));
  if (r.air > 0) {
    r.spin += steer * 5.4 * dt;
    r.grab ||= hold;
    // Keep the ballistic path in world space while the wave passes below.
    const oldSurface = surface(r.x, r.z, previousTime).height;
    r.x += vx * r.speed * dt;
    r.z += vz * r.speed * dt;
    const newSurface = surface(r.x, r.z, r.elapsed).height;
    const vertical = r.vertical;
    r.vertical -= 10 * dt;
    const closingSpeed = (newSurface - oldSurface) / dt - r.vertical;
    // Constant acceleration is known exactly between samples.
    r.air += (vertical + r.vertical) * 0.5 * dt + oldSurface - newSurface;
    if (r.air <= 0) {
      r.air = 0;
      r.compression = Math.min(1, Math.max(0.18, closingSpeed / 7));
      const halfTurns = Math.round(r.spin / Math.PI);
      const error = Math.abs(r.spin - halfTurns * Math.PI);
      if (error > 0.95) {
        r.recovery = 0.85;
        r.speed = 3;
        r.message = "Splash! Paddle back in";
        event = { kind: "wipeout" };
      } else {
        const points = 30 + Math.abs(halfTurns) * 90 + (r.grab ? 60 : 0);
        r.score += points;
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
    const drive = -(wave.dx * vx + wave.dz * vz) * 14;
    r.speed = Math.max(
      2.2,
      Math.min(
        17,
        r.speed + ((pump ? 4.3 : 1.0) + drive - r.speed * 0.36) * dt,
      ),
    );
    const turn = r.lean * (0.84 + r.speed * 0.042) * dt;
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
    if (hold) r.charge = Math.min(1, r.charge + dt * 2.3);
    if (pop && r.charge > 0.06) {
      const lift = Math.max(0, wave.height);
      r.vertical =
        2.1 + 1.7 * r.charge + lift * 0.8 + wave.crest * 1.85 + r.speed * 0.04;
      r.air = 0.01;
      clearArc(r);
      r.spin = 0;
      r.grab = false;
    }
    if (!hold) r.charge = 0;
  }
  r.x += Math.sin(r.heading) * r.speed * dt;
  r.z += Math.cos(r.heading) * r.speed * dt;
  return event;
}
