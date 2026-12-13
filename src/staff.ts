import { teamFor } from "./team";
import * as T from "three";
import { Model, ground, facing } from "./terrain";
import { random, type Island } from "./layout";
import { crew } from "./crew";
import { isPlant } from "./industry";
import researcherParts from "./researcher.json";

function researcher() {
  const m = new Model();
  for (const part of researcherParts) {
    const offset = m.positions.length / 3;
    const color = new T.Color(part.color);
    for (let i = 0; i < part.vertices.length; i += 3) {
      m.positions.push(
        part.vertices[i] / 1000,
        part.vertices[i + 1] / 1000,
        part.vertices[i + 2] / 1000,
      );
      m.colors.push(color.r, color.g, color.b);
    }
    for (const index of part.indices) m.indices.push(offset + index);
  }
  return m.mesh();
}

// Original miniature workers. No names or profile data are assigned to the crowd.
const ink = "#192e45",
  gold = "#ffbd24",
  white = "#fffcf3";
function worker(type: number) {
  const m = new Model(),
    b = m.box.bind(m);
  const skin = ["#f4b180", "#bd7351", "#ffcf99"][type];
  const coat = ["#ff761d", "#00afaf", "#9758d3"][type];
  b(0, 0.193, 0, 0.147, 0.151, 0.107, coat);
  b(0, 0.308, 0, 0.158, 0.129, 0.14, skin);
  b(0, 0.371, -0.016, 0.17, 0.052, 0.145, ink);
  b(0, 0.332, -0.063, 0.169, 0.076, 0.05, ink);
  for (const s of [-1, 1]) {
    b(s * 0.035, 0.313, 0.071, 0.017, 0.025, 0.01, ink);
    b(s * 0.088, 0.222, 0, 0.047, 0.076, 0.087, coat);
    b(s * 0.088, 0.174, 0.043, 0.045, 0.047, 0.117, skin);
  }
  b(0, 0.169, 0.057, 0.15, 0.025, 0.012, white);
  if (type === 0) {
    b(0, 0.399, 0, 0.18, 0.064, 0.161, gold);
    b(0, 0.376, 0.023, 0.2, 0.019, 0.212, gold);
    b(0, 0.434, 0, 0.035, 0.018, 0.143, gold);
    b(0, 0.19, -0.079, 0.126, 0.129, 0.071, ink);
    b(0, 0.183, 0.108, 0.125, 0.129, 0.024, ink);
    b(0, 0.195, 0.122, 0.1, 0.08, 0.008, "#86ecff");
  } else if (type === 1) {
    b(0, 0.396, 0, 0.17, 0.048, 0.15, coat);
    b(0, 0.378, 0.091, 0.167, 0.018, 0.079, coat);
    b(0, 0.195, 0.139, 0.18, 0.145, 0.132, "#bf7837");
    b(0, 0.195, 0.14, 0.038, 0.148, 0.134, "#ffe0a1");
  } else {
    b(0, 0.355, -0.102, 0.09, 0.089, 0.09, ink);
    b(0, 0.11, 0, 0.32, 0.04, 0.15, "#a6552b");
    b(0, 0.17, -0.086, 0.32, 0.105, 0.028, "#bf7837");
    for (const s of [-1, 1]) {
      b(0.123 * s, 0.046, 0, 0.038, 0.093, 0.106, ink);
      b(0.044 * s, 0.117, 0.065, 0.059, 0.052, 0.131, ink);
      b(0.044 * s, 0.073, 0.12, 0.056, 0.099, 0.047, ink);
      b(0.044 * s, 0.028, 0.141, 0.066, 0.043, 0.088, white);
    }
    b(0, 0.15, 0.13, 0.21, 0.018, 0.147, "#bdcedb");
    b(0, 0.222, 0.201, 0.21, 0.139, 0.022, "#3c607c");
    b(0, 0.224, 0.214, 0.035, 0.033, 0.007, white);
    b(0, 0.224, 0.188, 0.183, 0.112, 0.008, "#58d4ff");
  }
  return m.mesh();
}
export function staff(i: Island) {
  const g = new T.Group(),
    guide = crew(g, i.company.id),
    rand = random(i.seed);
  g.rotation.y = facing(i);
  g.scale.setScalar(i.r / 5);
  g.position.set(i.x, 0, i.z);
  const count = Math.round(
    10 + 14 * Math.log10(1 + (i.company.people ?? 0) / 10000),
  );
  const feet = new Model();
  feet.box(0, -0.061, 0, 0.057, 0.123, 0.055, ink);
  feet.box(0, -0.119, 0.015, 0.064, 0.038, 0.089, white);
  const legs = feet.mesh();
  function batch(mesh: T.Mesh, n: number, name: string) {
    const group = new T.InstancedMesh(mesh.geometry, mesh.material, n);
    group.name = name;
    group.frustumCulled = false;
    group.instanceMatrix.setUsage(T.DynamicDrawUsage);
    g.add(group);
    return group;
  }
  const lab = i.company.sector === "AI labs";
  const walkers = [
    batch(
      lab ? researcher() : worker(0),
      Math.ceil(count / 2),
      lab ? "Researchers" : "Technicians",
    ),
    batch(worker(1), Math.floor(count / 2), "Couriers"),
  ];
  const boots = batch(legs, count * 2, "Footsteps");
  const seats = batch(worker(2), 2, "Laptop garden");
  const hands = batch(
    new T.Mesh(
      new T.BoxGeometry(0.043, 0.024, 0.05),
      new T.MeshLambertMaterial({ color: 0xffcf99 }),
    ),
    4,
    "Typing",
  );
  const factory = isPlant(i);
  const o = new T.Object3D();
  // Local chest positions for picking the anonymous crowd without a scene raycast.
  const targets = Array.from({ length: count + 2 }, () => new T.Vector3());
  const guides = teamFor(i.company.id).length;
  const paths = Array.from({ length: count }, (_, k) => {
    // Four short, independent routes around the laptop garden.
    const front = guides && k < 4;
    const lane = front ? [2, 2, 3, 6][k] : k % 7;
    const along = lane < 3;
    const line = [-1.916, 0.55, 1.949, -2.453, -0.764, 0.764, 2.453][lane];
    return {
      along,
      line,
      offset: rand() * 8,
      speed: 0.26 + rand() * 0.22,
      scale: front ? 1.19 : 0.74 + rand() * 0.16,
      phase: rand() * 6.28,
      stoppedAt: -1,
      paused: 0,
    };
  });
  return {
    g,
    targets,
    update(t: number, hold = -1) {
      guide?.(t);
      paths.forEach(({ along, line, offset, speed, scale, phase }, k) => {
        const path = paths[k];
        if (hold === k && path.stoppedAt < 0) path.stoppedAt = t;
        if (hold !== k && path.stoppedAt >= 0) {
          path.paused += t - path.stoppedAt;
          path.stoppedAt = -1;
        }
        const clock = (path.stoppedAt < 0 ? t : path.stoppedAt) - path.paused;
        const patrol = guides && k < 4;
        const length = patrol ? (k < 2 ? 0.54 : 1.05) : 4;
        const u = (offset + clock * speed) % (2 * length),
          d = u < length ? 1 : -1,
          v =
            (patrol ? (k < 2 ? (k === 0 ? -1.53 : 1.53) : 1.48) : 0) +
            length / 2 -
            Math.abs(u - length);
        const a = along ? v : line,
          z = along ? line : v;
        const step = Math.sin(clock * speed * 22 + phase);
        const yaw = along ? (d * Math.PI) / 2 : d < 0 ? Math.PI : 0;
        const y = ground + 0.044 + 0.008 * Math.abs(step);
        o.scale.setScalar(scale);
        targets[k].set(a, y + 0.23 * scale, z);
        o.position.set(a, y, z);
        o.rotation.set(0, yaw, 0);
        o.updateMatrix();
        walkers[k % 2].setMatrixAt(k >> 1, o.matrix);
        for (let j = 0; j < 2; j++) {
          const side = (j - 0.5) * 0.077 * scale;
          o.position.set(
            a + (along ? 0 : d * side),
            y + 0.134 * scale,
            z - (along ? d * side : 0),
          );
          o.rotation.set((j ? 1 : -1) * step * 0.52, yaw, 0, "YXZ");
          o.updateMatrix();
          boots.setMatrixAt(k * 2 + j, o.matrix);
        }
      });
      // The walking lanes stay clear of the desks on the fountain lawn.
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1;
        const x = s * 0.55,
          z = factory ? 1.68 : 1.21,
          y = ground + (factory ? 0.04 : 0.069);
        const yaw = -s * 0.62;
        o.scale.setScalar(1);
        targets[count + k].set(x, y + 0.225, z);
        o.position.set(x, y, z);
        o.rotation.set(0, yaw, 0);
        o.updateMatrix();
        seats.setMatrixAt(k, o.matrix);
        for (let j = 0; j < 2; j++) {
          const dx = (j - 0.5) * 0.111;
          o.position.set(
            x + dx * Math.cos(yaw) + 0.128 * Math.sin(yaw),
            y + 0.176 + 0.012 * Math.sin(t * (6.4 + k) + 3 * j + k),
            z + 0.128 * Math.cos(yaw) - dx * Math.sin(yaw),
          );
          o.updateMatrix();
          hands.setMatrixAt(k * 2 + j, o.matrix);
        }
      }
      for (const obj of [...walkers, boots, seats, hands])
        obj.instanceMatrix.needsUpdate = true;
    },
  };
}
