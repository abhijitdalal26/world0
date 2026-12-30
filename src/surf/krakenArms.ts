import * as T from "three";
import type { Attack } from "./krakenAttacks";
import { poseSlam } from "./slamMotion";

const ARMS = 8;
const STEPS = 36;
const DOME = 3;
const LENGTH = STEPS + DOME + 1;

// One atlas for the riding surfaces and the wild arms. The seams are on
// the underside, hidden between the rows of suckers.
function skinAtlas(compact: boolean) {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = compact ? 512 : 1024;
  const c = canvas.getContext("2d")!;
  if (compact) c.scale(0.5, 0.5);
  let seed = 178;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let arm = 0; arm < 2; arm++) {
    c.save();
    c.translate(256 + 512 * arm, 0);
    const red = c.createLinearGradient(-256, 0, 256, 0);
    red.addColorStop(0, "#e8846f");
    red.addColorStop(0.15, "#dc5037");
    red.addColorStop(0.29, "#64152a");
    red.addColorStop(0.5, "#e34126");
    red.addColorStop(0.71, "#7e1d2b");
    red.addColorStop(0.85, "#dc5037");
    red.addColorStop(1, "#e8846f");
    c.fillStyle = red;
    c.fillRect(-256, 0, 512, 1024);
    for (let i = 0; i < (compact ? 1600 : 3900); i++) {
      const size = 0.8 + 14 * random() ** 4;
      c.fillStyle = i % 3 ? "#39041b53" : "#ffbb754d";
      c.beginPath();
      c.ellipse(
        random() * 490 - 245,
        random() * 1024,
        size,
        size * 1.45,
        random(),
        0,
        Math.PI * 2,
      );
      c.fill();
    }

    // Paint each fissure in layers, from the red halo to its hot core.
    c.lineJoin = "round";
    for (const side of [-1, 1]) {
      c.beginPath();
      let x = 72 * side;
      c.moveTo(x, 0);
      for (let y = 0; y < 1048; y += 13) {
        x =
          (arm ? 38 : 80) * side +
          Math.sin(y / 55) * 19 +
          24 * (random() - 0.5);
        c.lineTo(x, y);
        if (random() < 0.18) {
          c.lineTo(x + side * 18, y + 8);
          c.lineTo(x + side * 31, y - 3);
          c.lineTo(x + side * 54, y + 16);
          c.moveTo(x, y);
        }
      }
      for (const width of [17, 8, 4, 1.8]) {
        c.strokeStyle =
          width > 10
            ? "#fb240574"
            : width > 5
              ? "#ff5005"
              : width > 3
                ? "#ff9d14"
                : "#fff3a4";
        c.lineWidth = width;
        c.stroke();
      }
    }
    if (!arm) {
      // The tips remain visible through the chop as gold entry markers.
      const gold = c.createLinearGradient(0, 0, 0, 235);
      gold.addColorStop(0, "#fff595");
      gold.addColorStop(0.55, "#ffbc12");
      gold.addColorStop(1, "#ff860000");
      c.fillStyle = gold;
      c.fillRect(-256, 0, 512, 235);
      // Canvas y increases towards the root after CanvasTexture's flipY.
      for (let y = 102; y < 930; y += 146) {
        c.beginPath();
        c.moveTo(-43, y);
        c.lineTo(0, y + 32);
        c.lineTo(43, y);
        c.lineWidth = 27;
        c.strokeStyle = "#8a2016";
        c.stroke();
        c.lineWidth = 18;
        c.strokeStyle = "#ffb814";
        c.stroke();
        c.lineWidth = 8;
        c.strokeStyle = "#fff798";
        c.stroke();
      }
    }
    c.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = compact ? 2 : 4;
  return texture;
}

// The rim curls inward around a recessed, darker throat.
function sucker(compact: boolean) {
  const profile = [
    [0.78, -0.34, 0xb63730],
    [1, 0.28, 0xe96650],
    [0.86, 0.55, 0xffac86],
    [0.52, 0.61, 0xffc3a4],
    [0.38, 0.22, 0x912535],
    [0, 0.04, 0x380c21],
  ];
  // Preserve the outer rim and the dark recess, with fewer rings on small screens.
  if (compact) profile.splice(2, 1);
  const geometry = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    compact ? 6 : 10,
  );
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length / 3; i++) {
    new T.Color(profile[i % profile.length][2]).toArray(colors, 3 * i);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geometry;
}

