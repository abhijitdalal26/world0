import {
  audioLevels,
  defaultLevels,
  savedLevels,
  mixKey,
  type Levels,
} from "./audioLevels";
import { savedWeapon, weaponKey, type Weapon } from "./weapons";
import type { QuietMode } from "./quietRide";
import type { BossState } from "./kraken";
import type { Power } from "./powers";
import type { Aerial } from "./aerials";
import { findBoard, type BoardId } from "./loadout";
import type { RideEvent } from "./ride";

const boardKey = "world0.surf.board";
const trophyKey = "world0.surf.abyss";
function earnedTrophy() {
  try {
    return localStorage.getItem(trophyKey) === "1";
  } catch {
    return false;
  }
}
function savedBoard(): BoardId {
  try {
    const id = findBoard(localStorage.getItem(boardKey) ?? "").id;
    return id === "abyss" && !earnedTrophy() ? "compass" : id;
  } catch {
    return "compass";
  }
}
const bestKey = "world0.surf.best";
const empty = {
  weapon: "gun" as Weapon,
  score: 0,
  best: 0,
  combo: 0,
  charge: 0,
  boost: 0,
  message: "",
  points: 0,
  wipeout: false,
  offAxis: false,
  north: false,
  kite: false,
  peaceful: false,
  quiet: undefined as QuietMode | undefined,
  sunset: false,
  canRest: true,
  levels: defaultLevels,
  sound: true,
  music: true,
  automatic: true,
  storm: false,
  onArm: false,
  trophy: false,
  board: "compass" as BoardId,
  pickups: true,
  cooldown: 0,
  skill: undefined as BoardId | undefined,
  boss: undefined as BossState | undefined,
  stored: undefined as Power | undefined,
  active: undefined as Power | undefined,
  seconds: 0,
  blocked: false,
  move: "",
  barrel: "",
  air: "",
};

function readBest() {
  try {
    const best = Number(localStorage.getItem(bestKey));
    return Number.isSafeInteger(best) && best > 0 ? best : 0;
  } catch {
    return 0;
  }
}

function trickName(turns: number, grab: boolean) {
  const angle = Math.abs(turns) * 180;
  if (!angle) return grab ? "Grab" : "Clean air";
  return angle + "°" + (grab ? " + grab" : "");
}

