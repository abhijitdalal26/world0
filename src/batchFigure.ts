import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The standing exports contain rigid, indexed parts. Bake their local transforms
// once, retaining the studio material and normals of each part.
export function batchFigure(model: T.Group) {
  model.updateMatrixWorld(true);
  const batches = new Map<T.Material, T.BufferGeometry[]>();
  const originals = new Set<T.BufferGeometry>();
  const merged = new T.Group();
  let supported = true;
  model.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    if (
      node instanceof T.SkinnedMesh ||
      Array.isArray(node.material) ||
      !node.geometry.index ||
      node.matrixWorld.determinant() < 0
    ) {
      supported = false;
      return;
    }
    const group = batches.get(node.material) ?? [];
    group.push(node.geometry.clone().applyMatrix4(node.matrixWorld));
    batches.set(node.material, group);
    originals.add(node.geometry);
  });
  if (!supported || !batches.size) return model;
  for (const [material, parts] of batches) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (!geometry) return model;
    geometry.computeBoundingBox();
    merged.add(new T.Mesh(geometry, material));
  }
  for (const original of originals) original.dispose();
  return merged;
}
