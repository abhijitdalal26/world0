// Stunt cards are opt-in and never change ride physics or grant points.
// Only outcomes produced by the ride simulation can stamp a card.
import type { RideEvent } from "./ride";

export const cards = [
  {
    id: "cutback",
    name: "Rail reversal",
    category: "01 / Carving",
    cue: "Build speed, hold a turn, then carve back the other way.",
    target: "Link a cutback",
  },
  {
    id: "grab",
    name: "Hold the rail",
    category: "02 / Freestyle",
    cue: "Charge Jump, release to pop, then hold Jump again in the air. Land clean.",
    target: "Land an aerial grab",
  },
  {
    id: "spin",
    name: "Switch landing",
    category: "03 / Rotation",
    cue: "Pop from a high crest. Steer in the air, release the turn near 180°, and land.",
    target: "Land a 180° or more",
  },
  {
    id: "tube",
    name: "Thread the curl",
    category: "04 / Barrel",
    cue: "Drive straight into the curling wave. Stay on the water under its lip for two seconds.",
    target: "Hold the tube for 2s",
  },
] as const;
export type CardId = (typeof cards)[number]["id"];
export const newObjective = (id: CardId) => ({ id, hold: 0, done: false });
export type Objective = ReturnType<typeof newObjective>;

export function advanceObjective(
  o: Objective,
  event: RideEvent | undefined,
  insideTube: boolean,
  dt: number,
): boolean {
  if (o.done) return false;
  switch (o.id) {
    case "cutback":
      o.done = event?.kind === "cutback";
      break;
    case "grab":
      o.done = event?.kind === "landing" && event.grab;
      break;
    case "spin":
      o.done = event?.kind === "landing" && Math.abs(event.halfTurns) >= 1;
      break;
    case "tube":
      o.hold = insideTube ? Math.min(2, o.hold + dt) : 0;
      o.done = o.hold >= 2 - 1e-6;
      break;
  }
  return o.done;
}
