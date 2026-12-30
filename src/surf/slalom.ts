import * as T from "three";

// A permanent southbound practice lane between the northern islands.
export const buoyStart = {
  id: "buoy-bay",
  name: "Buoy Bay",
  tag: "Four gates",
  x: -45,
  z: -96,
  heading: 0,
};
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
    left: T.Mesh;
    right: T.Mesh;
    leftRing: T.Mesh;
    rightRing: T.Mesh;
    mesh: T.Group;
    halo: T.Mesh;
  };
  const gates: Gate[] = [];
  const halfWidth = 1.65;
  let tracking = false,
    previousX = 0,
    previousZ = 0,
    count = 0,
    finish = -Infinity;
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
    const x = buoyStart.x + (i % 2 === 0 ? -1 : 1) * 1.15;
    const z = buoyStart.z + 6 + i * 5.2;
    const gate = makeGate();
    gate.mesh.position.set(x, 0, z);
    gates.push({ x, z, ...gate });
  }
  group.visible = false;

  function reset() {
    tracking = false;
    hint = undefined;
    count = 0;
    finish = -Infinity;
    group.visible = false;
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
    // Leaving the bay clears progress. Never move gates to the rider.
    if (
      !active ||
      Math.abs(x - buoyStart.x) > 18 ||
      z < buoyStart.z - 18 ||
      z > buoyStart.z + 40
    ) {
      reset();
      return false;
    }
    if (!tracking) {
      if (
        !gates.every((g) =>
          [-halfWidth, 0, halfWidth].every((dx) => clear(g.x + dx, g.z)),
        )
      )
        return false;
      previousX = x;
      previousZ = z;
      tracking = group.visible = true;
    }
    let scored = false;
    for (const [i, g] of gates.entries()) {
      const left = waterline(g.x - halfWidth, g.z);
      const right = waterline(g.x + halfWidth, g.z);
      g.mesh.position.y = (left + right) / 2;
      g.left.position.y = 0.22 + (left - right) / 2;
      g.right.position.y = 0.22 + (right - left) / 2;
      g.leftRing.position.y = 0.04 + (left - right) / 2;
      g.rightRing.position.y = 0.04 + (right - left) / 2;
      const slope = (right - left) / (2 * halfWidth);
      g.halo.rotation.z = Math.PI / 2 + Math.atan(slope);
      g.halo.scale.y = Math.hypot(1, slope);
      const before = previousZ - g.z;
      const after = z - g.z;
      if (i === count && before < 0 && after >= 0) {
        // Interpolate the actual intersection even on a slow frame.
        const f = -before / (after - before);
        const dx = previousX + (x - previousX) * f - g.x;
        if (Math.abs(dx) < halfWidth) {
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
        Math.abs(x - g.x) < 3.5 &&
        Math.cos(heading) > 0.5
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