function basalt() {
  const geometry = new T.ConeGeometry(0.6, 1.5, 5, 2, false)
    .translate(0, 0.51, 0)
    .toNonIndexed();
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const h = p.getY(i);
    const scale = h > 0 ? 1.46 : 1;
    p.setXYZ(i, p.getX(i) * scale, h, p.getZ(i) * scale + h * h * 0.3);
  }
  geometry.computeVertexNormals();
  return geometry;
}

type Sample = (index: number, t: number, time: number, out: T.Vector4) => void;

export function krakenArms(sample: Sample, compact = false) {
  // Keep all 36 samples along every rail. Only simplify the cross section,
  // with an even side count so the board still touches the top vertex.
  const SIDES = compact ? 14 : 20;
  const ROW = SIDES + 1;
  const group = new T.Group();
  const tube = new T.BufferGeometry();
  const count = ARMS * LENGTH * ROW;
  const position = new T.BufferAttribute(
    new Float32Array(count * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const normal = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const uv = new T.BufferAttribute(new Float32Array(count * 2), 2);
  const indices: number[] = [];
  for (let arm = 0, v = 0; arm < ARMS; arm++) {
    for (let j = 0; j < LENGTH; j++) {
      for (let k = 0; k <= SIDES; k++, v++) {
        uv.setXY(
          v,
          (arm < 3 ? 0 : 0.5) + (0.002 + (0.496 * k) / SIDES),
          Math.min(j / STEPS, 1),
        );
        if (k < SIDES && j < LENGTH - 1)
          indices.push(v, v + ROW, v + 1, v + 1, v + ROW, v + ROW + 1);
      }
    }
  }
  tube.setIndex(indices);
  tube.setAttribute("position", position);
  tube.setAttribute("normal", normal);
  tube.setAttribute("uv", uv);
  const map = skinAtlas(compact);
  const skin = new T.MeshStandardMaterial({
    map,
    color: map ? 0xc29090 : 0x560e16,
    roughness: 0.34,
    metalness: 0.025,
    emissiveMap: map,
    emissive: 0xff8c48,
  });
  const body = new T.Mesh(tube, skin);
  const cups = new T.InstancedMesh(
    sucker(compact),
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.38,
    }),
    ARMS * 4 * Math.ceil(STEPS / 3),
  );
  const spikes = new T.InstancedMesh(
    basalt(),
    new T.MeshStandardMaterial({
      color: 0x2e2535,
      roughness: 0.62,
      flatShading: true,
    }),
    ARMS * 2 * Math.ceil(STEPS / 4),
  );
  const amber = new T.MeshBasicMaterial({ color: 0xffb124 });
  const rings = new T.InstancedMesh(
    new T.TorusGeometry(1.02, 0.047, compact ? 4 : 6, compact ? 16 : 24),
    amber,
    ARMS * 3,
  );
  for (const mesh of [cups, spikes, rings])
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  for (const mesh of [body, cups, spikes, rings]) {
    mesh.frustumCulled = false;
    group.add(mesh);
  }

  const path = Array.from({ length: STEPS + 1 }, () => new T.Vector4());
  const raw = Array.from({ length: STEPS + 1 }, () => new T.Vector4());
  const arc = new Float32Array(STEPS + 1);

  const tangent = new T.Vector3();
  const up = new T.Vector3();
  const side = new T.Vector3();
  const center = new T.Vector3();
  const radial = new T.Vector3();
  const across = new T.Vector3();
  const at = new T.Vector3();
  const scale = new T.Vector3();
  const matrix = new T.Matrix4();
  const angles = Array.from({ length: ROW }, (_, k) => {
    const a = Math.PI * ((2 * k) / SIDES - 1);
    return { x: Math.sin(a), y: Math.cos(a) };
  });

  function attach(
    mesh: T.InstancedMesh,
    angle: number,
    radius: number,
    size: number,
  ) {
    radial
      .copy(up)
      .multiplyScalar(Math.cos(angle))
      .addScaledVector(side, Math.sin(angle));
    across.crossVectors(radial, tangent);
    at.copy(center).addScaledVector(radial, radius * 0.985);
    matrix
      .makeBasis(across, radial, tangent)
      .scale(scale.setScalar(size))
      .setPosition(at);
    mesh.setMatrixAt(mesh.count++, matrix);
  }

  let previousTime = 0,
    phase = 0,
    spent = 0;
  function update(
    time: number,
    warning: boolean,
    hit: number,
    death = -1,
    timeToImpact = Infinity,
    attack: Attack = "slam",
    health = 1,
    vulnerable = false,
  ) {
    const dt = Math.min(0.1, Math.max(0, time - previousTime));
    previousTime = time;
    if (health > 0.7) phase = 0;
    else
      phase = T.MathUtils.lerp(
        phase,
        health <= 0.4 ? 2 : 1,
        1 - Math.exp(-dt * 4),
      );
    const rage = phase * (1 - T.MathUtils.smoothstep(death, 0.25, 2.2));
    const ink = Math.min(1, rage);
    const heat = Math.max(0, rage - 1);
    spent = vulnerable
      ? T.MathUtils.lerp(spent, 1, 1 - Math.exp(-dt * 3))
      : death < 0
        ? 0
        : spent;
    const smooth = T.MathUtils.smoothstep;
    const impact = death < 0 ? -timeToImpact : -Infinity;
    const gather =
      smooth(impact, -2.2, -0.12) * (1 - smooth(impact, -0.12, 0.65));
    const fan = smooth(impact, -0.26, 0.19) * (1 - smooth(impact, 0.19, 1.12));
    const pulse = 0.5 + 0.5 * Math.sin(time * 14);
    const flash = T.MathUtils.clamp(hit, 0, 1);
    skin.emissiveIntensity = 0.19 + (warning ? 0.5 * pulse : 0) + flash * 1.4;
    spikes.material.emissive.setRGB(
      0.14 * ink + 0.68 * heat,
      0.12 * heat,
      0.35 * ink * (1 - heat),
    );
    cups.material.emissive.setRGB(
      ink * 0.16 + 0.26 * heat,
      0.09 * heat,
      0.19 * ink * (1 - heat),
    );
    if (attack === "ink") amber.color.setRGB(0.58 + pulse * 0.36, 0.11, 1);
    else if (attack === "undertow")
      amber.color.setRGB(0.1, 0.54 + pulse * 0.44, 1);
    else amber.color.setRGB(1, 0.3 + pulse * 0.55, 0.02 + pulse * 0.13);
    cups.count = spikes.count = rings.count = 0;
    rings.visible = warning && death < 0;

    for (let arm = 0, v = 0; arm < ARMS; arm++) {
      const points = arm < 3 ? path : raw;
      for (let j = 0; j <= STEPS; j++) {
        const u = j / STEPS;
        const p = points[j];
        sample(arm, u, time, p);
        // Keep the boarding ends steady while the shoulder rises.
        if (death < 0) {
          // Open the rear curls for the ink fan. In the last phase
          // they spiral above the mantle, then sag when the crown cracks.
          // Preserve the first three arms and the return route under 3/4.
          if (arm >= 5) {
            const tip = smooth(u, 0.32, 1);
            const wave = Math.sin(2.6 * time + u * 6.3 + arm * 1.7);
            p.y +=
              tip *
              T.MathUtils.lerp(1.28 * ink + heat * (1.05 + wave), -5.4, spent);
            p.x +=
              tip *
              (arm % 2 ? -1 : 1) *
              (ink * 1.38 - heat * (2.9 + wave * 1.6));
          }
          if (arm < 3) p.y -= group.position.y * smooth(u, 0.08, 0.7);
          else {
            // Organic serpentine whip travelling out along each free tentacle.
            // Intensity scales with Kraken rage so Phase II/III feel alive and wild.
            const whip = smooth(u, 0.18, 1) * (0.48 + 0.28 * rage);
            p.x +=
              whip *
              (Math.sin(2.05 * time - u * 5.2 + arm * 1.37) * 0.85 +
                Math.cos(3.3 * time - u * 8.4 + arm * 2.1) * 0.3);
            p.y +=
              whip * Math.sin(1.75 * time - u * 4.6 + arm * 1.9) * 0.62;
            p.z +=
              whip * Math.cos(1.9 * time - u * 4.9 + arm * 1.1) * 0.45;
            if (attack === "ink" && arm < 7) {
              // Pinch toward the mantle, then fan out along the ink lanes.
              const reach = smooth(u, 0.48, 1);
              p.x += Math.sign(p.x) * reach * (2.9 * fan - 3.2 * gather);
              p.y += reach * (1.74 * gather - 1.8 * fan);
            } else if (attack === "undertow" && gather > 0) {
              // Turn all free tips with the inward spiral on the water.
              const pull = gather * smooth(u, 0.49, 1);
              const x = p.x,
                z = p.z,
                a = 0.48 * pull;
              p.x = (x * Math.cos(a) + z * Math.sin(a)) * (1 - 0.22 * pull);
              p.z = (z * Math.cos(a) - x * Math.sin(a)) * (1 - 0.22 * pull);
              p.y -= 1.4 * pull;
            } else if (attack === "slam" && (arm === 3 || arm === 4)) {
              poseSlam(p, arm === 3 ? -1 : 1, u, impact);
            }
          }
        } else {
          // The last contraction runs outward from each socket. Arches
          // buckle first, then the tips sweep sideways into the vortex.
          const beat = death - 0.14 * ((arm * 5) % 8) - 0.44 * u;
          const spasm = Math.sin(Math.PI * smooth(beat, 0, 0.94));
          const fold = smooth(beat, 0.42, 2.5) * u;
          p.y +=
            u * spasm * (arm < 3 ? 1.05 : 2.65) - fold * (3 + Math.max(p.y, 0));
          const angle = fold * 0.57;
          const x = p.x,
            z = p.z;
          p.x = (x * Math.cos(angle) + z * Math.sin(angle)) * (1 - 0.49 * fold);
          p.z = (z * Math.cos(angle) - x * Math.sin(angle)) * (1 - 0.49 * fold);
        }
      }
      // Space the cross-sections by distance on the curling arms. Together
      // with the wider tangent sample below, this keeps the rings from
      // folding over each other where a curl doubles back. Keep the ramps
      // on the exact same parameterization as the rider.
      if (arm >= 3) {
        for (let j = 1; j <= STEPS; j++) {
          const a = raw[j],
            b = raw[j - 1];
          arc[j] = arc[j - 1] + Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        }
        for (let j = 0, k = 1; j <= STEPS; j++) {
          const d = (arc[STEPS] * j) / STEPS;
          while (k < STEPS && arc[k] < d) k++;
          path[j].lerpVectors(
            raw[k - 1],
            raw[k],
            (d - arc[k - 1]) / (arc[k] - arc[k - 1] || 1),
          );
        }
      }
      for (let j = 0; j < LENGTH; j++) {
        const p = path[Math.min(j, STEPS)];
        if (j <= STEPS) {
          const span = arm < 3 ? 1 : 4;
          const a = path[Math.max(0, j - span)];
          const b = path[Math.min(STEPS, j + span)];
          tangent.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
          // Maintain a level deck on ramps. On curls, transport the last
          // frame along the arm so the skin won't flip at vertical tangents.
          if (arm < 3 || j === 0) {
            if (Math.abs(tangent.y) > 0.995) up.set(0, 0, 1);
            else up.set(0, 1, 0);
          }
          side.crossVectors(up, tangent).normalize();
          up.crossVectors(tangent, side);
        }
        const cap = (Math.max(0, j - STEPS) * Math.PI) / (2 * DOME);
        const width = Math.cos(cap);
        const depth = Math.sin(cap);
        center.set(p.x, p.y, p.z).addScaledVector(tangent, p.w * depth);
        // The spherical cap's normal is also the offset from the final
        // path point. On the shaft, width is one and depth is zero.
        for (let k = 0; k < ROW; k++) {
          const { x, y } = angles[k];
          const nx = (up.x * y + side.x * x) * width + tangent.x * depth;
          const ny = (up.y * y + side.y * x) * width + tangent.y * depth;
          const nz = (up.z * y + side.z * x) * width + tangent.z * depth;
          position.setXYZ(v, p.x + nx * p.w, p.y + ny * p.w, p.z + nz * p.w);
          normal.setXYZ(v++, nx, ny, nz);
        }
        if (j < 2 || j > STEPS) continue;
        if (j % 3 === 0) {
          const size = Math.min(0.325, p.w * 0.3);
          attach(cups, 2, p.w, size);
          attach(cups, -2, p.w, size);
        }
        if (j % 3 === 2) {
          const size = Math.min(0.32, p.w * 0.29);
          attach(cups, 2.72, p.w, size);
          attach(cups, -2.72, p.w, size);
        }
        if (j % 2 === 0 && j < STEPS) {
          const angle = arm < 3 ? 1.16 : 0.72 + 0.3 * Math.sin(j + arm);
          const size = p.w * (0.35 + 0.14 * Math.cos(j * 0.57 + arm));
          attach(
            spikes,
            j % 4 ? angle : -angle,
            p.w,
            size * (arm < 3 ? 1 : 1 + 0.57 * rage),
          );
        }
        if (warning && (j === 9 || j === 19 || j === 29)) {
          matrix
            .makeBasis(side, up, tangent)
            .scale(scale.setScalar(p.w))
            .setPosition(center);
          rings.setMatrixAt(rings.count++, matrix);
        }
      }
    }
    normal.needsUpdate = position.needsUpdate = true;
    cups.instanceMatrix.needsUpdate = spikes.instanceMatrix.needsUpdate = true;
    if (warning) rings.instanceMatrix.needsUpdate = true;
  }

  return { group, update };
}
