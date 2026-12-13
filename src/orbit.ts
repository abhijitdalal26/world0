import * as T from "three";
import { Model } from "./terrain";

export function orbitScale(span: number, inspecting: boolean) {
  return inspecting ? 0 : T.MathUtils.smoothstep(span, 115, 180);
}
export function orbit(camera: T.OrthographicCamera) {
  const m = new Model();
  m.box(0, 0, 0, 0.85, 0.8, 0.77, "#efad46");
  m.box(0, 0, 0.39, 0.71, 0.68, 0.13, "#dbe8ed");
  m.box(0, 0, 0.5, 0.41, 0.38, 0.16, "#354662");
  m.box(0, 0, 0, 3, 0.09, 0.09, "#abccd8");
  for (const side of [-1, 1]) {
    m.box(side * 1.43, 0, 0, 1.55, 0.94, 0.12, "#cfedf9");
    for (let i = 0; i < 5; i++)
      for (let j = -1; j <= 1; j++)
        m.box(
          side * (0.845 + i * 0.293),
          j * 0.289,
          0.081,
          0.267,
          0.264,
          0.065,
          j === 0 ? "#1e519e" : "#357dd9",
        );
  }
  m.box(0, 0.64, 0, 0.07, 0.6, 0.06, "#ffffff");
  m.box(0, 0.91, 0, 0.18, 0.18, 0.18, "#ff6245");
  const sat = m.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  sat.castShadow = false;
  camera.add(sat);
  return (
    t: number,
    span: number,
    w: number,
    h: number,
    inspecting: boolean,
  ) => {
    const strength = orbitScale(span, inspecting);
    sat.visible = strength > 0;
    if (!sat.visible) return;
    const a = ((t % 84) * Math.PI) / 42;
    const u = span / w;
    sat.position.set(
      0.44 * span * Math.cos(a),
      0.427 * h * u * Math.sin(a),
      -85 + 17 * Math.sin(a),
    );
    sat.scale.setScalar(
      Math.min(12, w / 66) * u * strength * (1 + 0.13 * Math.sin(a)),
    );
    sat.rotation.set(0.33 * Math.sin(a), 0.34 * Math.cos(a), a - 0.4);
  };
}
