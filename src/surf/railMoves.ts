import { MathUtils } from "three";
import type { Ride, RideEvent, surface } from "./ride";
type Face = ReturnType<typeof surface>;
export type RailMove =
  "Snap" | "Roundhouse cutback" | "Tail slide" | "Layback" | "Off the lip";

// A turn needs a committed rail before a flick can release the tail.
// Angle is integrated by the board solver, independent of render rate.
export function railMoves() {
  let current: RailMove | undefined,
    start = -10,
    side = 0,
    previous = 0,
    last = -10,
    chain = "",
    duration = 0.6,
    release = 0;
  function reset() {
    current = undefined;
    start = last = -10;
    previous = release = 0;
    chain = "";
  }
  function tick(
    r: Ride,
    steer: number,
    w: Face | undefined,
    event: RideEvent | undefined,
    enabled: boolean,
  ) {
    if (!enabled || r.recovery || r.elapsed < start) {
      reset();
      return;
    }
    if (r.air) {
      current = undefined;
      return;
    }
    const t = r.elapsed,
      bank = Math.abs(r.lean),
      reversal = steer * r.lean < -0.58;
    if (event?.kind === "landing") {
      if (
        t - last < 3.5 &&
        chain &&
        !chain.endsWith("Landing") &&
        r.touchError < 0.32
      ) {
        chain = chain.split(" → ").at(-1) + " → Landing";
        last = t;
      } else {
        chain = "";
        last = -10;
      }
      return;
    }
    if (!w || t - start < duration + 0.35 || r.speed < 6.2) {
      previous = r.lean;
      return;
    }
    const slope = w.dx * Math.sin(r.heading) + w.dz * Math.cos(r.heading);
    const lip = w.crest > 0.38 && w.height > 0.36;
    let name: RailMove | undefined;
    if (event?.kind === "cutback" && w.height > 0.1 && bank > 0.82)
      name = "Roundhouse cutback";
    else if (reversal && Math.abs(previous) > 0.65 && lip) name = "Snap";
    else if (
      lip &&
      bank > 0.76 &&
      r.turn > 0.41 &&
      w.heightRate + slope * r.speed > 0.48
    )
      name = "Off the lip";
    else if (
      steer === 0 &&
      bank > 0.7 &&
      r.turn > 0.53 &&
      r.speed > 9.4 &&
      w.crest > 0.18
    )
      name = "Tail slide";
    else if (bank > 0.91 && r.turn > 1.12 && slope < -0.045 && w.height > 0.15)
      name = "Layback";
    previous = r.lean;
    if (!name || (name === current && t - start < 2.6)) return;
    chain =
      t - last < 3.5 && current && current !== name
        ? current + " → " + name
        : name;
    start = last = t;
    side = Math.sign(r.lean || steer);
    current = name;
    duration =
      name === "Roundhouse cutback"
        ? 0.93
        : name === "Layback"
          ? 0.85
          : name === "Snap"
            ? 0.44
            : 0.62;
    release =
      name === "Tail slide"
        ? 0.49
        : name === "Snap"
          ? 0.37
          : name === "Off the lip"
            ? 0.23
            : 0.12;
    if (name === "Tail slide") r.speed *= 0.956;
  }
  function pose(time: number) {
    const u = MathUtils.clamp((time - start) / duration, 0, 1);
    const amount = current ? Math.sin(Math.PI * u) ** 2 : 0;
    return {
      label: time - last < 1.08 ? chain : "",
      turn: side * amount * release,
      lay: current === "Layback" ? side * amount : 0,
      lift: current === "Off the lip" ? amount : 0,
      spray: amount * release,
      active: amount > 0.01,
    };
  }
  return {
    tick,
    pose,
    reset,
    blocking: (t: number) => !!current && t - start < duration,
  };
}