// The simulation owns elapsed time. Only publish visible changes to React,
// even when a slow display runs several physics ticks between frames.
export function createRideScore() {
  let state = {
      ...empty,
      levels: savedLevels(),
      weapon: savedWeapon(),
      board: savedBoard(),
      trophy: earnedTrophy(),
    },
    chain = 0,
    deadline = 0,
    boostEnd = 0,
    clearAt = 0,
    inside = 0,
    barrelUntil = 0;
  const listeners = new Set<() => void>();
  function publish(patch: Partial<typeof empty>) {
    state = { ...state, ...patch };
    for (const listener of listeners) listener();
  }
  function reset() {
    inside = barrelUntil = 0;
    chain = deadline = boostEnd = clearAt = 0;
    publish({
      ...empty,
      peaceful: state.peaceful,
      levels: state.levels,
      sound: state.sound,
      music: state.music,
      automatic: state.automatic,
      pickups: state.pickups,
      board: state.board,
      weapon: state.weapon,
      trophy: state.trophy,
      best: Math.max(readBest(), state.best),
    });
  }
  function endChain() {
    inside = barrelUntil = 0;
    chain = deadline = boostEnd = clearAt = 0;
    publish({
      combo: 0,
      boost: 0,
      message: "",
      points: 0,
      wipeout: false,
      charge: 0,
      barrel: "",
      air: "",
      offAxis: false,
    });
  }
  function boostSeconds(time: number) {
    // Fractional tick times can leave a few extra ulps at a whole second.
    return Math.max(0, Math.ceil(boostEnd - time - 1e-9));
  }
  function record(event: RideEvent, time: number, aerial?: Aerial) {
    if (event.kind === "wipeout") {
      endChain();
      clearAt = time + 1.8;
      publish({ message: "Wipeout", wipeout: true });
      return;
    }
    chain = time < deadline ? chain + 1 : 1;
    deadline = time + 6;
    if (chain % 3 === 0) boostEnd = time + 4;
    const combo = Math.min(chain, 3);
    const points =
      (event.points + (aerial && event.kind === "landing" ? 150 : 0)) * combo;
    const score = state.score + points;
    const best = Math.max(state.best, score);
    if (best > state.best) {
      try {
        localStorage.setItem(bestKey, String(best));
      } catch {
        /* Session-only best when storage is blocked. */
      }
    }
    clearAt = time + 1.65;
    publish({
      score,
      best,
      combo,
      points,
      air: "",
      offAxis: false,
      wipeout: false,
      boost: boostSeconds(time),
      message:
        event.kind === "cutback"
          ? "Cutback"
          : (aerial ?? trickName(event.halfTurns, event.grab)),
    });
  }
  // Only sustained forward motion in the opening counts. A wave
  // passing over a stationary board or a wipeout can't earn an exit.
  function tube(time: number, dt: number, cover: number, moving: boolean) {
    let barrel = state.barrel;
    if (!moving) {
      inside = barrelUntil = 0;
      barrel = "";
    } else if (cover > 0.35) {
      inside += dt;
      if (inside >= 0.1) barrel = "In the barrel";
    } else {
      if (inside >= 0.55) {
        barrelUntil = time + 1.6;
        barrel = "Barrel ride";
      }
      inside = 0;
      if (time >= barrelUntil) barrel = "";
    }
    if (barrel !== state.barrel) publish({ barrel });
  }
  function frame(
    time: number,
    load: number,
    airborne: boolean,
    spin: number,
    grab: boolean,
  ) {
    const charge = Math.round(load * 20) / 20;
    const boost = boostSeconds(time);
    const combo = time < deadline ? state.combo : 0;
    const expired = state.message !== "" && time >= clearAt;
    // Match the physics tolerance so the cue tells players when to
    // release their turn, including while spinning back towards zero.
    const turns = Math.round(spin / Math.PI);
    const offAxis =
      airborne &&
      Math.abs(spin - turns * Math.PI) >
        findBoard(state.board).handling.landingWindow;
    const air = offAxis
      ? "Keep turning"
      : airborne && (turns || grab)
        ? trickName(turns, grab)
        : "";
    if (
      expired ||
      charge !== state.charge ||
      boost !== state.boost ||
      combo !== state.combo ||
      air !== state.air
    )
      publish({
        charge,
        boost,
        combo,
        air,
        offAxis,
        ...(expired ? { message: "", points: 0, wipeout: false } : {}),
      });
  }
  return {
    reset,
    record,
    frame,
    endChain,
    tube,
    setKite(kite: boolean) {
      if (kite !== state.kite) publish({ kite });
    },
    setNorth(north: boolean) {
      if (north !== state.north) publish({ north });
    },
    setWeapon(weapon: Weapon) {
      try {
        localStorage.setItem(weaponKey, weapon);
      } catch {
        /* Session only. */
      }
      publish({ weapon });
    },
    setBoard(board: BoardId) {
      try {
        localStorage.setItem(boardKey, board);
      } catch {
        /* Session only. */
      }
      publish({ board });
    },
    relaxation(
      quiet: QuietMode | undefined,
      peaceful: boolean,
      sunset: boolean,
      canRest: boolean,
    ) {
      if (
        quiet !== state.quiet ||
        peaceful !== state.peaceful ||
        sunset !== state.sunset ||
        canRest !== state.canRest
      )
        publish({ quiet, peaceful, sunset, canRest });
    },
    encounter(boss?: BossState, onArm = false) {
      if (boss?.hp === 0 && !state.trophy) {
        try {
          localStorage.setItem(trophyKey, "1");
        } catch {
          /* Keep it for the session. */
        }
        publish({ trophy: true });
      }
      if (boss !== state.boss || onArm !== state.onArm)
        publish({ boss, onArm });
    },
    ability(skill: BoardId | undefined, cooldown: number) {
      if (state.cooldown !== cooldown || state.skill !== skill)
        publish({ skill, cooldown });
    },
    setPickups: (pickups: boolean) => publish({ pickups }),
    power(
      stored: Power | undefined,
      active: Power | undefined,
      seconds: number,
      blocked: boolean,
    ) {
      if (
        stored !== state.stored ||
        active !== state.active ||
        seconds !== state.seconds ||
        blocked !== state.blocked
      )
        publish({ stored, active, seconds, blocked });
    },
    setStorm(storm: boolean) {
      if (storm !== state.storm) publish({ storm });
    },
    setAutomatic: (automatic: boolean) => publish({ automatic }),
    setMove(move: string) {
      if (state.move !== move) publish({ move });
    },
    setLevels(value: Levels) {
      const levels = audioLevels(value);
      publish({ levels });
      try {
        localStorage.setItem(mixKey, JSON.stringify(levels));
      } catch {
        // The mix still works for this session in private browsing.
      }
    },
    setMusic: (music: boolean) => publish({ music }),
    boosting: (time: number) => time < boostEnd,
    setSound: (sound: boolean) => publish({ sound }),
    getSnapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const rideHud = createRideScore();
