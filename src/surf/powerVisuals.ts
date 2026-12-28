import * as T from "three";
import { findBoard } from "./loadout";
import type { Power, powerRun } from "./powers";
import type { Ride } from "./ride";

const colors = { "High jump": "#ffb745", Glide: "#70eeff", Surge: "#beff68" };
const symbols = {
  "High jump": "M66 121L128 61L190 121M66 183L128 123L190 183",
  Glide: "M55 94L128 121L201 94L161 140L128 171L95 140ZM128 124V164",
  Surge: "M148 48L82 141H132L108 208L185 108H134Z",
};
function token(kind: Power) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d")!;
  g.shadowColor = colors[kind];
  g.shadowBlur = 20;
  g.strokeStyle = colors[kind];
  g.lineWidth = 11;
  g.fillStyle = "#07283ce8";
  g.beginPath();
  g.arc(128, 128, 99, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.shadowBlur = 0;
  g.lineWidth = 3;
  g.strokeStyle = "white";
  g.stroke();
  g.lineWidth = 16;
  g.lineJoin = g.lineCap = "round";
  g.strokeStyle = g.fillStyle = colors[kind];
  const icon = new Path2D(symbols[kind]);
  if (kind === "High jump") g.stroke(icon);
  else g.fill(icon);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  );
  mesh.onBeforeRender = (_, __, camera) => {
    mesh.quaternion.copy(camera.quaternion);
    mesh.updateMatrixWorld();
  };
  return mesh;
}

export function powerVisuals(parent: T.Group, scale: number) {
  const icons = {
    "High jump": token("High jump"),
    Glide: token("Glide"),
    Surge: token("Surge"),
  };
  const ring = new T.Mesh(
    new T.TorusGeometry(0.4, 0.014, 6, 48),
    new T.MeshBasicMaterial(),
  );
  ring.rotation.x = Math.PI / 2;
  const shield = new T.Group();
  const rim = new T.Mesh(
    new T.TorusGeometry(0.51, 0.012, 8, 72),
    new T.MeshBasicMaterial({ color: "#fffcc8" }),
  );
  const glow = new T.Mesh(
    new T.TorusGeometry(0.51, 0.058, 8, 72),
    new T.MeshBasicMaterial({
      color: "#ff873d",
      transparent: true,
      opacity: 0.4,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  shield.add(rim, glow);
  shield.rotation.x = Math.PI / 2;
  const traces = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial(),
    36,
  );
  const skillColor = new T.Color(),
    powerColor = new T.Color();
  traces.frustumCulled = false;
  const speck = new T.Object3D();
  parent.add(...Object.values(icons), ring, shield, traces);
  return (
    p: ReturnType<typeof powerRun>,
    r: Ride,
    height: number,
    at: (x: number, z: number) => number,
  ) => {
    const spot = p.pickup;
    for (const icon of Object.values(icons)) icon.visible = false;
    ring.visible = !!spot;
    if (spot) {
      const icon = icons[spot.kind];
      const x = spot.x * scale,
        z = spot.z * scale,
        y = at(x, z);
      const age = r.elapsed - spot.born;
      icon.visible = true;
      icon.position.set(x, y + 0.68 + 0.07 * Math.sin(3 * r.elapsed), z);
      icon.scale.setScalar(
        (0.81 + 0.05 * Math.sin(4 * age)) * Math.min(1, age * 3),
      );
      ring.position.set(x, y + 0.06, z);
      ring.material.color.set(colors[spot.kind]);
      ring.scale.setScalar(1 + 0.2 * Math.sin(4 * age));
    }
    const skill = p.skillId;
    shield.visible = skill === "compass";
    if (shield.visible) {
      const pulse = Math.sin(5 * r.elapsed);
      shield.position.set(
        r.x * scale,
        height + 0.16 + 0.06 * pulse,
        r.z * scale,
      );
      shield.scale.setScalar(1 + 0.04 * pulse);
      glow.material.opacity = 0.45 + 0.18 * pulse;
    }
    traces.visible = !!p.active || !!skill;
    if (!p.active && !skill) return;
    if (skill) skillColor.set(findBoard(skill).accent);
    if (p.active) powerColor.set(colors[p.active]);
    const flying = p.active === "Glide" || skill === "aurora";
    const orbit = skill === "vector" || skill === "compass";
    const dx = Math.sin(r.heading),
      dz = Math.cos(r.heading);
    for (let j = 0; j < traces.count; j++) {
      const u = (j / traces.count + r.elapsed * 1.9) % 1;
      const angle = j * 2.4 + r.elapsed * 5;
      const width = orbit
        ? 0.5 * Math.sin(angle)
        : (0.11 + u * (flying ? 0.68 : 0.29)) * (j % 2 ? 1 : -1);
      const back = orbit
        ? 0.5 * Math.cos(angle)
        : 0.23 + u * (skill === "manta" ? 1.7 : 1.15);
      const rise = orbit
        ? u * 0.48
        : skill === "daybreak"
          ? -u * 0.78
          : 0.04 + 0.06 * Math.sin(j * 8 + u * 5);
      speck.position.set(
        r.x * scale + dz * width - dx * back,
        height + rise,
        r.z * scale - dx * width - dz * back,
      );
      speck.rotation.y = r.heading + (orbit ? Math.PI / 2 - angle : 0);
      const size = 0.018 * (1 - u);
      speck.scale.set(size, size, size * 6);
      speck.updateMatrix();
      traces.setMatrixAt(j, speck.matrix);
      traces.setColorAt(
        j,
        p.active && (!skill || j % 4 < 2) ? powerColor : skillColor,
      );
    }
    traces.instanceColor!.needsUpdate = true;
    traces.instanceMatrix.needsUpdate = true;
  };
}
