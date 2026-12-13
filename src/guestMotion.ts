import * as T from "three";
import { jointedFigure } from "./leaderMotion";

export function guestFigure(scene: T.Group, slug: string) {
  // Keep long hair behind the shoulders as the head tilts back.
  if (slug === "justine-ezarik") {
    const hair = scene.getObjectByName("Hair_back")!;
    hair.position.z -= 0.36;
    hair.position.y += 0.13;
    hair.scale.y *= 0.88;
    for (const name of ["Side_locks", "Side_locks001"]) {
      const lock = scene.getObjectByName(name)!;
      lock.scale.y *= 0.81;
      lock.position.y += 0.17;
      lock.position.z -= 0.16;
    }
  }
  return jointedFigure(scene);
}

// Each guest has a different opening beat, followed by a listening pose.
// The microphone is part of the left arm, so it follows the grip throughout.
const routines = {
  "lex-fridman": "Thoughtful pause",
  "dwarkesh-patel": "Follow-up question",
  "nikhil-kamath": "Curious tilt",
  "steven-bartlett": "Open invitation",
  "tim-ferriss": "Two beats",
  "marques-brownlee": "Camera intro",
  "linus-sebastian": "Big reveal",
  "arun-maini": "Show and tell",
  "justine-ezarik": "Hello wave",
  "gaurav-chaudhary": "Welcome",
  "kara-swisher": "Quick take",
  "nilay-patel": "Roundtable",
  "casey-newton": "Double take",
  "guy-raz": "Story arc",
  "jason-calacanis": "Pass the mic",
} as const;
export const animatedGuests = Object.keys(routines);
const pulse = (t: number, length: number) =>
  Math.sin(Math.PI * T.MathUtils.clamp(t / length, 0, 1)) ** 2;

export function guestMotion(model: T.Group, slug: string, side = 1) {
  const head = model.getObjectByName("Face")!,
    mic = model.getObjectByName("ShoulderL")!,
    hand = model.getObjectByName("ShoulderR")!;
  const id = animatedGuests.indexOf(slug);
  const greeting = routines[slug as keyof typeof routines];
  const height = model.scale.y;
  let start = -100,
    previous = -100,
    near = false;
  function greet(t: number) {
    start = t;
  }
  function update(t: number, pixels: number, yaw: number) {
    const close = pixels > (near ? 26 : 33);
    if (close && (!near || t - previous > 1) && t - start > 10)
      greet(t + 0.24 + 0.13 * (id % 5));
    near = close;
    previous = t;
    const k = T.MathUtils.smoothstep(pixels, 12, 30);
    const u = t - start,
      phase = t * (0.88 + 0.035 * (id % 7)) + id * 2.91;
    const intro = pulse(u, 3.5),
      listen = pulse(u - 2.35, 3.3);
    const idle = (1 - intro) * (1 - listen);
    const beat = pulse(phase % 12, 4) * idle;
    const glance = pulse((phase + 4) % 12, 3.7) * idle;
    const camera = T.MathUtils.clamp(
      Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      -0.46,
      0.46,
    );
    let lift = 0.5 * intro + 0.23 * glance,
      open = 0.06 + 0.06 * Math.sin(phase * 1.5);
    let turn =
      (camera - 0.07) * intro +
      side * (0.52 * listen + 0.36 * beat) -
      0.23 * glance;
    let tilt = side * (0.13 * listen + 0.08 * beat),
      pitch =
        -0.16 * intro +
        0.035 * Math.sin(phase * 1.6) +
        0.14 * listen * Math.sin(u * 5) +
        0.09 * beat * Math.sin(phase * 5);
    let reach = 0,
      offer = 0;
    switch (greeting) {
      case "Thoughtful pause":
        lift *= 0.72;
        pitch += 0.19 * pulse(u - 1, 1.8);
        turn += side * 0.24 * intro;
        break;
      case "Follow-up question":
        lift += 0.43 * pulse(u - 3.9, 2);
        open += 0.71 * pulse(u - 1, 2.2);
        break;
      case "Curious tilt":
        tilt -= 0.25 * intro;
        pitch += 0.12 * intro;
        break;
      case "Open invitation":
        open += 1.07 * intro;
        reach = 0.48 * intro;
        break;
      case "Two beats":
        open += 0.75 * (pulse(u - 0.4, 1.4) + pulse(u - 1.7, 1.4));
        break;
      case "Camera intro":
        turn -= 0.36 * pulse(u, 1.3);
        open += 0.81 * pulse(u - 1, 2.2);
        pitch += 0.13 * pulse(u - 1.6, 1.2);
        break;
      case "Big reveal":
        open += 1.46 * pulse(u - 0.7, 2.6);
        turn += 0.46 * intro;
        reach = 0.52 * intro;
        break;
      case "Show and tell":
        open += 1.08 * intro;
        turn += 0.51 * intro;
        pitch += 0.22 * intro;
        break;
      case "Hello wave":
        open += intro * (1.85 + 0.26 * Math.sin(11 * u));
        reach = 0.64 * intro;
        tilt += 0.12 * intro;
        break;
      case "Welcome":
        open += 1.17 * intro;
        pitch += 0.29 * pulse(u - 0.9, 1.6);
        break;
      case "Quick take":
        lift = 0.57 * pulse(u, 2.3) + 0.2 * glance;
        turn += side * 0.33 * pulse(u - 1.5, 2.2);
        break;
      case "Roundtable":
        turn += 0.52 * intro * Math.sin(2 * u);
        open += 0.5 * intro;
        break;
      case "Double take":
        turn += 0.48 * (pulse(u, 1.5) + pulse(u - 1.6, 1.7));
        tilt -= 0.17 * intro;
        break;
      case "Story arc":
        open += intro * (0.92 + 0.33 * Math.sin(3 * u));
        reach = 0.45 * intro;
        pitch += 0.12 * intro * Math.sin(4 * u);
        break;
      case "Pass the mic":
        offer = pulse(u - 1.8, 2.9);
        turn += side * 0.35 * offer;
        lift += 0.36 * offer;
        break;
    }
    head.rotation.set(k * pitch, k * turn, k * tilt);
    mic.rotation.set(
      -k * lift,
      k * (lift * 0.34 + side * 0.46 * offer),
      -k * 0.09 * offer,
    );
    hand.rotation.set(-k * (0.39 * open + 0.12 * reach), k * reach, k * open);
    model.scale.y = height * (1 + 0.009 * k * Math.sin(phase * 2));
  }
  return { update, greet, greeting };
}
