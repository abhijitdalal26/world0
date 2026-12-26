import * as T from "three";
import { shortboard, deckHeight } from "./board";
import { findBoard, findRider } from "./loadout";
import type { Ride } from "./ride";

// Each ring is height, left/right radius, front/back radius and optional
// fore/aft shift. A continuous profile keeps the silhouette smooth at bends.
type Ring = [number, number, number, number?];
function loft(rings: Ring[], material: T.Material, segments = 20) {
  const vertices: number[] = [],
    indices: number[] = [];
  for (let row = 0; row < rings.length; row++) {
    const [y, width, depth, shift = 0] = rings[row];
    for (let k = 0; k < segments; k++) {
      const a = (2 * Math.PI * k) / segments;
      vertices.push(width * Math.sin(a), y, depth * Math.cos(a) + shift);
      if (row) {
        const b = row * segments + k,
          n = row * segments + ((k + 1) % segments);
        indices.push(b - segments, n - segments, b, n - segments, n, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, material);
}
export function surfer() {
  const root = new T.Group();
  let boardId = findBoard("compass").id;
  let board = shortboard(boardId);
  root.add(board);
  // Cosmetics are swapped on demand: don't leave a second or third rig in
  // the scene. Dispose only resources owned exclusively by the replaced board.
  function releaseBoard(group: T.Group) {
    const materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    const geometries = new Set<T.BufferGeometry>();
    group.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      geometries.add(obj.geometry);
      const list: T.Material[] = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const m of list) materials.add(m);
    });
    for (const mat of materials) {
      if (mat instanceof T.MeshStandardMaterial && mat.map)
        textures.add(mat.map);
      mat.dispose();
    }
    for (const tex of textures) tex.dispose();
    for (const geom of geometries) geom.dispose();
  }
  const material = (color: number, roughness = 0.78) =>
    new T.MeshStandardMaterial({ color, roughness });
  const neoprene = material(0x122933),
    panel = material(0x244752),
    jersey = material(0xca5333),
    trim = material(0xffc38b),
    skin = material(0xa9674f, 0.68),
    hair = material(0x302327),
    sole = material(0x162d37);
  // One sphere mesh buffer serves every ellipsoid in the articulated rig.
  const sphere = new T.SphereGeometry(1, 18, 14);
  function oval(
    parent: T.Object3D,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
  ) {
    const m = new T.Mesh(sphere, mat);
    m.scale.set(rx, ry, rz);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const torso = new T.Group();
  root.add(torso);
  const trunk = loft(
    [
      [-0.12, 0.103, 0.1],
      [-0.085, 0.154, 0.119],
      [0.0, 0.17, 0.12],
      [0.095, 0.153, 0.105],
      [0.2, 0.16, 0.108],
      [0.31, 0.199, 0.133, 0.008],
      [0.39, 0.202, 0.125],
      [0.445, 0.146, 0.096],
      [0.48, 0.077, 0.068],
    ],
    jersey,
    32,
  );
  torso.add(trunk);
  const shorts = loft(
    [
      [-0.145, 0.105, 0.083],
      [-0.1, 0.164, 0.122],
      [-0.012, 0.174, 0.126],
      [0.049, 0.165, 0.119],
      [0.065, 0.16, 0.114],
    ],
    neoprene,
  );
  torso.add(shorts);
  torso.add(
    loft(
      [
        [0.441, 0.132, 0.085],
        [0.464, 0.093, 0.073],
        [0.484, 0.077, 0.068],
      ],
      panel,
    ),
  );
  const head = new T.Group();
  torso.add(head);
  head.position.y = 0.463;
  head.add(
    loft(
      [
        [0, 0.065, 0.055],
        [0.076, 0.066, 0.061],
        [0.104, 0.071, 0.067],
      ],
      skin,
    ),
  );
  head.add(
    loft(
      [
        [0.07, 0.038, 0.046, 0.013],
        [0.087, 0.063, 0.069, 0.013],
        [0.122, 0.092, 0.084, 0.01],
        [0.18, 0.105, 0.091],
        [0.233, 0.102, 0.094],
        [0.279, 0.087, 0.083],
        [0.308, 0.046, 0.05],
        [0.315, 0.005, 0.006],
      ],
      skin,
    ),
  );
  oval(head, skin, 0, 0.157, 0.091, 0.021, 0.028, 0.026);
  const styles = {
    ember: new T.Group(),
    kelp: new T.Group(),
    glacier: new T.Group(),
  };
  head.add(styles.ember, styles.kelp, styles.glacier);
  styles.ember.name = "hair:tied";
  styles.kelp.name = "hair:curls";
  styles.glacier.name = "gear:hood";
  styles.kelp.visible = styles.glacier.visible = false;
  const cap = oval(styles.ember, hair, 0, 0.236, -0.025, 0.108, 0.107, 0.094);
  cap.rotation.x = -0.2;
  oval(styles.ember, hair, 0.004, 0.237, -0.115, 0.067, 0.062, 0.063);
  oval(styles.ember, trim, 0.004, 0.239, -0.091, 0.054, 0.054, 0.032);
  // Scallop the actual hair silhouette, rather than stacking dozens of balls.
  const curls = new T.SphereGeometry(1, 48, 26);
  const cp = curls.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    const x = cp.getX(i),
      y = cp.getY(i),
      z = cp.getZ(i);
    const a = Math.atan2(z, x),
      b = Math.acos(T.MathUtils.clamp(y, -1, 1));
    const bump =
      1 +
      0.065 *
        (Math.sin(a * 9 + b * 3) * Math.sin(b * 8) +
          0.38 * Math.cos(a * 14 - b * 2) * Math.sin(b));
    cp.setXYZ(
      i,
      0.124 * x * bump + 0.014 * y,
      0.238 + 0.122 * y * bump + 0.025 * z,
      -0.018 + 0.108 * z * bump,
    );
  }
  curls.computeVertexNormals();
  styles.kelp.add(new T.Mesh(curls, hair));
  styles.kelp.add(
    loft(
      [
        [0.208, 0.11, 0.091, -0.012],
        [0.224, 0.113, 0.093, -0.011],
      ],
      trim,
    ),
  );
  // A cold-water cowl has a short peak, ear protection and a chin strap.
  const hood = oval(
    styles.glacier,
    neoprene,
    0,
    0.214,
    -0.03,
    0.111,
    0.116,
    0.1,
  );
  hood.rotation.x = -0.26;
  oval(styles.glacier, panel, 0, 0.233, 0.048, 0.12, 0.023, 0.086);
  for (const side of [-1, 1]) {
    oval(
      styles.glacier,
      panel,
      0.098 * side,
      0.161,
      -0.016,
      0.022,
      0.055,
      0.048,
    );
    oval(head, skin, side * 0.1, 0.155, -0.009, 0.019, 0.029, 0.018);
    oval(head, hair, side * 0.046, 0.187, 0.08, 0.021, 0.007, 0.006);
    oval(head, hair, side * 0.044, 0.177, 0.087, 0.008, 0.007, 0.004);
  }
  // A stitched back yoke and spine seam remain visible from the chase camera.
  function seam(
    parent: T.Object3D,
    pts: number[][],
    radius: number,
    mat: T.Material,
  ) {
    const curve = new T.CatmullRomCurve3(
      pts.map(([x, y, z]) => new T.Vector3(x, y, z)),
    );
    parent.add(
      new T.Mesh(new T.TubeGeometry(curve, 16, radius, 5, false), mat),
    );
  }
  seam(
    styles.glacier,
    [
      [-0.098, 0.17, 0.002],
      [-0.084, 0.102, 0.019],
      [0, 0.073, 0.045],
      [0.084, 0.102, 0.019],
      [0.098, 0.17, 0.002],
    ],
    0.009,
    neoprene,
  );
  seam(
    torso,
    [
      [-0.168, 0.37, -0.074],
      [-0.088, 0.34, -0.113],
      [0, 0.33, -0.126],
      [0.088, 0.34, -0.113],
      [0.168, 0.37, -0.074],
    ],
    0.007,
    trim,
  );
  seam(
    torso,
    [
      [0, 0.325, -0.126],
      [0, 0.24, -0.115],
      [0, 0.15, -0.105],
      [0, 0.064, -0.115],
    ],
    0.004,
    panel,
  );
  function limb(profile: Ring[], mat: T.Material) {
    // Limb geometry runs from the proximal joint (+Y) to the distal joint.
    const m = loft(profile, mat, 16);
    root.add(m);
    return m;
  }
  const legs = [-1, 1].map((side) => {
    const thigh = limb(
      [
        [0, 0.069, 0.072],
        [0.14, 0.081, 0.082],
        [0.43, 0.101, 0.105],
        [0.72, 0.112, 0.114],
        [0.91, 0.096, 0.103],
        [1, 0.073, 0.08],
      ],
      neoprene,
    );
    const calf = limb(
      [
        [0, 0.046, 0.05],
        [0.12, 0.047, 0.052],
        [0.37, 0.061, 0.066],
        [0.61, 0.076, 0.081],
        [0.82, 0.074, 0.079],
        [1, 0.068, 0.069],
      ],
      panel,
    );
    const knee = oval(root, neoprene, 0, 0, 0, 0.071, 0.073, 0.074);
    const foot = new T.Group();
    root.add(foot);
    const z = side * 0.49;
    foot.position.set(side * 0.044, deckHeight(z) + 0.015, z);
    foot.rotation.y = side === 1 ? 1.08 : 1.42;
    oval(foot, sole, 0, 0.033, 0.035, 0.062, 0.034, 0.132);
    oval(foot, neoprene, 0, 0.069, 0.013, 0.061, 0.064, 0.103);
    if (side === -1) oval(foot, trim, 0, 0.11, -0.018, 0.061, 0.024, 0.06);
    return { side, thigh, calf, knee, foot };
  });
  const arms = [-1, 1].map((side) => {
    const upper = limb(
      [
        [0, 0.052, 0.054],
        [0.18, 0.057, 0.058],
        [0.48, 0.07, 0.072],
        [0.75, 0.084, 0.084],
        [0.89, 0.081, 0.078],
        [1, 0.06, 0.061],
      ],
      jersey,
    );
    const fore = limb(
      [
        [0, 0.033, 0.036],
        [0.2, 0.039, 0.041],
        [0.57, 0.055, 0.056],
        [0.83, 0.056, 0.057],
        [1, 0.05, 0.052],
      ],
      skin,
    );
    const elbow = oval(root, skin, 0, 0, 0, 0.05, 0.053, 0.052);
    const hand = new T.Group();
    root.add(hand);
    oval(hand, skin, 0, -0.042, 0.003, 0.04, 0.073, 0.024);
    oval(hand, skin, 0.033 * side, -0.028, 0.016, 0.016, 0.044, 0.016);
    return { side, upper, fore, elbow, hand };
  });
  // The leash follows the rear foot and the tail plug in board space.
  seam(
    root,
    [
      [0.03, 0.19, -0.49],
      [0.194, 0.28, -0.58],
      [0.33, 0.16, -0.81],
      [0.27, 0.127, -1.08],
      [0.08, 0.148, -1.13],
    ],
    0.008,
    sole,
  );
  const up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3(),
    hip = new T.Vector3(),
    ankle = new T.Vector3(),
    knee = new T.Vector3(),
    shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3(),
    bend = new T.Vector3(),
    direction = new T.Vector3(),
    grabTarget = new T.Vector3();
  function segment(mesh: T.Mesh, a: T.Vector3, b: T.Vector3) {
    delta.subVectors(a, b);
    mesh.position.copy(b);
    mesh.scale.y = delta.length();
    mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  }
  function solve(
    a: T.Vector3,
    b: T.Vector3,
    aim: T.Vector3,
    first: number,
    second: number,
    out: T.Vector3,
  ) {
    direction.subVectors(b, a);
    const distance = Math.max(0.001, direction.length());
    direction.divideScalar(distance);
    bend.copy(aim).addScaledVector(direction, -aim.dot(direction)).normalize();
    const along = Math.min(
      first,
      (first * first - second * second + distance * distance) / (2 * distance),
    );
    return out
      .copy(a)
      .addScaledVector(direction, along)
      .addScaledVector(
        bend,
        Math.sqrt(Math.max(0.0001, first * first - along * along)),
      );
  }
  const forwardKnee = new T.Vector3(),
    elbowAim = new T.Vector3();
  let smoothTuck = 0.22,
    smoothLean = 0,
    smoothGrab = 0,
    smoothSwitch = 0;
  function setLoadout(riderKey: string, boardKey: string) {
    const look = findRider(riderKey),
      deck = findBoard(boardKey);
    for (const [key, obj] of Object.entries(styles))
      obj.visible = key === look.id;
    for (const [mat, hex] of [
      [neoprene, look.suit],
      [panel, look.panel],
      [jersey, look.jersey],
      [trim, look.trim],
      [skin, look.skin],
      [hair, look.hair],
    ] as const)
      mat.color.setHex(hex);
    if (deck.id !== boardId) {
      const next = shortboard(deck.id);
      root.remove(board);
      releaseBoard(board);
      board = next;
      boardId = deck.id;
      root.add(board);
    }
  }
  return {
    root,
    setLoadout,
    pose(
      r: Ride & { switchStance?: boolean },
      hold: boolean,
      dt: number,
      cover: number,
      wallSide: number,
    ) {
      const target =
        r.air > 0
          ? hold
            ? 1
            : 0.56
          : Math.min(
              1,
              0.21 +
                0.62 * r.charge +
                0.19 * Math.abs(r.lean) +
                0.88 * r.compression +
                0.52 * cover,
            );
      // Hands and shoulders trail the rail on a hard direction change. Damp
      // in seconds, not frames, so the same turn reads on a 30 or 120 Hz phone.
      smoothSwitch +=
        (Number(Boolean(r.switchStance)) - smoothSwitch) *
        (1 - Math.exp(-7 * dt));
      smoothLean += (r.lean - smoothLean) * (1 - Math.exp(-5.5 * dt));
      smoothGrab +=
        (Number(r.air > 0 && hold) - smoothGrab) * (1 - Math.exp(-12 * dt));
      smoothTuck += (target - smoothTuck) * (1 - Math.exp(-13 * dt));
      const tuck = smoothTuck,
        rhythm = Math.sin(r.elapsed * 4.5) * 0.012;
      torso.position.set(
        -0.042 + r.lean * 0.13 + cover * wallSide * 0.09,
        0.84 - 0.43 * tuck + rhythm,
        -0.023 + 0.075 * tuck,
      );
      const counter = r.lean - smoothLean;
      torso.rotation.order = "YXZ";
      torso.rotation.set(
        0.14 + tuck * 0.58,
        1.17 +
          smoothSwitch * 0.67 -
          r.lean * 0.19 -
          counter * 0.3 +
          smoothGrab * 0.15,
        -r.lean * 0.14 - cover * wallSide * 0.16,
      );
      torso.updateMatrix();
      head.rotation.set(
        -0.11 - tuck * 0.2,
        -0.89 +
          smoothSwitch * 1.78 +
          r.lean * 0.23 -
          counter * 0.22 -
          smoothGrab * 0.12,
        0.04 + r.lean * 0.13,
      );
      for (const l of legs) {
        hip.set(-l.side * 0.12, -0.046, 0).applyMatrix4(torso.matrix);
        ankle.copy(l.foot.position);
        ankle.y += 0.095;
        forwardKnee.set(0.86, 0.14, l.side * 0.55);
        solve(hip, ankle, forwardKnee, 0.405, 0.409, knee);
        segment(l.thigh, hip, knee);
        segment(l.calf, knee, ankle);
        l.knee.position.copy(knee);
      }
      for (const a of arms) {
        shoulder.set(a.side * 0.178, 0.369, 0.005).applyMatrix4(torso.matrix);
        wrist
          .copy(shoulder)
          .add(
            delta.set(
              0.14 + r.lean * 0.17 + counter * 0.16,
              -0.25 -
                tuck * 0.09 +
                a.side * r.lean * 0.16 +
                Math.min(0.19, r.compression * 0.28),
              -a.side * (0.43 - 0.1 * tuck),
            ),
          );
        // The trailing hand drops toward the wave wall; in the air the back
        // hand reaches the rear rail as the hips and shoulders compress.
        if (cover > 0 && a.side === -1) {
          grabTarget.set(wallSide * 0.62, 0.42, -0.24);
          wrist.lerp(grabTarget, T.MathUtils.clamp(cover, 0, 1) * 0.78);
        }
        if (smoothGrab > 0.003 && a.side === 1) {
          grabTarget.set(0.31, 0.12, -0.14);
          wrist.lerp(grabTarget, tuck * smoothGrab);
        }
        delta.subVectors(wrist, shoulder).clampLength(0.15, 0.565);
        wrist.copy(shoulder).add(delta);
        elbowAim.set(-0.65, 0.18, -a.side * 0.62);
        solve(shoulder, wrist, elbowAim, 0.287, 0.287, elbow);
        segment(a.upper, shoulder, elbow);
        segment(a.fore, elbow, wrist);
        a.elbow.position.copy(elbow);
        a.hand.position.copy(wrist);
        a.hand.quaternion.setFromUnitVectors(
          up,
          delta.subVectors(elbow, wrist).normalize(),
        );
      }
    },
  };
}
