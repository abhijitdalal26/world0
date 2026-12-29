import * as T from "three";
import type { Weapon, Special } from "./weapons";

// Reuse one instanced batch for the detonation, storm columns and shells.
export function specialEffects(parent: T.Group) {
  const mat = new T.MeshBasicMaterial({
    color: 0xffffff,
    fog: false,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const rays = new T.InstancedMesh(new T.OctahedronGeometry(1), mat, 48);
  const ring = new T.Mesh(new T.TorusGeometry(1, 0.068, 6, 48), mat);
  const ring2 = new T.Mesh(new T.TorusGeometry(1, 0.04, 5, 48), mat);
  const group = new T.Group();
  group.add(rays, ring, ring2);
  parent.add(group);
  group.visible = false;
  rays.frustumCulled = false;
  const tmp = new T.Object3D(),
    start = new T.Vector3(),
    end = new T.Vector3(),
    dir = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  function line(a: T.Vector3, b: T.Vector3, w: number) {
    tmp.position.lerpVectors(a, b, 0.5);
    dir.subVectors(b, a);
    tmp.scale.set(w, dir.length() * 0.55, w);
    tmp.quaternion.setFromUnitVectors(up, dir.normalize());
    tmp.updateMatrix();
    rays.setMatrixAt(rays.count++, tmp.matrix);
  }
  function update(
    weapon: Weapon,
    kind: Special,
    age: number,
    duration: number,
    origin: T.Vector3,
    target: T.Vector3,
  ) {
    group.visible = age >= 0 && age < duration + 0.55;
    if (!group.visible) return;
    const gun = weapon === "gun",
      ultimate = kind === "ultimate",
      u = age / duration;
    const after = T.MathUtils.clamp((age - duration) / 0.55, 0, 1);
    rays.count = 0;
    mat.color.setHex(
      gun ? (ultimate ? 0xffb538 : 0xff6935) : ultimate ? 0xc0a2ff : 0x52ffff,
    );
    mat.opacity = (1 - after * after) * 0.95;
    ring.rotation.x = Math.PI / 2;
    ring.visible = u >= 1 || !gun;
    ring.position.copy(target);
    ring.scale.setScalar(0.25 + after * 6.8);
    ring2.visible = u >= 1;
    ring2.position.copy(target);
    ring2.rotation.set(Math.PI / 2 + 0.52, 0.4 + after * 1.4, 0);
    ring2.scale.setScalar(0.18 + after * 4.6);
    if (u < 1 && gun) {
      const count = ultimate ? 9 : 1;
      for (let i = 0; i < count; i++) {
        const side = i - (count - 1) / 2;
        function shell(v: number, p: T.Vector3) {
          const arch = Math.sin(Math.PI * v);
          p.lerpVectors(origin, target, v);
          p.y += arch * (ultimate ? 5.2 - Math.abs(side) * 0.44 : 2.6);
          p.x += arch * side * 0.85;
          p.z += arch * side * 0.85;
        }
        shell(u, end);
        shell(Math.max(0, u - 0.095), start);
        line(start, end, ultimate ? 0.125 : 0.24);
      }
    } else if (u < 1 && ultimate) {
      ring.scale.setScalar(3.6 - u * 2.4);
      for (let b = 0; b < 5; b++) {
        const angle = (b * 2 * Math.PI) / 5 + u * 2;
        start.copy(target);
        for (let j = 1; j <= 9; j++) {
          const spread = j * 0.48;
          end.set(
            target.x + Math.sin(angle) * spread + 0.35 * Math.sin(j * 9 + b),
            target.y + j * 1.37,
            target.z + Math.cos(angle) * spread + 0.35 * Math.cos(j * 5 + b),
          );
          line(start, end, 0.08 + 0.06 * u);
          start.copy(end);
        }
      }
    } else if (u < 1) {
      ring.position.lerpVectors(origin, target, u);
      ring.scale.setScalar(0.55 + u * 2);
      for (let i = 0; i < 20; i++) {
        const a = (i * Math.PI) / 10 + u * 3;
        start.copy(ring.position);
        start.x += Math.sin(a) * ring.scale.x;
        start.z += Math.cos(a) * ring.scale.x;
        end.copy(start);
        end.y += 0.3 + u;
        line(start, end, 0.085);
      }
    } else {
      for (let i = 0; i < 32; i++) {
        const a = 2.4 * i,
          h = i / 16 - 1;
        dir.set(
          Math.cos(a) * Math.sqrt(1 - h * h),
          h,
          Math.sin(a) * Math.sqrt(1 - h * h),
        );
        start.copy(target).addScaledVector(dir, after * 3);
        end.copy(target).addScaledVector(dir, after * 4 + 0.4);
        line(start, end, 0.065);
      }
    }
    rays.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}
