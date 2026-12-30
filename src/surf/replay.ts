import { stuntSites } from "./stuntRuns";
import type { mapRider } from "./mapRider";

type Rider = ReturnType<ReturnType<typeof mapRider>["update"]>;
type Shot = { at: number; blob: Blob };
export type Clip = { frames: Shot[]; peak: number; title: string };
let latest: Clip | null = null;
const listeners = new Set<() => void>();
export function subscribeReplay(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export const lastReplay = () => latest;
function publish(clip: Clip | null) {
  latest = clip;
  listeners.forEach((fn) => fn());
}

// Record game time, not wall time. Only encode during a candidate take.
// Keep compressed frames so a phone never has to hold a movie of raw pixels.
export function replayCamera(mobile: boolean) {
  let stage: HTMLCanvasElement | undefined;
  let take: Clip | undefined,
    mode = "",
    age = 0,
    next = 0,
    pending = 0;
  let high = 0,
    landed = -1,
    previous = "",
    lastAge = -1,
    finished = false;

  let generation = 0;
  function reset() {
    generation++;
    take = stage = undefined;
    previous = mode = "";
    finished = false;
    publish(null);
  }
  function begin(kind: string, title: string) {
    mode = kind;
    take = { frames: [], title, peak: 0 };
    age = next = high = 0;
    landed = -1;
  }
  function complete() {
    const clip = take;
    take = undefined;
    if (!clip || clip.frames.length < 8) return;
    clip.frames.sort((a, b) => a.at - b.at);
    publish(clip);
  }
  function update(p: Rider, dt: number) {
    const site = p.stunt || "";
    // Keep the final attack as well as the collapse. An exposed crown
    // alone never replaces the previous highlight if the player retreats.
    if (p.finale >= 0 && !finished) {
      if (mode !== "crown" || !take) begin("finish", "Kraken falls");
      mode = "finish";
      if (take) take.peak = age + 0.42;
    } else if (p.boss?.vulnerable && mode !== "crown") {
      begin("crown", "Kraken falls");
    } else if (site && (site !== previous || p.stuntAge < lastAge))
      begin(
        "course",
        stuntSites.find((s) => s.kind === site)?.name ?? "Wave run",
      );
    else if (
      !site &&
      !take &&
      p.wet &&
      p.air > 0.12 &&
      p.vertical > 0 &&
      p.finale < 0
    )
      begin("air", "Free air");
    previous = site;
    lastAge = p.stuntAge;
    finished = p.finale >= 0;
    if (!take) return;
    age += dt;
    if (mode === "crown") {
      if (!p.boss?.vulnerable || age > 20) {
        take = undefined;
        mode = "";
      }
      return;
    }
    if ((age > 16 && mode !== "finish") || !p.wet) {
      take = undefined;
      return;
    }
    if (mode === "finish") {
      if (!finished || p.finale >= 5.1) complete();
    } else if (mode === "course") {
      if (!site || p.stuntFailed) {
        take = undefined;
        return;
      }
      if (p.stuntHit >= 0 && !high) take.peak = age - p.stuntHit;
      if (p.stuntHit >= 0.85) complete();
    } else if (!p.air) {
      if (high < 0.8 || p.recovery) {
        take = undefined;
        return;
      }
      if (landed < 0) landed = age;
      if (age - landed >= 0.76) complete();
    }
    if (take && mode !== "finish" && p.air > high) {
      high = p.air;
      take.peak = age;
    }
  }
  function capture(canvas: HTMLCanvasElement, low: boolean) {
    const clip = take;
    if (!clip || age < next || pending >= 2) return;
    const at = age,
      token = generation;
    const interval = 1 / (low ? 14 : mobile ? 22 : 30);
    next = Math.max(age, next + interval);
    stage ??= document.createElement("canvas");
    const scale = Math.min(
      1,
      (low ? 640 : mobile ? 896 : 1280) / Math.max(canvas.width, canvas.height),
    );
    const width = Math.round(canvas.width * scale),
      height = Math.round(canvas.height * scale);
    if (!width || !height) return;
    if (stage.width !== width || stage.height !== height) {
      stage.width = width;
      stage.height = height;
    }
    const ctx = stage.getContext("2d", { alpha: false });
    if (!ctx) return;
    // A cross-origin texture or a blocked encoder must never stop the ride.
    pending++;
    try {
      ctx.drawImage(canvas, 0, 0, width, height);
      stage.toBlob(
        (blob) => {
          pending--;
          if (!blob || token !== generation || clip !== take) return;
          clip.frames.push({ at, blob });
          while (
            clip.frames.length > (mobile ? 165 : 270) ||
            at - clip.frames[0].at > (mode === "crown" ? 2.1 : 9)
          )
            clip.frames.shift();
        },
        "image/jpeg",
        mobile ? 0.8 : 0.87,
      );
    } catch {
      pending = Math.max(0, pending - 1);
      take = stage = undefined;
    }
  }
  return { reset, update, capture };
}
