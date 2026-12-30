import { MathUtils } from "three";
import type { Ride } from "./ride";

function site<K extends string>(
  kind: K,
  name: string,
  tag: string,
  x: number,
  z: number,
) {
  return { id: "stunt-" + kind, kind, name, tag, x, z, heading: 0 };
}
export const monster = site("monster", "Titan Drop", "Monster wave", -250, -97);
const lavaSite = site("lava", "Caldera Run", "Volcano surfing", -183, -296);
export const caldera = {
  x: lavaSite.x + 7.1,
  z: lavaSite.z + 16,
  radius: 5.45,
};
export const stuntSites = [
  site("fire", "Ember Tube", "Fire surfing", -67, -98),
  monster,
  site("heli", "Skyhook", "Helicopter drop", 16, -343),
  site("neon", "Afterglow", "Neon aerial", 141, -270),
  site("plane", "Wingtip Pass", "Plane flyby", 57, -416),
  site("escape", "Ink Strait", "Kraken escape", -150, -407),
  lavaSite,
  site("double", "Twin Hollows", "Double barrel", 76, -550),
];
type Site = (typeof stuntSites)[number];
export type RunKind = Site["kind"];
export type TubeSection = {
  x: number;
  start: number;
  length: number;
  fire: boolean;
  side: number;
  collapse: number;
};
const smooth = MathUtils.smoothstep;
export function stuntRun() {
  let waterStart = false;
  let place: Site | undefined, blocked: Site | undefined;
  let born = 0,
    along = 0,
    cross = 0,
    age = 0,
    flight = -1,
    landed = false,
    cleared = 0,
    inside = 0,
    section = 0;
  let result = "",
    finish = -1,
    slow = 0;
  let tube: TubeSection | undefined;
  function reset() {
    waterStart = false;
    place = blocked = undefined;
    born = along = cross = age = inside = cleared = section = slow = 0;
    flight = finish = -1;
    tube = undefined;
    result = "";
    landed = false;
  }
  function begin(p: Site, t: number) {
    reset();
    place = blocked = p;
    born = t;
  }
  function start(id: string) {
    reset();
    const p = stuntSites.find((s) => s.id === id);
    if (p) begin(p, 0);
  }
  function end(r: Ride, success: boolean) {
    if (!place || finish >= 0) return;
    result = success ? place.name + " · Landed" : "Run missed";
    if (success && !["heli", "plane", "neon"].includes(place.kind))
      result = place.name + " · Clear";
    finish = age;
    if (success) r.speed = Math.min(17, r.speed + 2.1);
  }
  function tick(
    r: Ride,
    x: number,
    z: number,
    dt: number,
    available: boolean,
    drive: boolean,
    pop: boolean,
    automatic: boolean,
    cover: number,
  ) {
    if (blocked && Math.hypot(x - blocked.x, z - blocked.z) > 34)
      blocked = undefined;
    if (
      !place &&
      available &&
      drive &&
      !r.air &&
      !r.recovery &&
      Math.cos(r.heading) > 0.81
    ) {
      const p = stuntSites.find(
        (s) =>
          s !== blocked && Math.abs(x - s.x) < 1.7 && Math.abs(z - s.z) < 1.6,
      );
      if (p) {
        begin(p, r.elapsed);
        waterStart = true;
      }
    }
    tube = undefined;
    slow = 0;
    if (!place) return;
    const { kind } = place;
    age = r.elapsed - born;
    cross = x - place.x;
    along = z - place.z;
    if (
      !available ||
      Math.abs(cross) > 9 ||
      along < -5 ||
      along > 39 ||
      age > 28 ||
      (finish >= 0 && age - finish > 2.1)
    ) {
      place = undefined;
      result = "";
      return;
    }
    if (finish >= 0) return;
    // The outgoing current carries a pumping board across the trough.
    if (
      drive &&
      !r.air &&
      (kind === "monster" || kind === "escape" || kind === "double")
    ) {
      const target = kind === "monster" ? 14 : 11.5;
      r.speed += Math.max(0, target - r.speed) * (1 - Math.exp(-dt * 3));
    }
    if (r.recovery || Math.abs(cross) > 5.5 || along < -2) {
      end(r, false);
      return;
    }
    const aerial = kind === "plane" || kind === "neon";
    if (aerial) {
      if (flight < 0 && r.air && along > 1) flight = age;
      if (flight >= 0 && !r.air) landed = true;
      if (flight >= 0 && !landed)
        slow = smooth(r.air, 1, 3) * (1 - smooth(Math.abs(r.vertical), 0.8, 4));
      if (landed || along > 24)
        end(r, landed && age - flight > 0.54 && Math.abs(cross) < 4.1);
      if (
        flight < 0 &&
        automatic &&
        drive &&
        along > 6 &&
        along < 10 &&
        !r.air &&
        !r.charge
      ) {
        r.air = 0.01;
        r.vertical = kind === "plane" ? 9.8 : 10.6;
        r.spin = 0;
        flight = age;
        return "air";
      }
    }
    if (kind === "heli") {
      if (flight < 0) {
        const ready = waterStart ? age - 1.45 : age;
        if (
          ready > 0 &&
          (pop ||
            (automatic && (ready > 3.4 || (drive && ready > 1.85))) ||
            ready > 6.5)
        ) {
          r.vertical = -0.7;
          r.speed = 10.8;
          r.charge = 0;
          flight = age;
          return "air";
        }
        r.air =
          (12 + 0.16 * Math.sin(age * 3)) *
          (waterStart ? smooth(age, 0, 1.45) : 1);
        r.vertical = 0;
        r.speed = 3.6;
        r.z += r.speed * dt;
        r.elapsed += dt;
        return "carry";
      }
      slow = smooth(r.air, 1, 3) * (1 - smooth(r.air, 4, 9));
      if (!r.air) end(r, Math.abs(cross) < 2.7);
    }
    if (kind === "fire" || kind === "double" || kind === "escape") {
      const isDouble = kind === "double",
        second = isDouble && along > 13.3;
      const start = second ? 14 : 3,
        length = isDouble ? 9.8 : 15;
      if (second && !section) {
        section = 1;
        inside = 0;
      }
      tube = {
        x: place.x,
        start: place.z + start,
        length,
        side: second ? -1 : 1,
        fire: kind === "fire",
        collapse: kind === "escape" ? smooth(age, 1.45, 3.6) : 0,
      };
      if (cover > 0.36 && !r.air && r.speed > 3) inside += dt;
      else inside = 0;
      if (inside > 0.48 && cleared === section) cleared++;
      slow =
        kind === "escape"
          ? 0.54 * smooth(age, 2, 3) * (1 - smooth(age, 4.2, 5.2))
          : cover * 0.37;
      if (kind === "escape") {
        if (age > 7.4 || along >= 19)
          end(r, age <= 7.4 && along >= 19 && Math.abs(cross) < 2.8);
      } else if ((!isDouble || second) && along > start + length + 0.25)
        end(r, cleared === (isDouble ? 2 : 1));
    }
    if (kind === "lava") {
      if (Math.hypot(x - caldera.x, z - caldera.z) < caldera.radius + 0.01) {
        r.speed = 3;
        r.recovery = 0.8;
        r.heading = -0.78;
        end(r, false);
        return;
      }
      slow = 0.58 * smooth(along, 7, 11) * (1 - smooth(along, 11, 15));
      if (along >= 22) end(r, Math.abs(cross) < 3.2);
    }
    if (kind === "monster") {
      slow = 0.58 * smooth(along, 1, 3) * (1 - smooth(along, 3, 7));
      if (along >= 14) end(r, r.speed > 7);
    }
  }
  return {
    start,
    reset,
    tick,
    get site() {
      return place;
    },
    get slow() {
      return slow;
    },
    get tube() {
      return tube;
    },
    get along() {
      return along;
    },
    get time() {
      return age;
    },
    get flight() {
      return flight < 0 ? -1 : age - flight;
    },

    get carrying() {
      return place?.kind === "heli" && flight < 0 && finish < 0;
    },
    get mix() {
      return place
        ? smooth(age, 0, 0.6) *
            (finish < 0 ? 1 : 1 - smooth(age - finish, 0.15, 1.55))
        : 0;
    },
    get otherTube(): TubeSection | undefined {
      if (place?.kind !== "double" || !tube) return;
      return {
        ...tube,
        start: place.z + (section ? 3 : 14),
        side: section ? 1 : -1,
      };
    },
    get hint() {
      if (!place) return;
      if (result) return result;
      switch (place.kind) {
        case "double":
          return cleared === 1
            ? "One more tube"
            : cleared === 2
              ? "Ride out"
              : "Thread both curls";
        case "heli":
          return waterStart && age < 1.45
            ? "Lifting off"
            : flight < 0
              ? "Jump to drop"
              : "Land in the spray";
        case "plane":
        case "neon":
          return flight < 0 ? "Charge a jump" : undefined;
        case "escape":
          return "Outrun the Kraken";
        case "fire":
          return "Hold the line";
        case "lava":
          return "Pass the lava falls";
        case "monster":
          return "Race down the face";
      }
    },
  };
}
export type StuntRun = ReturnType<typeof stuntRun>;
