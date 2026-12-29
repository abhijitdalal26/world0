import * as T from "three";
import { random, siteUnit, type Island } from "../layout";
import { mapBounds } from "../navigation";
import { Model, facing, ground, turn } from "../terrain";
import { polarWeight, west, east } from "./polar";

// Keep ridges continuous from the glacier to the summit. Snow accumulates
// in the gullies, exposing steep rock faces along each protruding spur.
function peak(
  model: Model,
  rand: () => number,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  segments: number,
) {
  const lean = (rand() - 0.5) * 0.63;
  const ridges = Array.from({ length: segments }, (_, j) => ({
    angle: (2 * Math.PI * (j + rand() * 0.34)) / segments,
    radius: (j % 2 ? 0.54 : 0.83) + rand() * 0.17,
    line: (j % 2 ? 0.16 : 0.35) + rand() * 0.27,
  }));
  const rock = ["#42576d", "#536b82", "#688298", "#364963"];
  const ice = ["#b8d6ec", "#dbefff", "#f7fcff", "#a6c6e2"];
  let last: number[][] = [];
  for (const t of [0, 0.21, 0.44, 0.67, 0.85, 1]) {
    const ring = ridges.map(({ angle, radius }) => {
      const h = t === 0 || t === 1 ? t : t + (rand() - 0.5) * 0.14;
      const r = radius * (1 - h) ** 0.86;
      return [
        x + width * (lean * h + Math.cos(angle + h * 0.24) * r),
        y + height * h,
        z + depth * Math.sin(angle + h * 0.24) * r,
      ];
    });
    if (last.length)
      for (let j = 0; j < segments; j++) {
        const k = (j + 1) % segments;
        const shade = (line: number) =>
          t > line
            ? ice[Math.floor(rand() * ice.length)]
            : rock[Math.floor(rand() * rock.length)];
        model.triangle(last[j], ring[j], last[k], shade(ridges[j].line + 0.1));
        if (t < 1)
          model.triangle(last[k], ring[j], ring[k], shade(ridges[k].line));
      }
    last = ring;
  }
}

function pine(m: Model, rand: () => number, x: number, z: number, h: number) {
  m.box(x, ground + h * 0.075, z, h * 0.068, h * 0.35, h * 0.068, "#433933");
  const green = rand() < 0.5 ? "#123d40" : "#195753";
  for (let layer = 0; layer < 4; layer++) {
    const phase = rand() * Math.PI;
    const y = ground + h * (0.12 + layer * 0.18);
    const r = h * (0.229 - layer * 0.035);
    const tip = [x, y + h * (0.44 - 0.03 * layer), z];
    const tips = Array.from({ length: 8 }, (_, k) => {
      const a = phase + (k * Math.PI) / 4;
      const reach = r * (k % 2 ? 0.67 : 0.93 + rand() * 0.12);
      const dx = Math.cos(a) * reach,
        dz = Math.sin(a) * reach;
      const lift = h * (k % 2 ? 0.067 : rand() * 0.035);
      return {
        end: [x + dx, y + lift, z + dz],
        snow: [
          x + dx * 0.89,
          y + lift + h * (0.052 + rand() * 0.052),
          z + dz * 0.89,
        ],
      };
    });
    tips.forEach((a, k) => {
      const b = tips[(k + 1) % tips.length];
      m.triangle(a.end, a.snow, b.end, green);
      m.triangle(b.end, a.snow, b.snow, green);
      m.triangle(a.snow, tip, b.snow, k % 2 ? "#c7e0f2" : "#f4fbff");
    });
  }
}

function glacier(islands: Island[], material: T.MeshLambertMaterial) {
  const { minZ } = mapBounds(islands);
  const m = new Model(),
    rand = random(4791);
  // Even at maximum reach the base stays beyond the player's northern limit.
  for (let x = west; x < east; x += 8) {
    peak(
      m,
      rand,
      x,
      -0.6,
      minZ - 39 - rand() * 4,
      10 + rand() * 12,
      4 + rand() * 7.8,
      15,
      26,
    );
    peak(
      m,
      rand,
      x + 4,
      -0.5,
      minZ - 22,
      7 + rand() * 5,
      1 + rand() * 2,
      7,
      14,
    );
  }
  // Haze on the far peaks should still reveal their silhouette across the strait.
  const haze = material.clone();
  haze.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <fog_vertex>",
      `#include <fog_vertex>
 #ifdef USE_FOG
 vFogDepth *= 0.39;
 #endif`,
    );
  };
  const mesh = m.mesh(haze);
  mesh.name = "glacier";
  mesh.castShadow = mesh.receiveShadow = false;
  return mesh;
}

export function polarTerrain(islands: Island[]): T.Group {
  const group = new T.Group();
  const north = islands.filter((i) => polarWeight(i.x, i.z) > 0.08);
  if (!north.length) return group;
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: T.DoubleSide,
  });
  group.add(glacier(north, material));
  for (const i of north) {
    const m = new Model(),
      unit = siteUnit(i),
      rotation = facing(i),
      rand = random(i.seed ^ 76543),
      weight = polarWeight(i.x, i.z);
    // Follow the existing foothills behind the campuses in their local frame.
    const height = (1.1 + rand() * 2.3) * (0.4 + 0.6 * weight);
    peak(m, rand, 0, 0.24, -3.42, 1.71, height, 0.72, 20);
    for (const side of [-1, 1])
      peak(
        m,
        rand,
        side * 1.21,
        0.24,
        -3.34,
        1.02,
        height * (0.48 + rand() * 0.44),
        0.66,
        14,
      );
    for (const p of i.points) {
      const f = (0.826 + rand() * 0.052) / unit;
      const [x, z] = turn([p[0] * f, p[1] * f], -rotation);
      // Leave the extended office wings, harbor and coastal walking strip open.
      if (
        Math.abs(z) < 2.31 ||
        (z > 0 && Math.abs(x) < 3.46) ||
        (z < 0 && Math.abs(x) < 2.33 && z > -4.22) ||
        (Math.abs(x) < 3 && z > -2.91) ||
        rand() > 0.21 + 0.33 * weight
      )
        continue;
      pine(m, rand, x, z, 0.38 + rand() ** 1.5 * 0.76);
    }
    const mesh = m.mesh(material);
    mesh.position.set(i.x, 0, i.z);
    mesh.scale.setScalar(unit);
    mesh.rotation.y = rotation;
    mesh.name = "polar:" + i.company.id;
    mesh.castShadow = false;
    group.add(mesh);
  }
  return group;
}
