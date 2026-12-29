import * as T from "three";
import { riderScale as unit } from "./mapWater";

// Floating twin-buoy slalom gates laid naturally along open surf lines.
// Threading a gate awards an instant speed burst + chime + combo tick.
export function slalomGates(parent: T.Group) {
  const group = new T.Group();
  group.name = "Slalom buoy gates";
  parent.add(group);

  const buoyGeo = new T.ConeGeometry(0.16, 0.56, 8);
  const ringGeo = new T.TorusGeometry(0.19, 0.032, 6, 16);
  ringGeo.rotateX(Math.PI / 2);
  const redMat = new T.MeshStandardMaterial({
    color: 0xff5a36,
    emissive: 0xff3b18,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const tealMat = new T.MeshStandardMaterial({
    color: 0x26e8c8,
    emissive: 0x16c7a8,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const glowMat = new T.MeshBasicMaterial({
    color: 0xffdf78,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });

  type Gate = {
    x: number;
    z: number;
    nx: number;
    nz: number;
    clearedAt: number;
    mesh: T.Group;
    halo: T.Mesh;
  };
  const gates: Gate[] = [];
  const halfWidth = 1.65;
  let anchored = false;

  function makeGate() {
    const mesh = new T.Group();
    const left = new T.Mesh(buoyGeo, redMat);
    const right = new T.Mesh(buoyGeo, tealMat);
    left.position.set(-halfWidth, 0.22, 0);
    right.position.set(halfWidth, 0.22, 0);
    const leftRing = new T.Mesh(ringGeo, glowMat);
    const rightRing = new T.Mesh(ringGeo, glowMat);
    leftRing.position.set(-halfWidth, 0.04, 0);
    rightRing.position.set(halfWidth, 0.04, 0);
    const halo = new T.Mesh(
      new T.CylinderGeometry(0.035, 0.035, halfWidth * 2, 6),
      glowMat,
    );
    halo.rotation.z = Math.PI / 2;
    halo.position.y = 0.08;
    mesh.add(left, right, leftRing, rightRing, halo);
    group.add(mesh);
    return { mesh, halo };
  }

  for (let i = 0; i < 4; i++) {
    const { mesh, halo } = makeGate();
    gates.push({ x: 0, z: 0, nx: 0, nz: 1, clearedAt: -10, mesh, halo });
  }

  function reset() {
    anchored = false;
    group.visible = false;
    for (const g of gates) g.clearedAt = -10;
  }

  function placeCourse(x: number, z: number, heading: number) {
    const fx = Math.sin(heading),
      fz = Math.cos(heading);
    const rx = fz,
      rz = -fx;
    for (let i = 0; i < gates.length; i++) {
      const dist = (6 + i * 5.2);
      const weave = (i % 2 === 0 ? -1 : 1) * 1.15;
      const g = gates[i];
      g.x = x + fx * dist + rx * weave;
      g.z = z + fz * dist + rz * weave;
      g.nx = fx;
      g.nz = fz;
      g.clearedAt = -10;
      g.mesh.position.set(g.x, 0, g.z);
      g.mesh.rotation.y = heading;
    }
    anchored = true;
    group.visible = true;
  }

  function update(
    x: number,
    z: number,
    heading: number,
    time: number,
    active: boolean,
    waterline: (wx: number, wz: number) => number,
  ): boolean {
    if (!active) {
      group.visible = false;
      return false;
    }
    if (!anchored || Math.hypot(x - gates[0].x, z - gates[0].z) > 36) {
      placeCourse(x, z, heading);
    }
    group.visible = true;
    let scored = false;
    for (let i = 0; i < gates.length; i++) {
      const g = gates[i];
      g.mesh.position.y = waterline(g.x, g.z) + Math.sin(time * 2.2 + i) * 0.04;
      const cooling = time - g.clearedAt < 4;
      g.halo.visible = !cooling;
      if (cooling) continue;
      const dx = x - g.x,
        dz = z - g.z;
      const along = Math.abs(dx * g.nx + dz * g.nz);
      const across = Math.abs(dx * g.nz - dz * g.nx);
      if (along < 0.72 * unit * 2 && across < halfWidth) {
        g.clearedAt = time;
        scored = true;
      }
    }
    return scored;
  }

  return { group, reset, update };
}
