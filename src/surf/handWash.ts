import * as T from "three";

// Leave the eddies at the hand entry points. Follow the changing surface
// under each ring as the board moves away from the stroke.
export function handWash(parent: T.Group) {
  const material = new T.MeshBasicMaterial({
    color: 0xc3fff6,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    side: T.DoubleSide,
  });
  const rings = new T.InstancedMesh(
    new T.RingGeometry(0.89, 1, 18),
    material,
    8,
  );
  rings.visible = false;
  rings.frustumCulled = false;
  parent.add(rings);
  const point = new T.Vector3(),
    normal = new T.Vector3(),
    axis = new T.Vector3(0, 0, 1);
  const newColor = new T.Color();
  const ring = new T.Object3D();
  const drops = Array.from({ length: rings.instanceMatrix.count }, () => ({
    x: 0,
    z: 0,
    time: -Infinity,
  }));
  const wet = [false, false];
  let cursor = 0,
    previous = -1;
  return (
    time: number,
    root: T.Object3D,
    hands: T.Object3D[],
    height: (x: number, z: number) => number,
    amount: number,
  ) => {
    if (time < previous || !amount) {
      if (previous >= 0) for (const d of drops) d.time = -Infinity;
      rings.visible = false;
      wet.fill(false);
      if (!amount) {
        previous = -1;
        return false;
      }
    }
    previous = time;
    let splash = false;
    for (let i = 0; i < hands.length; i++) {
      const hand = hands[i];
      point
        .set(0, -0.15, 0)
        .applyQuaternion(hand.quaternion)
        .add(hand.position)
        .multiply(root.scale)
        .applyQuaternion(root.quaternion)
        .add(root.position);
      const contact = point.y - height(point.x, point.z);
      if (!wet[i] && contact < 0.006 && amount > 0.55) {
        wet[i] = true;
        splash = true;
        for (const delay of [0, 0.12]) {
          const d = drops[cursor++ % drops.length];
          d.time = time + delay;
          d.x = point.x;
          d.z = point.z;
        }
      } else if (contact > 0.021) wet[i] = false;
    }
    rings.count = 0;
    for (const d of drops) {
      const age = (time - d.time) / 0.68;
      if (age < 0 || age >= 1) continue;
      const { x, z } = d;
      const y = height(x, z);
      normal
        .set(y - height(x + 0.04, z), 0.04, y - height(x, z + 0.04))
        .normalize();
      ring.position.set(x, y + 0.008, z);
      ring.quaternion.setFromUnitVectors(axis, normal);
      ring.scale.setScalar(0.025 + 0.115 * age);
      ring.updateMatrix();
      rings.setMatrixAt(rings.count, ring.matrix);
      rings.setColorAt(rings.count, newColor.setScalar(1 - age * 0.86));
      rings.count++;
    }
    rings.visible = rings.count > 0;
    if (rings.visible) {
      rings.instanceMatrix.needsUpdate = true;
      rings.instanceColor!.needsUpdate = true;
    }
    return splash;
  };
}
