import * as T from "three";

// Floating twin-buoy slalom gates laid naturally along open surf lines.
// Threading a gate awards an instant speed burst + chime.
export function slalomGates(
  parent: T.Group,
  clear = (_x: number, _z: number) => true,
) {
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
    color: 0xffbc32,
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,

  });

  type Gate = {
    x: number;
    z: number;
    nx: number;
    nz: number;
    left: T.Mesh;
    right: T.Mesh;
    leftRing: T.Mesh;
    rightRing: T.Mesh;
    mesh: T.Group;
    halo: T.Mesh;
  };
  const gates: Gate[] = [];
  const halfWidth = 1.65;
  let anchored = false,
    previousX = 0,
    previousZ = 0,
    count = 0,
    finish = -Infinity,
    retry = 0;
  let hint: string | undefined;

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
    return { mesh, halo, left, right, leftRing, rightRing };
  }

  for (let i = 0; i < 4; i++) {
    gates.push({ x: 0, z: 0, nx: 0, nz: 1, ...makeGate() });
  }

  function reset() {
    anchored = false;
    hint = undefined;
    count = retry = 0;
    finish = -Infinity;
    group.visible = false;
  }

  function placeCourse(x: number, z: number, heading: number) {
    const fx = Math.sin(heading),
      fz = Math.cos(heading);
    const rx = fz,
      rz = -fx;
    for (let i = 0; i < gates.length; i++) {
      const dist = 6 + i * 5.2;
      const weave = (i % 2 === 0 ? -1 : 1) * 1.15;
      const g = gates[i];
      g.x = x + fx * dist + rx * weave;
      g.z = z + fz * dist + rz * weave;
      g.nx = fx;
      g.nz = fz;

      g.mesh.position.set(g.x, 0, g.z);
      g.mesh.rotation.y = heading;
    }
    // Both buoys and the run-in must sit in a clear channel.
    for (const g of gates) {
      for (const side of [-halfWidth, 0, halfWidth]) {
        if (!clear(g.x + rx * side, g.z + rz * side)) return;
      }
    }
    previousX = x;
    previousZ = z;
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
    charge = 0,
    speed = 0,
  ): boolean {
    hint = undefined;
    if (!active) {
      reset();
      return false;
    }
    if (!anchored || Math.hypot(x - gates[0].x, z - gates[0].z) > 36) {
      if (time < retry) return false;
      reset();
      placeCourse(x, z, heading);
      if (!anchored) {
        retry = time + 1;
        return false;
      }
    }
    let scored = false;
    for (const [i, g] of gates.entries()) {
      const left = waterline(g.x - g.nz * halfWidth, g.z + g.nx * halfWidth);
      const right = waterline(g.x + g.nz * halfWidth, g.z - g.nx * halfWidth);
      g.mesh.position.y = (left + right) / 2;
      g.left.position.y = 0.22 + (left - right) / 2;
      g.right.position.y = 0.22 + (right - left) / 2;
      g.leftRing.position.y = 0.04 + (left - right) / 2;
      g.rightRing.position.y = 0.04 + (right - left) / 2;
      const slope = (right - left) / (2 * halfWidth);
      g.halo.rotation.z = Math.PI / 2 + Math.atan(slope);
      g.halo.scale.y = Math.hypot(1, slope);
      const before = (previousX - g.x) * g.nx + (previousZ - g.z) * g.nz;
      const after = (x - g.x) * g.nx + (z - g.z) * g.nz;
      if (i === count && before < 0 && after >= 0) {
        // Interpolate the actual intersection even on a slow frame.
        const f = -before / (after - before);
        const dx = previousX + (x - previousX) * f - g.x,
          dz = previousZ + (z - previousZ) * f - g.z;
        if (Math.abs(dx * g.nz - dz * g.nx) < halfWidth) {
          scored = true;
          count++;
          if (count === gates.length) finish = time;
        }
      }
      g.halo.visible = i === count;
      g.halo.position.y = 0.24 + 0.045 * Math.sin(time * 4);
      if (
        i === count &&
        after < 0 &&
        after > -6.5 &&
        Math.abs((x - g.x) * g.nz - (z - g.z) * g.nx) < 3.5 &&
        Math.cos(heading) * g.nz + Math.sin(heading) * g.nx > 0.5
      ) {
        hint = "Buoys " + count + "/4";
        if (count === 3 && speed > 0 && -after < speed * 1.35)
          hint +=
            charge > 0 && -after < speed * 0.32
              ? " · Release jump"
              : " · Hold jump";
      }
    }
    if (time - finish < 1.35)
      hint = charge > 0 ? "4/4 · Release jump" : "4/4 · Clean run";
    previousX = x;
    previousZ = z;
    return scored;
  }
  return {
    group,
    reset,
    update,
    get hint() {
      return hint;
    },
    get finalApproach() {
      return count === gates.length - 1;
    },
    get complete() {
      return count === gates.length;
    },
  };
}
