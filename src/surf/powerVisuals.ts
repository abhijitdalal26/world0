import { boardTrail } from "./boardTrail";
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
  // The protective field is transparent through its centre so the rider stays visible.
  const field = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { ink: { value: new T.Color() }, time: { value: 0 } },
    vertexShader: `varying float edge;varying vec3 local;
 void main(){vec4 v=modelViewMatrix*vec4(position,1.);
 edge=1.-clamp(dot(normalMatrix*normal/length(normalMatrix*normal),normalize(-v.xyz)),0.,1.);
 local=position;gl_Position=projectionMatrix*v;}`,
    fragmentShader: `uniform vec3 ink;uniform float time;varying float edge;varying vec3 local;
 void main(){float wave=.5+.5*sin(23.*local.y-time*4.+sin(6.*local.x+time));
 float a=pow(edge,2.6)*(.48+.31*wave)+.095*pow(wave,6.)*edge;
 gl_FragColor=vec4(ink+vec3(.25)*edge,a);
 #include <colorspace_fragment>
 }`,
  });
  shield.add(new T.Mesh(new T.SphereGeometry(0.48, 40, 24), field));
  const trail = boardTrail(parent, scale),
    tint = new T.Color();
  parent.add(...Object.values(icons), ring, shield);
  return (
    p: ReturnType<typeof powerRun>,
    r: Ride,
    height: number,
    at: (x: number, z: number) => number,
    disabled = false,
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
      field.uniforms.ink.value.set(
        p.active === "Aegis"
          ? colors.Aegis
          : skill === "abyss"
            ? colors.Lightning
            : "#ffba5b",
      );
      field.uniforms.time.value = r.elapsed;
      shield.position.set(r.x * scale, height + 0.205, r.z * scale);
      shield.scale.setScalar(1 + 0.025 * Math.sin(5 * r.elapsed));
    }
    const ink = p.active
      ? tint.set(colors[p.active])
      : skill
        ? tint.set(findBoard(skill).accent)
        : undefined;
    trail(r, height, ink, p.active === "Dive", disabled);
  };
}
