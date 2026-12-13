import * as T from "three";
import { batchFigure } from "./batchFigure";

// Only these models have been checked for the matching Blender joints.
const greetings = {
  "elon-musk": "Wave",
  "jensen-huang": "Nod",
  "john-ternus": "Wave",
  "tim-cook": "Nod",
  "satya-nadella": "Wave",
  "andy-jassy": "Nod",
  "jeff-bezos": "Wave",
  "sundar-pichai": "Nod",
  "demis-hassabis": "Nod",
  "mark-zuckerberg": "Wave",
  "sam-altman": "Tilt",
  "greg-brockman": "Wave",
  "dario-amodei": "Nod",
  "daniela-amodei": "Wave",
  "lisa-su": "Tilt",
  "clay-magouyrk": "Nod",
  "mike-sicilia": "Wave",
  "larry-ellison": "Tilt",
  "marc-benioff": "Wave",
  "ted-sarandos": "Nod",
  "greg-peters": "Wave",
  "alex-norstrom": "Tilt",
  "gustav-soderstrom": "Nod",
  "daniel-ek": "Wave",
  "brian-chesky": "Tilt",
  "dara-khosrowshahi": "Wave",
  "steve-huffman": "Nod",
  "greg-abel": "Wave",
  "mukesh-ambani": "Tilt",
  "salil-parekh": "Nod",
  "k-krithivasan": "Wave",
  "lei-jun": "Tilt",
  "eddie-wu": "Wave",
  "masayoshi-son": "Nod",
  "c-c-wei": "Wave",
  "dave-limp": "Tilt",
  "anil-chakravarthy": "Nod",
  "tobias-lutke": "Wave",
} as const;
export const animatedLeaders = Object.keys(greetings);

// Bake rigid parts independently, retaining the three Blender pivots.
export function jointedFigure(scene: T.Group) {
  const head = scene.getObjectByName("Face")!;
  const left = scene.getObjectByName("ShoulderL")!;
  const right = scene.getObjectByName("ShoulderR")!;
  const grip = scene.getObjectByName("Grip");
  if (grip) left.attach(grip);
  const joints = [head, left, right].map((node) => {
    const part = new T.Group();
    // Preserve nonuniform Blender root scales without decomposing the transform.
    node.updateWorldMatrix(true, false);
    node.matrixAutoUpdate = false;
    node.matrix.copy(node.matrixWorld);
    part.add(node);
    const pivot = new T.Vector3().setFromMatrixPosition(node.matrix);
    const baked = batchFigure(part);
    baked.position.copy(pivot).negate();
    const joint = new T.Group();
    joint.position.copy(pivot);
    joint.name = node.name;
    joint.add(baked);
    return joint;
  });
  const body = batchFigure(scene);
  body.add(...joints);
  return body;
}

export function leaderMotion(model: T.Group, slug: string) {
  const head = model.getObjectByName("Face")!,
    left = model.getObjectByName("ShoulderL")!,
    right = model.getObjectByName("ShoulderR")!;
  const id = animatedLeaders.indexOf(slug);
  const greeting = greetings[slug as keyof typeof greetings];
  const wave = greeting === "Wave";
  const tilt = greeting === "Tilt";
  const scale = model.scale.y;
  let near = false,
    start = -100,
    last = -100,
    previous = -100;
  function greet(t: number) {
    start = t;
    last = t;
  }
  function update(t: number, pixels: number, yaw: number) {
    const close = pixels > (near ? 28 : 35);
    if (close && (!near || t - previous > 1) && t - last > 9)
      greet(t + 0.12 + (id % 4) * 0.23);
    previous = t;
    near = close;
    const level = T.MathUtils.smoothstep(pixels, 12, 30);
    const phase = t * (0.89 + 0.024 * (id % 10)) + id * 3.71;
    const elapsed = t - start;
    const pulse = (v: number, len: number) =>
      Math.sin(Math.PI * T.MathUtils.clamp(v / len, 0, 1)) ** 2;
    const hello = pulse(elapsed, 3.4) * level;
    const inspect = pulse((phase + 40) % 13, 3.8) * level * (1 - hello);
    const glance = 0.42 * Math.sin(phase * 0.91) * pulse(phase % 7, 5);
    const turn = T.MathUtils.clamp(
      Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      -0.49,
      0.49,
    );
    head.rotation.y =
      level * glance * (1 - hello) + hello * (turn - 0.07) - inspect * 0.39;
    head.rotation.x =
      0.035 * level * Math.sin(phase * 1.7) +
      inspect * 0.32 +
      hello * (-0.12 + (wave || tilt ? 0 : 0.19 * Math.cos(elapsed * 5.7)));
    head.rotation.z =
      level * 0.04 * Math.sin(phase * 1.2) +
      inspect * 0.065 +
      (tilt ? hello * 0.19 : 0);
    left.rotation.x = -0.028 * level * Math.sin(phase * 2) - inspect * 0.26;
    right.rotation.z =
      0.06 * level * (1 + Math.sin(phase * 1.65)) +
      (wave ? hello * (1.88 + 0.26 * Math.sin(elapsed * 10)) : 0);
    right.rotation.y = wave ? hello * 0.59 : 0;
    right.rotation.x = wave ? -hello * 0.5 : 0;
    model.scale.y = scale * (1 + level * 0.009 * Math.sin(phase * 2.1));
  }
  return { update, greet, greeting };
}
