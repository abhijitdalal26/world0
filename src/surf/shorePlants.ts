import { polarWeight } from "./polar";
import * as T from "three";
import { random, siteUnit, type Island } from "../layout";
import { Model, facing, turn } from "../terrain";
import { shoreHeight } from "./mapRider";

// Each patch sits against the foot of the bank with its long axis tangent
// to the beach. No geometry, path or collision changes to the atlas itself.
function strandGeometry() {
  const m = new Model();
  const stone = new T.IcosahedronGeometry(1);
  const colors = ["#8c755c", "#b19775", "#a48c72", "#887464", "#c8b496"];
  const rand = random(831);
  for (let n = 0; n < 6; n++) {
    const r = n === 0 ? 0.076 : 0.015 + rand() * 0.036;
    const x = n === 0 ? -0.05 : (rand() - 0.5) * 0.39;
    const z = n === 0 ? 0 : 0.025 + rand() * 0.047;
    m.solid(
      stone,
      x,
      -r * 0.18,
      z,
      r * 1.46,
      r,
      r * 0.85,
      colors[n % colors.length],
      rand() * 3,
    );
  }
  stone.dispose();
  // Folded blades catch light on one half and shade the other.
  for (let j = 0; j < 21; j++) {
    const a = j * 2.4,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const height = 0.048 + rand() * 0.097,
      spread = 0.024 + rand() * 0.065;
    const x = (j % 3 === 0 ? -0.146 : 0.087) + rand() * 0.052,
      z = rand() * 0.04;
    const base = [x, -0.018, z],
      mid = [x + 0.4 * spread * dx, 0.82 * height, z + 0.4 * spread * dz];
    const tip = [x + spread * dx, height, z + spread * dz];
    for (const s of [-1, 1]) {
      const edge = [
        mid[0] + dz * s * 0.012,
        mid[1] - 0.023,
        mid[2] - dx * s * 0.012,
      ];
      m.triangle(base, mid, edge, s < 0 ? "#345d31" : "#657b38");
      m.triangle(mid, tip, edge, s < 0 ? "#578c3f" : "#95a647");
    }
  }
  return m.mesh().geometry;
}

export function strandSites(i: Island) {
  const sites: T.Matrix4[] = [];
  const unit = siteUnit(i);
  if (unit < 0.4) return sites;
  const rand = random(i.seed ^ 0xb169);
  const rot = facing(i);
  for (let k = 0; k < i.points.length; k++) {
    if (rand() > 0.44) continue;
    const [ax, az] = i.points[k],
      [bx, bz] = i.points[(k + 1) % i.points.length];
    const f = 0.934 + rand() * 0.006;
    const t = 0.24 + rand() * 0.52;
    const x = (ax + (bx - ax) * t) * f,
      z = (az + (bz - az) * t) * f;
    const [u, v] = turn([x / unit, z / unit], -rot);
    if (v > 0 && Math.abs(u) < 1.1) continue;
    const theta = Math.atan2(az - bz, bx - ax);
    const outward =
      Math.sin(theta) * x + Math.cos(theta) * z > 0 ? theta : theta + Math.PI;
    const patch = new T.Matrix4().makeRotationY(outward);
    const width = 0.54 + 0.63 * rand(),
      height = 0.54 + 0.44 * rand();
    patch.scale(new T.Vector3(width * unit, height * unit, unit * 0.76));
    patch.setPosition(i.x + x, shoreHeight(f) * unit, i.z + z);
    sites.push(patch);
  }
  return sites;
}

export function shorePlants() {
  const mesh = new T.InstancedMesh(
    strandGeometry(),
    new T.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      side: T.DoubleSide,
    }),
    192,
  );
  mesh.name = "Strand grass and stones";
  mesh.visible = false;
  mesh.receiveShadow = true;
  const cache = new WeakMap<Island, T.Matrix4[]>();
  let previous: Island[] | undefined;
  function update(nearby: Island[], x: number, z: number) {
    if (previous !== nearby) {
      previous = nearby;
      mesh.count = 0;
      for (const i of nearby) {
        if (polarWeight(i.x,i.z) > 0.16) continue;
        if (Math.hypot(x - i.x, z - i.z) > i.outer + 12) continue;
        let sites = cache.get(i);
        if (!sites) {
          sites = strandSites(i);
          cache.set(i, sites);
        }
        for (const patch of sites) {
          const e = patch.elements;
          if (
            Math.hypot(x - e[12], z - e[14]) > 12 ||
            mesh.count >= mesh.instanceMatrix.count
          )
            continue;
          mesh.setMatrixAt(mesh.count++, patch);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    mesh.visible = mesh.count > 0;
  }
  return { mesh, update };
}
