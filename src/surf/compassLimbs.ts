import * as T from "three";

// All bind frames share the bend pivot. A bisector frame preserves volume at full flexion.
export function limbSkin(
  root: T.Group,
  arm: boolean,
  torso?: T.Group,
  side = 1,
) {
  const compact = globalThis.matchMedia?.("(max-width: 700px)").matches,
    n = compact ? 16 : 32;
  const deep = 0x102139,
    ink = 0x182e49,
    panel = 0x23465c,
    gold = 0xffbb36,
    hot = 0xec4927,
    skin = 0xbf7954;
  const profile = arm
    ? [
        [-0.117, 0.015, ink],
        [-0.09, 0.068, ink],
        [-0.068, 0.082, ink],
        [-0.04, 0.089, ink],
        [-0.018, 0.092, ink],
        [0, 0.093, ink],
        [0.023, 0.091, ink],
        [0.052, 0.088, ink],
        [0.086, 0.079, ink],
        [0.092, 0.078, panel],
        [0.103, 0.076, panel],
        [0.105, 0.076, ink],
        [0.15, 0.071, ink],
        [0.159, 0.07, hot],
        [0.193, 0.067, hot],
        [0.195, 0.067, gold],
        [0.201, 0.066, gold],
        [0.204, 0.066, deep],
        [0.238, 0.059, deep],
        [0.247, 0.057, deep],
        [0.25, 0.054, skin],
        [0.273, 0.053, skin],
        [0.287, 0.053, skin],
        [0.307, 0.054, skin],
        [0.337, 0.059, skin],
        [0.366, 0.06, skin],
        [0.395, 0.056, skin],
        [0.447, 0.046, skin],
        [0.491, 0.04, skin],
        [0.509, 0.038, skin],
        [0.512, 0.04, deep],
        [0.524, 0.04, deep],
        [0.526, 0.04, gold],
        [0.534, 0.04, gold],
        [0.536, 0.039, panel],
        [0.546, 0.039, panel],
        [0.548, 0.034, skin],
        [0.575, 0.031, skin],
      ]
    : [
        [-0.088, 0.01, deep],
        [-0.045, 0.079, deep],
        [0, 0.105, deep],
        [0.06, 0.113, deep],
        [0.12, 0.114, deep],
        [0.17, 0.112, deep],
        [0.223, 0.104, deep],
        [0.226, 0.104, panel],
        [0.254, 0.1, panel],
        [0.256, 0.1, gold],
        [0.262, 0.099, gold],
        [0.265, 0.099, deep],
        [0.32, 0.086, deep],
        [0.35, 0.08, deep],
        [0.355, 0.079, ink],
        [0.39, 0.078, ink],
        [0.405, 0.077, ink],
        [0.435, 0.074, ink],
        [0.47, 0.071, ink],
        [0.475, 0.071, deep],
        [0.495, 0.073, deep],
        [0.5, 0.073, panel],
        [0.575, 0.076, panel],
        [0.64, 0.067, panel],
        [0.71, 0.052, panel],
        [0.714, 0.052, ink],
        [0.749, 0.048, ink],
        [0.754, 0.049, deep],
        [0.815, 0.047, deep],
      ];
  const pos: number[] = [],
    rgb: number[] = [],
    weights: number[] = [],
    ids: number[] = [],
    ix: number[] = [];
  const l = arm ? 0.287 : 0.405;
  // Sculpt the planted and flexed silhouettes in the existing bind rings.
  const bulge = (d: number) => Math.exp(-d * d);
  profile.forEach(([y, r, c], i) => {
    const shoulder = arm ? bulge((y - 0.022) / 0.074) : 0;
    const muscle = arm
      ? bulge((y - 0.152) / 0.065)
      : bulge((y - 0.175) / 0.136);
    const lower = arm ? bulge((y - 0.36) / 0.069) : bulge((y - 0.57) / 0.094);
    const joint = bulge((y - l) / 0.042);
    const u = y - l,
      blend = T.MathUtils.smoothstep(Math.abs(u), 0.005, arm ? 0.056 : 0.083);
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n,
        x = Math.cos(a),
        z = Math.sin(a);
      const shape =
        r *
        (1 + 0.04 * Math.cos(2 * a + y * 5) + 0.023 * Math.sin(3 * a + 9 * y));
      const lateral = 1 + 0.086 * shoulder + 0.04 * muscle - 0.05 * joint;
      const depth = 1 + 0.09 * muscle + 0.06 * lower;
      // Shift the belly of the calf behind the shin, opposite the kneecap.
      const offset = r * (arm ? 0.045 * muscle : 0.1 * joint - 0.14 * lower);
      pos.push(x * shape * lateral, -u, z * shape * depth + offset);
      const seam = c !== skin && (j === 0 || j === n / 2);
      const color = new T.Color(c).multiplyScalar(
        (seam ? 0.53 : 1) * (0.96 + 0.065 * z + 0.03 * Math.sin(4 * a + 6 * y)),
      );
      if (c !== skin && j === 1 && y > 0.01 && y < l * 0.5)
        color.lerp(new T.Color(0x579598), 0.62);
      // The recessed side of the elbow and the back of the knee catch less light.
      color.multiplyScalar(
        1 +
          shoulder * 0.13 +
          0.065 * muscle -
          0.24 * joint * Math.max(0, arm ? z : -z) -
          0.12 * bulge((y - 0.25) / 0.014),
      );
      rgb.push(color.r, color.g, color.b);
      const clavicle = arm ? 1 - T.MathUtils.smoothstep(y, -0.095, 0.07) : 0;
      ids.push(0, 1, 2, arm ? 3 : 0);
      weights.push(
        u < 0 ? blend - clavicle : 0,
        1 - blend,
        u >= 0 ? blend : 0,
        clavicle,
      );
      const b = i * n + j,
        k = i * n + ((j + 1) % n);
      if (i) ix.push(b - n, k - n, b, k - n, k, b);
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  g.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  g.setAttribute("skinIndex", new T.Uint16BufferAttribute(ids, 4));
  g.setIndex(ix);
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.53,
  });
  const mesh = new T.SkinnedMesh(g, mat),
    bones = [new T.Bone(), new T.Bone(), new T.Bone()];
  if (arm) bones.push(new T.Bone());
  mesh.name = arm ? "rig:sleeve" : "rig:legging";
  mesh.frustumCulled = false;
  mesh.add(...bones);
  mesh.bind(new T.Skeleton(bones));
  root.add(mesh);
  const up = new T.Vector3(0, 1, 0),
    a = new T.Vector3(),
    b = new T.Vector3(),
    q = new T.Quaternion();
  const medial = new T.Vector3(),
    axis = new T.Vector3();
  return (first: T.Mesh, second: T.Mesh, wet: number) => {
    mesh.position.copy(first.position);
    a.copy(up).applyQuaternion(first.quaternion);
    b.copy(up).applyQuaternion(second.quaternion);
    // Transport one frame down the limb so a rotating elbow cannot twist the cuff closed.
    bones[0].quaternion.copy(first.quaternion);
    bones[2].quaternion
      .copy(q.setFromUnitVectors(a, b))
      .multiply(first.quaternion);
    bones[1].quaternion.slerpQuaternions(
      bones[0].quaternion,
      bones[2].quaternion,
      0.5,
    );
    bones[0].scale.y = first.scale.y / l;
    bones[2].scale.y = second.scale.y / (arm ? 0.287 : 0.409);
    if (arm && torso) {
      // Rotate around the shoulder socket, independently of the elbow bend.
      medial.set(-side, 0.25, 0).normalize().applyQuaternion(torso.quaternion);
      axis.lerpVectors(a, medial, 0.7).normalize();
      const cap = bones[3];
      cap.quaternion
        .copy(q.setFromUnitVectors(a, axis))
        .multiply(first.quaternion);
      cap.position
        .copy(a)
        .multiplyScalar(first.scale.y)
        .addScaledVector(axis, -l);
    }
    mat.roughness = 0.63 - 0.19 * wet;
  };
}
