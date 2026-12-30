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
export const monster = site("monster", "Titan Drop", "Cloud launch", -250, -97);
const lavaSite = site("lava", "Caldera Run", "Steam launch", -183, -296);
export const caldera = {
  x: lavaSite.x + 7.1,
  z: lavaSite.z + 16,
  radius: 5.45,
};
export const skyRing = site(
  "ring",
  "Crest Ring",
  "Wave launch",
  monster.x - 17,
  monster.z,
);
export const gate = { along: 12.1, height: 3.22, radius: 1.68 };
export const stuntSites = [
  site("fire", "Ember Tube", "Flame tunnel", -67, -98),
  monster,
  site("heli", "Skyhook", "Helicopter drop", 16, -343),
  site("neon", "Afterglow", "Aurora cork", 141, -270),
  site("plane", "Wingtip Pass", "Wing grind", 57, -416),
  site("escape", "Ink Strait", "Kraken escape", -150, -407),
  lavaSite,
  skyRing,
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
export const lips: Record<RunKind, number> = {
  ring: 8,
  monster: 6.75,
  lava: 13,
  escape: 9,
  plane: 6,
  neon: 6,
  fire: 16,
  double: 11.6,
  heli: 0,
};
const lift: Record<RunKind, number> = {
  ring: 11.6,
  monster: 17,
  lava: 14,
  escape: 15,
  plane: 10,
  neon: 13,
  fire: 10,
  double: 3.9,
  heli: 0,
};
export const wing = { catch: 0.78, release: 1.36, x: -1.13, halfWidth: 0.69 };
export function stuntRun() {
  let threaded = false,
    checked = false,
    lastZ = 0,
    lastX = 0,
    lastY = 0;
  let lip = 0,
    preload = 0,
    caught = false,
    railStart = 0,
    railSpeed = 0,
    hitStrength = 0;
  let variant = 0,
    serial = 0,
    rail = false,
    sent = false,
    grade = "";

  let waterStart = false,
    missed = false,
    prompt = "";
  let place: Site | undefined, blocked: Site | undefined;
  let born = 0,
    along = 0,
    cross = 0,
    age = 0,
    flight = -1,
    cleared = 0,
    inside = 0,
    section = 0;
  let result = "",
    finish = -1,
    slow = 0;
  let tube: TubeSection | undefined;
  function reset() {
    threaded = checked = false;
    preload = railSpeed = railStart = hitStrength = 0;
    caught = false;
    rail = sent = false;
    grade = "";

    waterStart = missed = false;
    prompt = "";
    place = blocked = undefined;
    born = along = cross = age = inside = cleared = section = slow = 0;
    flight = finish = -1;
    tube = undefined;
    result = "";
  }
  function begin(p: Site, t: number) {
    reset();
    variant = Math.sin(++serial * 2.4);
    lip = lips[p.kind] + 0.32 * variant;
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
    if (!success && r.air) {
      // step() holds the board still during recovery. Never start that
      // clock before the board has actually crossed the water surface.
      missed = true;
      return;
    }
    result = success ? place.name + " · Landed" : "Run missed";
    if (success && !["heli", "plane", "neon"].includes(place.kind))
      result = place.name + " · Clear";
    finish = age;
    hitStrength = Math.max(
      0.35,
      Math.min(1, r.compression + Math.abs(r.vertical) * 0.035),
    );
    if (success) {
      const offset = Math.abs(cross);
      const error = flight >= 0 ? r.touchError : 0;
      grade =
        offset < 0.58 && error < 0.22
          ? "Perfect"
          : offset > 1.65 || error > 0.72
            ? "Messy"
            : "Clean";
      r.speed =
        grade === "Messy"
          ? r.speed * 0.68
          : Math.min(19, r.speed + (grade === "Perfect" ? 5 : 1.8));
      if (grade === "Messy") r.compression = 1;
    } else {
      grade = "Wipeout";
      r.recovery = Math.max(0.85, r.recovery);
      r.speed = Math.min(r.speed, 3);
    }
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
    surfaceHeight = 0,
  ) {
    // A short turn back behind the wave is enough to retry the ring.
    if (
      blocked &&
      (Math.hypot(x - blocked.x, z - blocked.z) > 34 ||
        (blocked.kind === "ring" && z < blocked.z - 2))
    )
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
          s !== blocked &&
          Math.abs(x - s.x) < 1.7 &&
          (s.kind === "ring"
            ? z >= s.z - 1.6 && z <= s.z + lips.ring + 0.3
            : Math.abs(z - s.z) < 1.6),
      );
      if (p) {
        begin(p, r.elapsed);
        waterStart = true;
      }
    }
    tube = undefined;
    prompt = "";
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
      grade = "";
      finish = -1;
      place = undefined;
      result = "";
      return;
    }
    if (finish >= 0) return;
    if (missed) {
      if (!r.air) end(r, false);
      return;
    }
    // The outgoing current carries a pumping board across the trough.
    if (
      drive &&
      !r.air &&
      (kind === "ring" ||
        kind === "monster" ||
        kind === "escape" ||
        kind === "double")
    ) {
      const target = kind === "monster" ? 14 : 11.5;
      r.speed += Math.max(0, target - r.speed) * (1 - Math.exp(-dt * 3));
    }
    // Let a free rider carve away from the approach without a forced wipeout.
    if (
      waterStart &&
      kind === "ring" &&
      flight < 0 &&
      !r.air &&
      (Math.abs(cross) > 3.1 || Math.cos(r.heading) < 0.3 || along < -1.9)
    ) {
      reset();
      return;
    }
    if (r.recovery || Math.abs(cross) > 5.5 || along < -2) {
      end(r, false);
      return;
    }
    const offset = Math.abs(cross);
    const f = flight < 0 ? -1 : age - flight;
    if (
      kind === "lava" &&
      Math.hypot(x - caldera.x, z - caldera.z) < caldera.radius + 0.01
    ) {
      r.heading = -0.78;
      end(r, false);
      return;
    }
    if (kind === "ring") {
      // Test the board centre where the flight segment crosses the ring plane.
      const y = r.air * 0.32 + surfaceHeight + 0.16;
      if (!checked && along >= gate.along) {
        checked = true;
        if (flight >= 0 && r.air && lastZ < gate.along) {
          const u = (gate.along - lastZ) / (along - lastZ);
          threaded =
            Math.hypot(
              MathUtils.lerp(lastX, cross, u),
              MathUtils.lerp(lastY, y, u) - gate.height,
            ) <
            gate.radius - 0.18;
        }
        if (!threaded) {
          end(r, false);
          return;
        }
      }
      lastZ = along;
      lastX = cross;
      lastY = y;
    }
    // Small offsets in the break keep repeat visits distinct without moving the sites.
    // Load the back foot by time to contact, even at full boost.
    const until = (lip - along) / (Math.max(4, r.speed) * 0.32);
    preload =
      flight < 0 && drive && !r.air && kind !== "heli"
        ? smooth(0.57 - until, 0, 0.4) * (1 - smooth(-until, 0, 0.32))
        : 0;
    if (kind !== "heli" && flight < 0) {
      const ready = (kind !== "fire" && kind !== "double") || cleared === 1;
      if (ready && !r.air && drive && (!automatic || r.charge > 0)) {
        if (until < 1.1 && along <= lip + 2.6) {
          prompt =
            r.charge > 0.06 && along >= lip - 1.35
              ? "Release Jump"
              : "Hold Jump";
        }
      }
      // Evaluate the charged release at the lip, before step() combines
      // the impulse with the world velocity of a steep, falling crest.
      const release = pop && !r.air && !r.jumpInputConsumed && r.charge > 0.06;
      const manual =
        ready &&
        (release || (r.air > 0 && r.vertical > 0)) &&
        along > lip - 1.5 &&
        along < lip + 2.6;

      if (
        manual ||
        (ready &&
          automatic &&
          drive &&
          along >= lip &&
          along < lip + 2.6 &&
          !r.air &&
          !r.charge)
      ) {
        r.air = Math.max(0.01, r.air);
        r.spin = 0;
        r.vertical =
          lift[kind] +
          0.36 * variant +
          (manual
            ? release
              ? 1.6 * r.charge
              : Math.min(1.6, r.vertical * 0.14)
            : 0);
        r.charge = 0;
        r.grab = false;
        preload = 0;
        r.speed = Math.max(r.speed, kind === "escape" ? 12 : 10);
        flight = age;
        if (kind === "plane") {
          railStart = along;
          railSpeed = r.speed * 0.32;
        }
        return "air";
      }
    }
    // The wing has a fixed lateral path. A missed intercept cannot snap
    // back onto the plane while it is passing underneath the rider.
    if (kind === "plane" && f >= wing.catch && !sent) {
      if (!caught) {
        caught = true;
        rail = r.air > 0 && offset < wing.halfWidth;
      }
      if (rail && r.air) {
        if (offset >= wing.halfWidth) {
          rail = false;
          return;
        }
        if (f < wing.release) {
          r.vertical = 0.083;
          slow = 0.7;
        } else {
          sent = true;
          r.vertical = 8.2;
          r.speed = Math.min(16, r.speed + 3);
          return "air";
        }
      }
    }
    if (
      kind === "escape" &&
      along > 5 &&
      along < 9 &&
      offset > 1.25 + 0.36 * variant
    ) {
      end(r, false);
      return;
    }
    if (
      kind === "lava" &&
      along > 7 &&
      along < 10 &&
      cross < -1.45 + 0.32 * variant
    ) {
      end(r, false);
      return;
    }
    if (flight >= 0 && kind !== "double" && kind !== "heli") {
      if (!r.air) {
        end(
          r,
          age - flight > 0.54 &&
            offset < 3.4 &&
            (kind !== "ring" || threaded) &&
            (kind !== "plane" || rail) &&
            (kind !== "escape" || along > 16),
        );
        return;
      }
      slow = Math.max(
        slow,
        smooth(r.air, 1, 3) * (1 - smooth(Math.abs(r.vertical), 0.8, 4)),
      );
      if (kind !== "escape" && kind !== "fire") return;
    } else if (kind !== "double" && kind !== "heli" && along > lip + 3) {
      end(r, false);
      return;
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
          (43 + 0.16 * Math.sin(age * 3)) *
          (waterStart ? smooth(age, 0, 1.45) : 1);
        r.vertical = 0;
        r.speed = 3.6;
        r.z += r.speed * dt;
        r.elapsed += dt;
        return "carry";
      }
      if (f > 1.54 && !sent && r.air) {
        sent = true;
        return "deploy";
      }
      if (sent && r.air && r.vertical < -4)
        r.vertical +=
          (-4 - r.vertical) * (1 - Math.exp(-dt * 4.8 * smooth(f, 1.54, 2.15)));
      slow = 0.72 * smooth(r.air, 1, 4) * (1 - smooth(r.air, 6, 10));
      if (!r.air) end(r, Math.abs(cross) < 2.7);
    }
    if (kind === "escape") {
      slow = Math.max(
        slow,
        0.72 * smooth(along, 3, 5) * (1 - smooth(along, 8, 10)),
      );
      if (age > 9 && !r.air) end(r, false);
    }
    if (kind === "fire" || kind === "double") {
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
        collapse: isDouble && second ? smooth(along, 22.5, 24.2) : 0,
      };
      if (cover > 0.36 && !r.air && r.speed > 3) inside += dt;
      else inside = 0;
      if (inside > 0.48 && cleared === section) cleared++;
      slow = Math.max(slow, cover * 0.37);
      if (isDouble && second && along > start + length + 0.25)
        end(r, cleared === 2 && !r.air);
    }
  }
  return {
    start,
    reset,
    tick,
    get threaded() {
      return threaded && place?.kind === "ring";
    },
    get load() {
      return place && finish < 0 ? preload : 0;
    },

    get railStart() {
      return railStart;
    },
    get railSpeed() {
      return railSpeed;
    },
    get strike() {
      return place && finish >= 0 ? hitStrength : 0;
    },
    get grade() {
      return grade;
    },
    get impact() {
      return finish < 0 ? -1 : age - finish;
    },
    get variant() {
      return variant;
    },
    get grinding() {
      return rail && !sent && finish < 0;
    },
    get armTilt() {
      if (place?.kind !== "escape" || finish >= 0) return 0;
      const u = MathUtils.clamp((along - 4.65) / 4.43, 0, 1);
      return (
        ((-0.65 * 6 * u * (1 - u)) / 4.43) *
        (1 - smooth(Math.abs(cross), 0.34, 0.83))
      );
    },
    get armHeight() {
      return place?.kind === "escape" && finish < 0
        ? 0.65 *
            smooth(along, 4.65, 9.08) *
            (1 - smooth(along, 9.1, 11)) *
            (1 - smooth(Math.abs(cross), 0.34, 0.83))
        : 0;
    },
    get inverted() {
      return place?.kind === "double" && cleared === 2
        ? smooth(along, 18, 23.5)
        : 0;
    },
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
      if (missed) return "Brace for impact";
      if (prompt) return prompt;
      if (
        place.kind === "escape" &&
        along > 4.65 &&
        Math.abs(cross) < 0.83 &&
        flight < 0
      )
        return "Tentacle grind";
      if (flight >= 0 && place.kind !== "double")
        return {
          heli: sent ? "Kite catch" : "Sky roll",
          plane: sent ? "Wingtip spin" : rail ? "Wing grind" : "Catch the wing",
          escape: "Vault the jaws",
          neon: "Aurora cork",
          fire: "Fire flip",
          lava: "Steam rodeo",
          ring: threaded ? "Ring cleared" : "Through the ring",
          monster: "Cloud nine",
        }[place.kind];
      switch (place.kind) {
        case "ring":
          return "Ride the crest";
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
          return "Climb the crest";
      }
    },
  };
}
export type StuntRun = ReturnType<typeof stuntRun>;
