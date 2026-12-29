import { primaryPhase, type Ride, type surface } from "./ride";

type Wave = ReturnType<typeof surface>;
// Compare the identity of the moving crests, not world distance.
export function transferCrest(r: Ride) {
  const phase = primaryPhase(r.x, r.z, r.elapsed);
  if (Math.sin(phase) < 0.45) return;
  return Math.round((phase - Math.PI / 2) / (2 * Math.PI));
}

type Move = "Foam climb" | "Floater" | "Straight air" | "Air grab";

// Read the moving lip in board space. Skimming across it and driving up
// the ramp have different vertical velocities even at identical speeds.
export function lipMove(r: Ride, wave: Wave): Move | undefined {
  if (wave.crest < 0.25 || wave.height < 0.48 || r.speed < 5.5) return;
  const rise =
    wave.heightRate +
    r.speed * (wave.dx * Math.sin(r.heading) + wave.dz * Math.cos(r.heading));
  if (rise < -0.18) return;
  if (rise < 0.92 || r.speed < 7.5 || Math.abs(r.lean) > 0.32) return "Floater";
  return r.speed >= 9.3 && wave.height >= 0.84 ? "Air grab" : "Straight air";
}

export function waveTricks() {
  let carved = -Infinity,
    ready = 0,
    until = 0,
    active: Move | undefined;
  function reset(time: number) {
    active = undefined;
    carved = -Infinity;
    ready = time + 1.1;
  }
  function update(
    r: Ride,
    enabled: boolean,
    manual: boolean,
    tube: boolean,
    sample: typeof surface,
    wet: (x: number, z: number) => number,
  ) {
    if (manual || r.recovery) {
      reset(r.elapsed);
      return;
    }
    if (r.air) return;
    if (tube) {
      reset(r.elapsed);
      return;
    }
    if (Math.abs(r.lean) > 0.58 && r.speed > 7) carved = r.elapsed;
    if ((active === "Floater" || active === "Foam climb") && r.elapsed < until)
      return;
    active = undefined;
    if (!enabled || r.elapsed < ready || r.charge || r.jumpInputConsumed)
      return;
    const wave = sample(r.x, r.z, r.elapsed);
    const lip = lipMove(r, wave);
    const move =
      lip &&
      r.elapsed - carved < 1.15 &&
      Math.abs(r.lean) < 0.3 &&
      wave.crest > 0.52 &&
      r.speed > 7
        ? "Foam climb"
        : lip;
    if (!move) return;

    // Scan the landing run before committing. Keep control at the waterline.
    const dx = Math.sin(r.heading),
      dz = Math.cos(r.heading);
    const range = r.speed * (move === "Floater" ? 0.68 : 1.55) + 1.5;
    for (let d = 0; d <= range; d += 0.75)
      if (wet(r.x + d * dx, r.z + d * dz) < 0.72) return;
    active = move;
    ready = r.elapsed + 4.2;
    if (move === "Foam climb") {
      until = r.elapsed + 0.66;
      r.speed = Math.min(17, r.speed + 1.8);
      return;
    }
    if (move === "Floater") {
      until = r.elapsed + 0.66;
      return;
    }

    // Launch into the existing ballistic solver, retaining the ramp's rise.
    const rise = wave.heightRate + r.speed * (wave.dx * dx + wave.dz * dz);
    r.vertical = Math.min(6.25, rise + 2.75 + 0.075 * r.speed);
    r.air = 0.01;
    r.grab = move === "Air grab";
    r.spin = r.turn = r.direction = r.lastArc = r.neutralTime = 0;
  }
  return {
    update,
    reset,
    land(time: number) {
      active = undefined;
      ready = Math.max(ready, time + 1.1);
    },
    get move() {
      return active;
    },
    floatPose(time: number) {
      if (active !== "Floater" && active !== "Foam climb") return 0;
      return Math.sin(
        Math.PI * Math.min(1, Math.max(0, (until - time) / 0.66)),
      );
    },
  };
}
