import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The atlas has a fixed outfit. Bake its rigid details once, in their
// parent's local space, so posing the skeleton doesn't require re-batching.
// Leave the loadout editor, animated rig nodes and textured deck untouched.
export function batchOutfit(root: T.Group) {
  type Part = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  function batch(joint: T.Object3D) {
    const finishes = new Map<number, Part[]>();
    for (const child of joint.children) {
      if (!child.visible) continue;
      if (child.children.length) {
        batch(child);
        continue;
      }
      if (
        !(child instanceof T.Mesh) ||
        child.name.startsWith("rig:") ||
        !(child.material instanceof T.MeshStandardMaterial) ||
        child.material.map ||
        child.material.transparent ||
        !child.geometry.index
      )
        continue;
      const finish = child.material.roughness;
      const parts = finishes.get(finish) ?? [];
      parts.push(child);
      finishes.set(finish, parts);
    }
    for (const parts of finishes.values()) {
      if (parts.length < 2) continue;
      const pieces = parts.map((part) => {
        // Several joints share the same sphere. Don't transform it in place.
        part.updateMatrix();
        const g = part.geometry.clone().applyMatrix4(part.matrix);
        g.deleteAttribute("uv");
        const colors = new Float32Array(g.attributes.position.count * 3);
        for (let i = 0; i < colors.length; i += 3)
          part.material.color.toArray(colors, i);
        g.setAttribute("color", new T.BufferAttribute(colors, 3));
        return g;
      });
      const combined = mergeGeometries(pieces);
      if (!combined) continue;
      const surface = parts[0].material.clone();
      surface.color.set(0xffffff);
      surface.vertexColors = true;
      const mesh = new T.Mesh(combined, surface);
      mesh.castShadow = parts[0].castShadow;
      joint.remove(...parts);
      joint.add(mesh);
    }
  }
  // Direct root children include elbows, knees and the detachable leash.
  for (const joint of root.children) batch(joint);
}
