import * as T from "three";
import { Model, ground } from "./terrain";

// Original maintenance robots. No human faces or character assets.
export const stations: Record<
  string,
  { name: string; job: string; color: string }
> = {
  SPCX: { name: "Pip", job: "checks the launch campus", color: "#ff852b" },
  TSLA: { name: "Volt", job: "inspects the test circuit", color: "#ff4742" },
  NVDA: { name: "Bit", job: "carries chips across campus", color: "#99cf21" },
  AAPL: { name: "Dot", job: "checks the orchard path", color: "#a971ef" },
  MSFT: { name: "Patch", job: "checks the cloud campus", color: "#209df5" },
};
export function crew(parent: T.Group, id: string) {
  const station = stations[id];
  if (!station) return;
  const color = station.color,
    navy = "#142f4d",
    white = "#f2faff";
  const rig = new T.Group(),
    head = new T.Group(),
    body = new Model(),
    face = new Model();
  const sphere = new T.IcosahedronGeometry(0.5, 1);
  body.box(0, 0.35, 0, 0.32, 0.3, 0.23, white);
  body.box(0, 0.36, 0.12, 0.27, 0.16, 0.035, color);
  body.box(0, 0.36, 0.15, 0.13, 0.06, 0.022, navy);
  body.box(0, 0.37, -0.154, 0.25, 0.23, 0.13, navy);
  face.solid(sphere, 0, 0, 0, 0.52, 0.44, 0.43, color);
  face.box(0, 0, 0.122, 0.414, 0.25, 0.16, navy);
  face.box(0, 0.24, 0, 0.029, 0.14, 0.03, navy);
  face.solid(sphere, 0, 0.323, 0, 0.096, 0.096, 0.096, "#ffef83");
  head.position.y = 0.64;

  const eyes = new Model();
  const joints: T.Group[] = [];
  for (const side of [-1, 1]) {
    eyes.box(0.09 * side, 0, 0.213, 0.054, 0.098, 0.02, "#74ffe3");
    face.box(0.251 * side, 0, 0, 0.05, 0.14, 0.15, white);
    const leg = new Model(),
      arm = new Model();
    leg.box(0, -0.084, 0, 0.095, 0.2, 0.11, navy);
    leg.box(0, -0.178, 0.024, 0.138, 0.09, 0.194, color);
    arm.box(0, -0.086, 0, 0.092, 0.181, 0.112, color);
    arm.solid(sphere, 0, -0.195, 0, 0.137, 0.153, 0.14, navy);
    const hip = new T.Group(),
      shoulder = new T.Group();
    hip.position.set(side * 0.092, 0.225, 0);
    shoulder.position.set(side * 0.201, 0.46, 0);
    hip.add(leg.mesh());
    shoulder.add(arm.mesh());
    if (side === 1) {
      const tablet = new Model();
      tablet.box(0, -0.206, 0.091, 0.18, 0.039, 0.195, navy);
      tablet.box(0, -0.183, 0.091, 0.14, 0.014, 0.145, "#5fe2e6");
      shoulder.add(tablet.mesh());
    }
    joints.push(hip, shoulder);
    rig.add(hip, shoulder);
  }
  const lights = eyes.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  head.add(face.mesh(), lights);
  rig.add(head, body.mesh());
  rig.scale.setScalar(0.86);
  parent.add(rig);
  return (t: number) => {
    const phase = (t % 16) / 8,
      step = phase % 1,
      dir = phase < 1 ? 1 : -1;
    const walk =
      T.MathUtils.smoothstep(step, 0, 0.1) *
      (1 - T.MathUtils.smoothstep(step, 0.61, 0.74));
    const stride = Math.sin(10 * t) * walk;
    rig.position.set(
      dir * (T.MathUtils.smoothstep(step, 0, 0.74) - 0.5) * 3.88,
      ground + 0.075 + 0.029 * Math.abs(stride),
      2.31,
    );
    rig.rotation.y = dir * 1.31 * walk;
    head.rotation.y = 0.3 * Math.sin(t * 2);
    head.rotation.x = 0.22 * (1 - walk);
    lights.scale.y = Math.sin(t * 2.1) > 0.985 ? 0.08 : 1;
    joints[0].rotation.x = stride * 0.55;
    joints[2].rotation.x = -stride * 0.55;
    joints[1].rotation.x = -stride * 0.46 - (1 - walk) * 0.85;
    joints[3].rotation.x = -0.68 - (1 - walk) * 0.64;
    joints[1].rotation.z = -(1 - walk) * 0.4;
  };
}
