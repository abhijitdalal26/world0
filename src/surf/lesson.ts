import type { RideEvent } from "./ride";

type LessonStage =
  | "paddle"
  | "carve"
  | "pop"
  | "grab"
  | "land"
  | "barrelReady"
  | "barrel"
  | "done";
export type Lesson = { stage: LessonStage; progress: number };
export const newLesson = (): Lesson => ({ stage: "paddle", progress: 0 });

export type LessonFrame = {
  onWater: boolean;
  paddle: boolean;
  /** Positive amount of heading change produced by a player's own steering. */
  carve: number;
  airborne: boolean;
  launched: boolean;
  grabbed: boolean;
  insideTube: boolean;
  event?: RideEvent;
};

const paddleSeconds = 0.7,
  carveRadians = 0.32,
  tubeSeconds = 2;
function next(lesson: Lesson, stage: LessonStage) {
  lesson.stage = stage;
  lesson.progress = 0;
}

// Lessons observe genuine inputs and simulation outcomes. They do not change
// handling, move the rider, grant points, or award stunt-card stamps.
export function advanceLesson(lesson: Lesson, frame: LessonFrame, dt: number) {
  if (dt <= 0 || !Number.isFinite(dt)) return;
  const landedGrab = frame.event?.kind === "landing" && frame.event.grab;
  switch (lesson.stage) {
    case "paddle":
      if (frame.onWater && frame.paddle) lesson.progress += dt;
      if (lesson.progress >= paddleSeconds - 1e-6) next(lesson, "carve");
      break;
    case "carve":
      if (frame.onWater) lesson.progress += Math.max(0, frame.carve);
      if (lesson.progress >= carveRadians - 1e-6) next(lesson, "pop");
      break;
    case "pop":
      if (frame.launched && frame.airborne) next(lesson, "grab");
      break;
    case "grab":
      if (landedGrab) next(lesson, "barrelReady");
      else if (frame.airborne && frame.grabbed) next(lesson, "land");
      break;
    case "land":
      if (landedGrab) next(lesson, "barrelReady");
      else if (!frame.airborne) next(lesson, "grab");
      break;
    case "barrel":
      lesson.progress = frame.insideTube ? lesson.progress + dt : 0;
      if (lesson.progress >= tubeSeconds - 1e-6) next(lesson, "done");
      break;
  }
}

/** The rider explicitly opts into, or retries, the existing barrel approach. */
export function beginBarrelLesson(lesson: Lesson) {
  if (lesson.stage !== "barrelReady" && lesson.stage !== "barrel") return false;
  next(lesson, "barrel");
  return true;
}

export function lessonPrompt(lesson: Lesson, airborne: boolean) {
  switch (lesson.stage) {
    case "paddle":
      return {
        number: 1,
        title: "Catch the swell",
        hint: "Hold Drive (W or ↑).",
        max: paddleSeconds,
      };
    case "carve":
      return {
        number: 2,
        title: "Carve a turn",
        hint: "Keep driving and hold a steering arrow (A/D).",
        max: carveRadians,
      };
    case "pop":
      return {
        number: 3,
        title: "Pop off the wave",
        hint: "Hold Jump (Space) to charge, then release.",
      };
    case "grab":
      return {
        number: 4,
        title: "Grab the board",
        hint: airborne
          ? "Hold Jump again while airborne."
          : "Pop again, then hold Jump in the air.",
      };
    case "land":
      return {
        number: 5,
        title: "Stick the landing",
        hint: "Release steering. Let the board touch the water.",
      };
    case "barrelReady":
      return {
        number: 6,
        title: "Optional: the barrel",
        hint: "Try the curling wave, or end via Pause.",
        action: "Try the barrel →",
      };
    case "barrel":
      return {
        number: 6,
        title: "Ride the barrel",
        hint: "Drive into the curl and stay inside for 2s.",
        max: tubeSeconds,
        action: "Retry approach",
      };
    case "done":
      return null;
  }
}
