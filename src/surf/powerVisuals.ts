import * as T from "three";
import { findBoard } from "./loadout";
import type { ArenaPower, Power, powerRun } from "./powers";
import type { Ride } from "./ride";

const colors = {
  Lightning: "#86bbff",
  Aegis: "#59ffd2",
  Blast: "#ff8950",
  "High jump": "#ffb745",
  Glide: "#70eeff",
  Dive: "#6094ff",
  Surge: "#beff68",
};
const symbols = {
  Aegis:
    "M128 49L190 72V124Q190 170 128 209Q66 170 66 124V72ZM128 72V181Q168 152 168 124V88Z",
  Lightning: "M131 45L67 142H113L84 216L193 111H146L181 45Z",
  Blast:
    "M128 45L146 90L187 69L166 110L211 128L166 146L187 187L146 166L128 211L110 166L69 187L90 146L45 128L90 110L69 69L110 90ZM128 103A25 25 0 1 0 128 153A25 25 0 1 0 128 103Z",
  "High jump": "M66 121L128 61L190 121M66 183L128 123L190 183",
  Glide: "M55 94L128 121L201 94L161 140L128 171L95 140ZM128 124V164",
  Dive: "M58 62L128 118L198 62V104L128 160L58 104ZM58 136L128 192L198 136V166L128 222L58 166Z",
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
  else g.fill(icon, "evenodd");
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

// A segmented ring doubles as a refill timer. Each station owns one static
// index buffer so advancing the timer only changes the visible draw range.
function beacon(kind: ArenaPower) {
  const icon = token(kind);
  const group = new T.Group();
  const glow = new T.Mesh(
    new T.RingGeometry(0.56, 0.65, 64),
    new T.MeshBasicMaterial({
      color: colors[kind],
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  // Broken prismatic crown around the waterline, visible at grazing angles.
  const flecks = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: colors[kind] }),
    12,
  );
  const crystal = new T.Object3D();
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    crystal.position.set(0.61 * Math.cos(angle), 0.1, 0.61 * Math.sin(angle));
    crystal.scale.set(0.04, i % 3 === 0 ? 0.19 : 0.085, 0.04);
    crystal.updateMatrix();
    flecks.setMatrixAt(i, crystal.matrix);
  }
  group.add(icon, glow, flecks);
  return { group, icon, glow, flecks };
}

export function powerVisuals(parent: T.Group, scale: number) {
  const icons = {
    "High jump": token("High jump"),
    Glide: token("Glide"),
    Surge: token("Surge"),
    Dive: token("Dive"),
  };
  const stations = {
    Lightning: beacon("Lightning"),
    Blast: beacon("Blast"),
    Aegis: beacon("Aegis"),
  };
  const arena = new T.Group();
  arena.add(...Object.values(stations).map((s) => s.group));
  arena.visible = false;
  const blast = new T.Mesh(
    new T.TorusGeometry(1, 0.037, 5, 64),
    new T.MeshBasicMaterial({
      color: colors.Blast,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  blast.rotation.x = -Math.PI / 2;
  let lastBlast = -Infinity;
  blast.visible = false;
  parent.add(arena, blast);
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
    arena.visible = p.beacons.length > 0;
    for (const b of p.beacons) {
      const { group, icon, glow, flecks } = stations[b.kind];
      const x = b.x * scale,
        z = b.z * scale;
      const age = r.elapsed - b.readyAt;
      group.position.set(x, at(x, z) + 0.09, z);
      const pulse = Math.sin(age * 4);
      icon.visible = flecks.visible = b.ready;
      glow.material.opacity = b.ready ? 0.86 + 0.14 * pulse : 0.45;
      glow.geometry.setDrawRange(
        0,
        b.ready ? 384 : 6 * Math.floor(64 * (1 + age / b.cooldown)),
      );
      if (!b.ready) continue;
      flecks.rotation.y = age * 0.9;
      icon.position.y = 0.86 + 0.09 * pulse;
      icon.scale.setScalar((1.08 + 0.05 * pulse) * Math.min(1, age * 4));
      icon.material.opacity = p.stored || p.active ? 0.6 : 1;
    }
    if (p.active === "Blast") {
      if (!blast.visible) {
        lastBlast = r.elapsed;
        blast.position.set(r.x * scale, height + 0.09, r.z * scale);
      }
      const u = Math.min(1, (r.elapsed - lastBlast) / 0.85);
      blast.scale.setScalar(0.4 + 4.5 * u);
      blast.material.opacity = 1 - u;
    }
    blast.visible = p.active === "Blast";
    const skill = p.skillId;
    shield.visible =
      skill === "compass" || skill === "abyss" || p.active === "Aegis";
    if (shield.visible) {
      glow.material.color.set(
        p.active === "Aegis"
          ? colors.Aegis
          : skill === "abyss"
            ? colors.Lightning
            : "#ff873d",
      );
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
    const orbit = skill === "vector" || shield.visible;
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
        height + (p.active === "Dive" ? u * 1.45 : rise),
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
