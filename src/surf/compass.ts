import { footCycle, running, soleClearance } from "./islandGait";
import { powerKit } from "./riptide";
import { crest } from "./compassHair";
import { limbSkin } from "./compassLimbs";
import { portrait } from "./compassFace";
import { raceJersey, raceShield } from "./compassJersey";
import * as T from "three";
import {
  shortboard,
  deckHeight,
  gripPoint,
  railPoint,
  atlasLivery,
} from "./board";
import { findBoard, findRider } from "./loadout";
import { riderHand } from "./riderHand";
import { paddlePhase } from "./paddlePhase";
import { landingBrace, type Ride } from "./ride";

// Each ring is height, left/right radius, front/back radius and optional
// fore/aft shift. Optional shape(a, v) modulates the cross-section radius
// using anatomical harmonic vectors (quads, calves, deltoids, biceps, spine).
type Ring = [number, number, number, number?];
type ShapeFn = (angle: number, v: number) => number;
function loft(
  rings: Ring[],
  material: T.Material,
  segments = 20,
  print = false,
  shape?: ShapeFn,
) {
  const uv: number[] = [];
  const stride = segments + Number(print);
  const vertices: number[] = [],
    indices: number[] = [];
  const denom = Math.max(1, rings.length - 1);
  for (let row = 0; row < rings.length; row++) {
    const [y, width, depth, shift = 0] = rings[row];
    const v = row / denom;
    for (let k = 0; k < stride; k++) {
      const a = (2 * Math.PI * k) / segments;
      const mod = shape ? shape(a, v) : 1;
      vertices.push(
        width * mod * Math.sin(a),
        y,
        depth * mod * Math.cos(a) + shift,
      );
      if (print) uv.push(k / segments, (y + 0.12) / 0.6);
      if (row && k < segments) {
        const b = row * stride + k,
          n = row * stride + ((k + 1) % stride);
        indices.push(b - stride, n - stride, b, n - stride, n, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  if (print) geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // Seam-average normals along the periodic meridian so lighting wraps
  // continuously around sculpted muscle groups without a crease.
  if (print) {
    const n = geometry.attributes.normal,
      v = new T.Vector3(),
      w = new T.Vector3();
    for (let i = 0; i < n.count; i += stride) {
      v.fromBufferAttribute(n, i)
        .add(w.fromBufferAttribute(n, i + segments))
        .normalize();
      for (const j of [i, i + segments]) n.setXYZ(j, v.x, v.y, v.z);
    }
  }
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
  torso.name = "rig:torso";
  root.add(torso);
  const trunk = loft(
    [
      [-0.12, 0.103, 0.1],
      [-0.085, 0.154, 0.119],
      [0.0, 0.17, 0.12],
      [0.095, 0.153, 0.105],
      [0.2, 0.16, 0.108],
      [0.31, 0.203, 0.138, 0.008],
      [0.39, 0.207, 0.128],
      [0.445, 0.169, 0.106],
      [0.48, 0.077, 0.068],
    ],
    jersey,
    32,
    true,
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
  head.name = "rig:head";
  torso.add(head);
  head.position.y = 0.463;
  let animateFace: ReturnType<typeof portrait>, locks: ReturnType<typeof crest>;
  const sleeves: ReturnType<typeof limbSkin>[] = [],
    leggings: ReturnType<typeof limbSkin>[] = [];
  const collar = [0, 0];
  const baseFace = new T.Group();
  head.add(baseFace);
  baseFace.add(
    loft(
      [
        [0, 0.065, 0.055],
        [0.076, 0.066, 0.061],
        [0.104, 0.071, 0.067],
      ],
      skin,
    ),
  );
  baseFace.add(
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
  oval(baseFace, skin, 0, 0.157, 0.091, 0.021, 0.028, 0.026);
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
    oval(baseFace, skin, side * 0.1, 0.155, -0.009, 0.019, 0.029, 0.018);
    oval(baseFace, hair, side * 0.046, 0.187, 0.08, 0.021, 0.007, 0.006);
    oval(baseFace, hair, side * 0.044, 0.177, 0.087, 0.008, 0.007, 0.004);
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
  const piping = new T.Group();
  torso.add(piping);
  seam(
    piping,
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
    piping,
    [
      [0, 0.325, -0.126],
      [0, 0.24, -0.115],
      [0, 0.15, -0.105],
      [0, 0.064, -0.115],
    ],
    0.004,
    panel,
  );
  function limb(profile: Ring[], mat: T.Material, shape?: ShapeFn) {
    // Limb geometry runs from the proximal joint (+Y) to the distal joint.
    // 24 radial segments keep muscle vector shading smooth under sunlight.
    const m = loft(profile, mat, 24, false, shape);
    root.add(m);
    return m;
  }
  // Harmonic muscle cross-section vectors (quads, calves, biceps, forearms).
  const quadShape: ShapeFn = (a, v) => {
    const mid = Math.sin(Math.PI * v);
    return (
      1 +
      mid *
        (0.075 * Math.cos(a) +
          0.042 * Math.cos(2 * a) -
          0.028 * Math.cos(3 * a))
    );
  };
  const calfShape: ShapeFn = (a, v) => {
    const peak = Math.sin(Math.PI * Math.min(1, v * 1.15));
    return (
      1 +
      peak *
        (-0.095 * Math.cos(a) +
          0.048 * Math.abs(Math.sin(a)) * (v > 0.35 ? 1 : 0))
    );
  };
  const upperArmShape: ShapeFn = (a, v) => {
    const mid = Math.sin(Math.PI * v);
    return 1 + mid * (0.068 * Math.cos(a) + 0.038 * Math.sin(a) * Math.sin(a));
  };
  const foreArmShape: ShapeFn = (a, v) => {
    const upper = Math.sin(Math.PI * v) * (0.55 + 0.45 * v);
    return 1 + upper * (0.055 * Math.sin(2 * a) + 0.04 * Math.cos(a));
  };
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
      quadShape,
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
      calfShape,
    );
    const knee = oval(root, neoprene, 0, 0, 0, 0.071, 0.073, 0.074);
    const foot = new T.Group();
    foot.name = `rig:${side === 1 ? "front" : "rear"}-foot`;
    thigh.name = `${foot.name}:thigh`;
    calf.name = `${foot.name}:calf`;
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
      upperArmShape,
    );
    const fore = limb(
      [
        [0, 0.032, 0.031],
        [0.09, 0.037, 0.035],
        [0.25, 0.04, 0.04],
        [0.46, 0.048, 0.052, 0.002],
        [0.66, 0.059, 0.062, 0.003],
        [0.78, 0.06, 0.062],
        [0.91, 0.055, 0.056],
        [1, 0.05, 0.052],
      ],
      skin,
      foreArmShape,
    );
    const elbow = oval(root, skin, 0, 0, 0, 0.055, 0.056, 0.055);
    const hand = new T.Group();
    hand.name = `rig:${side === 1 ? "rear" : "front"}-hand`;
    upper.name = `${hand.name}:upper`;
    fore.name = `${hand.name}:fore`;
    root.add(hand);
    const { mesh, flex } = riderHand(side, skin);
    hand.add(mesh);
    return { side, upper, fore, elbow, hand, digits: mesh, flex };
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
  const leash = root.children[root.children.length - 1];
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
    grabTarget = new T.Vector3(),
    palmAxes = new T.Matrix4(),
    palmUp = new T.Vector3(),
    palmAcross = new T.Vector3(),
    palmNormal = new T.Vector3();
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
    elbowAim = new T.Vector3(),
    gaze = new T.Euler(0, 0, 0, "YXZ"),
    deltaRotation = new T.Quaternion(),
    neck = new T.Quaternion(),
    wristRotation = new T.Euler(0, 0, 0, "YXZ"),
    grabRotation = new T.Quaternion().setFromEuler(
      new T.Euler(0.31, -Math.PI / 2, 0, "YXZ"),
    ),
    carryRotation = new T.Quaternion().setFromEuler(
      new T.Euler(-1.96, -Math.PI / 2, 0, "YXZ"),
    );
  let smoothTuck = 0.22,
    smoothLean = 0,
    sightline = 0,
    tubeSide = 0,
    flutterPhase = 0,
    ribbonPitch = 0,
    ribbonBank = 0,
    smoothGrab = 0,
    smoothSwitch = 0,
    twist = 0,
    previousSpin = 0,
    impact = 0,
    settle = 0,
    balancePhase = 0,
    armLoad = 0,
    spread = 1,
    lastElapsed = -1;
  let grip = gripPoint(boardId);
  const lowerRail = () => railPoint(boardId, 0, 0.351, Math.PI).x;
  let carryRail = lowerRail();
  const response = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
  let atlas = false;
  function setBoard(boardKey: string) {
    const deck = findBoard(boardKey);
    if (deck.id === boardId) return board;
    const next = shortboard(deck.id);
    if (atlas) prepareMapBoard(next);
    next.visible = board.visible;
    next.position.copy(board.position);
    next.quaternion.copy(board.quaternion);
    const casts = board.children[0].castShadow;
    next.traverse((part) => {
      if (part instanceof T.Mesh) part.castShadow = casts;
    });
    root.remove(board);
    releaseBoard(board);
    board = next;
    boardId = deck.id;
    grip = gripPoint(boardId);
    carryRail = lowerRail();
    root.add(board);
    return board;
  }
  function setLoadout(riderKey: string, boardKey: string) {
    const look = findRider(riderKey);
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
    setBoard(boardKey);
  }
  const textile = raceJersey();
  const power = powerKit(root, arms, textile, material(0x83eaff, 0.36));
  const ties: T.Mesh[] = [];
  const deckMaterials = new Set<T.Material>();
  function prepareMapBoard(deck: typeof board) {
    atlasLivery(deck);
    deckMaterials.clear();
    deck.traverse((node) => {
      if (node instanceof T.Mesh) {
        for (const mat of [node.material].flat()) {
          mat.alphaHash = true;
          deckMaterials.add(mat);
        }
      }
    });
  }
  const { lerp, smoothstep } = T.MathUtils;
  // Called after pose(), so transitions use the moving rider's actual stance,
  // including the last carve, instead of interpolating from a fixed idle rig.
  const poseTarget = new T.Vector3(),
    poseAngles = new T.Euler(0, 0, 0, "YXZ");
  function relax(sit: number, paddle: number, time: number, strokeTime = time) {
    const mix = Math.min(1, sit + paddle);
    if (mix <= 0) return;
    const prone = paddle / (sit + paddle);
    const breath = Math.sin(time * 1.68);
    const glance = Math.sin(0.52 * time);
    const cycle = paddlePhase(strokeTime);
    const pull = Math.sin(cycle);
    // Brace over the rails midway through the pop-up. Once seated keep
    // the pelvis on the deck, with the breathing motion in the shoulders.
    const brace = 4 * mix * (1 - mix);
    const z = lerp(-0.11, -0.17, prone);
    torso.position.lerp(
      poseTarget.set(0, deckHeight(z) + lerp(0.155, 0.145, prone), z),
      mix,
    );
    torso.position.z += 0.085 * brace;
    torso.rotation.x =
      lerp(
        torso.rotation.x,
        lerp(
          0.085 + 0.023 * breath - 0.24 * root.rotation.x,
          1.37 + 0.018 * Math.cos(2 * cycle),
          prone,
        ),
        mix,
      ) +
      0.34 * brace;
    torso.rotation.y = lerp(
      torso.rotation.y,
      lerp(0.09 * glance, 0.066 * Math.cos(cycle), prone),
      mix,
    );
    torso.rotation.z = lerp(
      torso.rotation.z,
      lerp(
        -0.38 * root.rotation.z + 0.035 * Math.sin(time),
        -0.16 * pull,
        prone,
      ),
      mix,
    );
    torso.updateMatrix();

    // Keep sight of the horizon independently of alternating shoulder roll.
    gaze.set(
      lerp(0.025 + 0.045 * breath, 0.23 + 0.04 * Math.cos(2 * cycle), prone) -
        0.47 * root.rotation.x,
      lerp(
        0.45 * glance + 0.13 * Math.sin(1.28 * time),
        0.18 * smoothLean,
        prone,
      ),
      -0.5 * root.rotation.z,
    );
    neck
      .copy(torso.quaternion)
      .invert()
      .multiply(deltaRotation.setFromEuler(gaze));
    head.quaternion.slerp(neck, mix);
    for (const tie of ties)
      tie.rotation.x = lerp(
        tie.rotation.x,
        0.22 + 0.12 * prone + 0.04 * breath,
        mix,
      );
    // The standing ankle loop is submerged with the foot or under the shin.
    if (mix > 0.15) leash.visible = false;
    for (const l of legs) {
      const side = -l.side;
      const swing = Math.sin(1.85 * time + side);
      hip.set(0.12 * side, -0.046, 0).applyMatrix4(torso.matrix);
      ankle
        .set(0, 0.095, 0)
        .applyQuaternion(l.foot.quaternion)
        .add(l.foot.position);
      // Open each knee first, then lower the feet outside the widest rail.
      // When prone the knees rest on deck and the ankles flutter above the pad.
      poseTarget.set(
        side * lerp(0.476 + 0.018 * swing, 0.145, prone),
        lerp(-0.25, 0.248 + 0.052 * (1 + side * pull), prone),
        lerp(0.005 + 0.07 * swing, -0.998 + 0.014 * side * pull, prone),
      );
      ankle.lerp(poseTarget, mix);
      ankle.y += brace * lerp(0.17, 0.11, prone);
      ankle.x +=
        side *
        (brace * lerp(0.225, 0.125, prone) + 0.98 * prone * (1 - prone) * mix);
      ankle.y += 0.66 * prone * (1 - prone) * mix;
      delta.subVectors(ankle, hip).clampLength(0.12, 0.813);
      ankle.copy(hip).add(delta);
      forwardKnee
        .set(0.86, 0.25, 0.5 * l.side)
        .lerp(
          poseTarget.set(
            side * lerp(0.52, 0.26, prone),
            lerp(0.53, -0.28, prone),
            1,
          ),
          mix,
        );
      solve(hip, ankle, forwardKnee, 0.405, 0.409, knee);
      // The prone knee is supported by the board, rather than free to
      // fold below it when a foot kicks up.
      if (paddle > 0) {
        poseTarget.set(side * 0.126, deckHeight(-0.62) + 0.084, -0.62);
        delta.subVectors(poseTarget, hip).setLength(0.405);
        knee.lerp(poseTarget.copy(hip).add(delta), paddle);
        // Swing around the rail rather than shortening the leg while
        // bringing the knee back underneath the body.
        knee.x += side * 0.8 * paddle * (1 - paddle);
        delta.subVectors(knee, hip).setLength(0.405);
        knee.copy(hip).add(delta);
        delta.subVectors(ankle, knee).setLength(0.409);
        ankle.copy(knee).add(delta);
      }
      segment(l.thigh, hip, knee);
      segment(l.calf, knee, ankle);
      l.knee.position.copy(knee);
      poseAngles.set(
        lerp(0.62 + 0.08 * swing, 0.21 + 0.11 * side * pull, prone),
        side * lerp(0.18, Math.PI - 0.09, prone),
        0.08 * side,
      );
      l.foot.quaternion.slerp(deltaRotation.setFromEuler(poseAngles), mix);
      l.foot.position
        .set(0, -0.095, 0)
        .applyQuaternion(l.foot.quaternion)
        .add(ankle);
    }

    for (const a of arms) {
      const side = a.side;
      const stroke = side * pull;
      const reach = side * Math.cos(cycle);
      const recovery = Math.max(0, -stroke);
      shoulder.set(side * 0.178, 0.369, 0.005).applyMatrix4(torso.matrix);
      // Each hand spears in ahead of the shoulder, sweeps towards the hip
      // under water and returns above the rail with the elbow leading.
      poseTarget.copy(shoulder);
      poseTarget.x += side * (0.205 + 0.13 * recovery + 0.03 * stroke);
      poseTarget.y -= 0.205 + 0.256 * stroke;
      poseTarget.z += 0.42 * reach + 0.044;
      const skim = smoothstep(side * glance, 0.48, 0.97);
      wrist
        .set(
          side * (0.265 + 0.15 * skim),
          0.152 - 0.06 * skim,
          -0.25 + 0.025 * breath + 0.085 * skim,
        )
        .lerp(poseTarget, prone);
      wrist.lerp(poseTarget.set(side * 0.26, 0.17, 0.24), brace * 0.68);
      wrist.lerp(a.hand.position, 1 - mix);
      delta.subVectors(wrist, shoulder).clampLength(0.15, 0.567);
      wrist.copy(shoulder).add(delta);
      elbowAim
        .set(-0.65, 0.18, -side * 0.62)
        .lerp(poseTarget.set(side, 0.1 + 0.77 * prone, -1 + 0.64 * prone), mix);
      solve(shoulder, wrist, elbowAim, 0.287, 0.287, elbow);
      segment(a.upper, shoulder, elbow);
      segment(a.fore, elbow, wrist);
      a.elbow.position.copy(elbow);
      a.hand.position.copy(wrist);
      poseAngles.set(
        lerp(-1.19 + 0.55 * skim, -1.02 * reach - 0.23 * recovery, prone),
        -0.16 * side,
        side * 0.09,
      );
      a.hand.quaternion.slerp(deltaRotation.setFromEuler(poseAngles), mix);
      a.flex(0.18 + 0.19 * prone * Math.max(0, stroke));
    }
  }

  return {
    root,
    relax,
    hands: arms.map((arm) => arm.hand),
    setLoadout,
    setBoard,
    setPower: power.setPower,
    mapOutfit() {
      if (atlas) return;
      setLoadout("kelp", "compass");
      atlas = true;
      prepareMapBoard(board);
      neoprene.color.setHex(0x102440);
      panel.color.setHex(0x174463);
      skin.color.setHex(0xbd7752);
      jersey.color.setHex(0x132943);
      trim.color.setHex(0xffce46);
      hair.color.setHex(0x301f2a);
      // Keep laminated suit/trim/sole parts on one roughness so batchOutfit()
      // still merges them into minimal draw calls, while jersey and skin stay
      // distinctly matte for natural material contrast.
      const amber = material(0xffa42b, 0.36);
      neoprene.roughness =
        panel.roughness =
        trim.roughness =
        sole.roughness =
          amber.roughness;
      neoprene.metalness = 0.08;
      jersey.roughness = 0.62;
      skin.roughness = 0.58;
      // Athletic V-taper: broader shoulders and trimmer waist silhouette.
      torso.scale.set(1.095, 1.09, 1.08);
      head.position.y = 0.443;
      head.scale.setScalar(1.045);
      piping.visible = false;
      const handSkin = skin.clone();
      handSkin.vertexColors = true;
      for (const arm of arms) arm.digits.material = handSkin;
      trunk.material = textile;
      const teal = material(0x5cb8bb, 0.46),
        sand = material(0xffdd95, 0.46);
      for (const { foot } of legs) {
        foot.add(
          loft(
            [
              [0.088, 0.06, 0.074, 0.005],
              [0.122, 0.057, 0.057, -0.008],
              [0.152, 0.051, 0.053, -0.009],
            ],
            panel,
          ),
        );
        foot.add(
          loft(
            [
              [0.121, 0.058, 0.059, -0.008],
              [0.131, 0.057, 0.059, -0.008],
            ],
            teal,
          ),
        );
        foot.add(
          loft(
            [
              [0.145, 0.054, 0.055, -0.009],
              [0.15, 0.054, 0.055, -0.009],
            ],
            sand,
          ),
        );
        for (const side of [-1, 1]) {
          seam(
            foot,
            [
              [0.04 * side, 0.063, -0.06],
              [0.061 * side, 0.059, 0.005],
              [0.053 * side, 0.065, 0.079],
              [0.029 * side, 0.052, 0.132],
            ],
            0.004,
            teal,
          );
          seam(
            foot,
            [
              [0.052 * side, 0.082, 0.055],
              [0.04 * side, 0.11, 0.054],
              [0, 0.126, 0.046],
            ],
            0.005,
            amber,
          );
        }
      }
      // The collar overlaps the jersey and the base of the neck.
      torso.add(
        loft(
          [
            [0.428, 0.173, 0.108],
            [0.458, 0.124, 0.092],
            [0.479, 0.09, 0.081],
            [0.498, 0.083, 0.077],
          ],
          jersey,
        ),
      );
      const raceRed = material(0xe9401c, amber.roughness);
      for (const a of arms) {
        a.upper.add(
          loft(
            [
              [0.105, 0.059, 0.059],
              [0.165, 0.061, 0.061],
              [0.4, 0.071, 0.072],
              [0.49, 0.073, 0.075],
            ],
            raceRed,
          ),
        );
        a.upper.add(
          loft(
            [
              [0.035, 0.055, 0.056],
              [0.109, 0.06, 0.061],
            ],
            panel,
          ),
        );
        a.fore.add(
          loft(
            [
              [0.04, 0.042, 0.044],
              [0.16, 0.046, 0.047],
            ],
            panel,
          ),
        );
        a.fore.add(
          loft(
            [
              [0.16, 0.046, 0.047],
              [0.215, 0.047, 0.048],
            ],
            trim,
          ),
        );
        a.upper.scale.x = a.upper.scale.z = 1.02;
      }
      for (const l of legs) {
        l.thigh.add(
          loft(
            [
              [0.19, 0.091, 0.092],
              [0.32, 0.101, 0.102],
            ],
            panel,
          ),
        );
        l.thigh.add(
          loft(
            [
              [0.32, 0.101, 0.102],
              [0.338, 0.102, 0.103],
            ],
            amber,
          ),
        );
      }
      baseFace.visible = styles.kelp.visible = false;
      head.add(
        loft(
          [
            [0, 0.059, 0.057],
            [0.07, 0.058, 0.058, -0.004],
            [0.122, 0.069, 0.065, -0.006],
          ],
          skin,
        ),
      );
      animateFace = portrait(head, skin);
      const lip = material(0x733933, 0.68);
      head.add(raceShield());
      const frost = material(0xb6f8ff, 0.22);
      for (const x of [-0.063, -0.057]) {
        const pts = [];
        for (let j = 0; j < 4; j++) {
          const v = x + 0.002 * j;
          pts.push([
            v,
            0.17 + 0.002 * j,
            0.0038 + 0.109 * Math.sqrt(1 - (v / 0.106) ** 2),
          ]);
        }
        seam(head, pts, 0.00083, frost);
      }
      for (let j = 0; j < 3; j++) {
        const x = 0.033 + j * 0.007;
        seam(
          head,
          [
            [x, 0.212, 0.1045 - x * x * 5],
            [x + 0.005, 0.221, 0.1055 - (x + 0.005) ** 2 * 5],
          ],
          0.00145,
          neoprene,
        );
      }
      torso.add(
        loft(
          [
            [0.426, 0.145, 0.107],
            [0.46, 0.113, 0.092],
            [0.495, 0.092, 0.084],
            [0.514, 0.091, 0.083],
            [0.517, 0.055, 0.048],
            [0.514, 0.001, 0.001],
          ],
          panel,
          40,
        ),
      );
      torso.add(
        loft(
          [
            [0.505, 0.092, 0.084],
            [0.512, 0.092, 0.084],
          ],
          amber,
          40,
        ),
      );
      for (const side of [-1, 1]) {
        seam(
          head,
          [
            [side * 0.099, 0.176, -0.018],
            [side * 0.102, 0.18, 0.036],
            [side * 0.085, 0.187, 0.068],
            [side * 0.048, 0.193, 0.096],
            [0, 0.193, 0.109],
          ],
          0.0048,
          neoprene,
        );
        const ear = oval(
          head,
          skin,
          side * 0.095,
          0.153,
          -0.01,
          0.013,
          0.026,
          0.016,
        );
        ear.rotation.x = -0.31;
        oval(head, lip, side * 0.105, 0.154, -0.007, 0.004, 0.012, 0.009);
      }
      // Follow the skull from the brow to the nape. The headband
      // passes inside the curls instead of floating around them.
      head.add(
        loft(
          [
            [0.101, 0.01, 0.026, -0.053],
            [0.121, 0.061, 0.053, -0.044],
            [0.157, 0.083, 0.063, -0.039],
            [0.194, 0.1, 0.082, -0.028],
            [0.218, 0.103, 0.104, -0.009],
            [0.238, 0.104, 0.105, -0.011],
            [0.26, 0.1, 0.1, -0.012],
            [0.289, 0.087, 0.084, -0.014],
            [0.314, 0.067, 0.06, -0.014],
            [0.336, 0.001, 0.001, -0.013],
          ],
          hair,
          26,
        ),
      );
      locks = crest();
      locks.name = "rig:locks";
      head.add(locks);
      for (const a of arms) {
        a.upper.visible = a.elbow.visible = false;
        // Retain the forearm transform for the illuminated power cuff.
        a.fore.layers.disableAll();
        for (const child of a.fore.children)
          child.visible = child.name.startsWith("rig:");
        sleeves.push(limbSkin(root, true, torso, a.side));
      }
      for (const l of legs) {
        l.thigh.visible = l.calf.visible = l.knee.visible = false;
        leggings.push(limbSkin(root, false));
      }
      head.add(
        loft(
          [
            [0.202, 0.102, 0.107, -0.007],
            [0.223, 0.108, 0.111, -0.007],
            [0.234, 0.108, 0.109, -0.009],
          ],
          trim,
          32,
        ),
      );
      head.add(
        loft(
          [
            [0.202, 0.104, 0.109, -0.007],
            [0.21, 0.107, 0.111, -0.007],
          ],
          amber,
          32,
        ),
      );
      oval(head, amber, 0.002, 0.204, -0.121, 0.025, 0.02, 0.02);
      for (const side of [-1, 1]) {
        const tie = loft(
          [
            [-0.194, 0.01, 0.004],
            [-0.13, 0.018, 0.006],
            [0, 0.017, 0.012],
          ],
          side > 0 ? trim : amber,
          8,
        );
        tie.position.set(0.012 * side, 0.206, -0.123);
        tie.name = "rig:tie";
        head.add(tie);
        ties.push(tie);
      }
      root.traverse((part) => {
        if (part instanceof T.Mesh) part.castShadow = true;
      });
    },
    pose(
      r: Ride & { switchStance?: boolean },
      hold: boolean,
      dt: number,
      cover: number,
      wallSide: number,
      waterLoad = 0,
      beach = 0,
      phase = 0,
      stride = 0,
      floater = 0,
      inversion = 0,
      carryBoard = 1,
      weaponGrip = 0,
      recoil = 0,
      rest?: { sit: number; paddle: number; strokeTime: number },
      style?: { turn: number; lay: number; lift: number },
      weapon: "gun" | "trident" = "gun",
      faceSide = 0,
      victory = -1,
      kite = 0,
      kick = 0,
      pullBar = 0,
      ground?: {
        forward: number;
        side: number;
        pivot?: number;
        drive?: number;
      },
      relativeSpeed = r.vertical,
    ) {
      // Unweight the leading foot, step clear, then draw the near rail
      // under the arm. Run the same motion in reverse on re-entry.
      const stand = smoothstep(beach, 0.14, 0.94);
      const pickup = smoothstep(beach, 0.46, 1);
      // Both directions pass through the same airborne pose. Use the
      // transition phase so turning back midway cannot restart the hop.
      const hopTime = T.MathUtils.clamp((beach - 0.045) / 0.42, 0, 1);
      const hop = atlas ? 4 * hopTime * (1 - hopTime) : 0;
      const run = running(stride);
      const grounded = smoothstep(beach, 0.9, 1);
      const grade = (ground?.forward ?? 0) * grounded;
      const camber = (ground?.side ?? 0) * grounded;
      const swing = Math.sin(phase) * Math.min(1, stride);
      const pivot = (ground?.pivot ?? 0) * grounded;
      const support = -Math.cos(phase) * (stride + 0.52 * Math.abs(pivot));
      const drive = (ground?.drive ?? 0) * grounded;
      const load = Math.abs(drive);
      const bounce = Math.cos(phase * 2 - 0.24 * run) * Math.min(1, stride);
      const dip = Math.sin(stand * Math.PI);
      const stoop =
        smoothstep(beach, 0.2, 0.51) * (1 - smoothstep(beach, 0.56, 0.93));
      // In a missed landing the rider slips heel-side, then catches
      // the displaced rail to climb back on. Drive the whole sequence
      // from physics recovery so a restart cannot leave a stale pose.
      const fall =
        atlas && r.recovery > 0
          ? (1 - smoothstep(r.recovery, 0.66, 0.85)) *
            smoothstep(r.recovery, 0, 0.51)
          : 0;
      // Push the torso out first, then plant the leading boot while the
      // trailing leg is still hanging below the surface.
      const pull = fall * (1 - smoothstep(r.recovery, 0.26, 0.53));
      if (atlas) {
        const opacity = lerp(1, carryBoard, pickup);
        board.visible = opacity > 0.001;
        for (const material of deckMaterials) {
          if (material instanceof T.MeshStandardMaterial)
            material.alphaHash = opacity < 0.99;
          material.opacity = opacity;
        }
        leash.visible = beach < 0.25 && fall < 0.12;
        board.rotation.set(
          (-0.085 + 0.036 * swing) * pickup - 0.11 * fall,
          (0.11 + 0.045 * support) * pickup + 0.2 * fall,
          (1.62 + 0.045 * support) * pickup + 0.42 * fall - 0.16 * pull,
        );
        // Hold the board cleanly outside the left hip/arm on land so the
        // deck and fins never slice through the surfer's torso.
        board.position.set(
          -0.535 * smoothstep(beach, 0.26, 0.46) +
            (0.295 - 0.028 * support) * pickup +
            0.46 * fall,
          (0.96 + 0.028 * bounce) * pickup,
          -0.06 * dip + 0.08 * fall + 0.05 * swing * pickup,
        );
      }
      // Steering is in travel space; the skeleton lives in board space. When
      // a 180 lands, the same turn must still move the rider into the carve.
      const stance = r.switchStance ? -1 : 1;
      const airborne = r.air > 0;
      const brace = landingBrace(r.air, relativeSpeed);
      const lean =
        r.lean * stance * (1 - 0.52 * smoothstep(r.air, 0, 0.35) * (1 - brace));
      const wall = wallSide * stance;
      // Distinct phases: load the rails, extend on pop, tuck in flight, then
      // brace before contact. The last two use actual vertical motion, not an
      // arbitrary animation timer, including when a swell rises underneath.
      const launch = airborne
        ? T.MathUtils.smoothstep(relativeSpeed, 1.0, 3.7) *
          (1 - T.MathUtils.smoothstep(r.air, 0.18, 0.66))
        : 0;
      // Unwind a fast flip before the board hits, even when a high
      // descent rate leaves only a few frames below the usual brace height.
      const spot =
        atlas && airborne && relativeSpeed < -0.1
          ? (1 - T.MathUtils.smoothstep(r.air / -relativeSpeed, 0.075, 0.31)) *
            T.MathUtils.smoothstep(-relativeSpeed, 1.1, 4.5)
          : 0;
      const reach = airborne && hold ? 1 - Math.max(spot, brace) : 0;
      // A new ride reuses the model. Clear the old stunt pose instead of
      // carrying its impact or switch stance into the dock/locker preview.
      const reset = lastElapsed < 0 || r.elapsed < lastElapsed;
      if (r.elapsed < lastElapsed) {
        smoothTuck = 0.22;
        smoothLean = lean;
        smoothGrab = reach;
        smoothSwitch = Number(stance < 0);
        impact = settle = 0;
        balancePhase = flutterPhase = 0;
        armLoad = 0;
        spread = Number(!airborne);
        twist = 0;
        previousSpin = r.spin;
      }
      // Fade the signed pressure instead of snapping the arms across the
      // chest when the rider changes direction under the lip.
      const pressure = airborne || r.recovery ? 0 : wall * cover;
      tubeSide = reset
        ? pressure
        : lerp(tubeSide, pressure, response(pressure ? 17 : 10, dt));
      const pocket = atlas
        ? Math.abs(tubeSide) * (1 - stand) * (1 - fall) * spread
        : 0;
      const bankSide = Math.sign(tubeSide);
      lastElapsed = r.elapsed;
      // Keep the felt impact for a short moment after the physical impulse
      // fades. The rider compresses quickly under load and recovers gradually.
      impact = Math.max(r.compression, impact * Math.exp(-5.2 * dt));
      // The hips take the impulse first. Let the shoulders and hands
      // catch up as the knees extend and the board trims forward again.
      settle += (impact - settle) * response(8, dt);
      const rebound = atlas ? (settle - impact) * (1 - stand) * (1 - fall) : 0;
      smoothSwitch += (Number(stance < 0) - smoothSwitch) * response(7, dt);
      smoothLean += (lean - smoothLean) * response(5.5, dt);
      smoothGrab +=
        (reach - smoothGrab) * response(reach > smoothGrab ? 19 : 22, dt);
      // The head spots the turn, the shoulders wind, and the arms come
      // toward the chest during rotation. Don't read heading: a tight carve
      // or a switch landing isn't an aerial spin.
      const spinRate = airborne && dt > 0 ? (r.spin - previousSpin) / dt : 0;
      previousSpin = r.spin;
      const spinning =
        T.MathUtils.clamp(spinRate / 5.4, -1, 1) *
        (1 - Math.max(brace, spot)) *
        (1 - smoothGrab);
      twist += (spinning - twist) * response(spinning ? 12 : 16, dt);
      const pace = T.MathUtils.smoothstep(r.speed, 3, 15);
      // Integrate the rhythm. Multiplying elapsed time by a changing speed
      // makes breathing jitter after a long ride.
      balancePhase += dt * (2.4 + pace * 2.1);
      flutterPhase += dt * (12 + 5 * pace);
      armLoad += (r.charge - armLoad) * response(17, dt);
      spread += (Number(!airborne) - spread) * response(14, dt);
      // Up the Kraken's arms and steep wave faces the board pitches
      // nose-up. Lead with the chest and trail a hand for balance.
      const climb = atlas
        ? smoothstep(-root.rotation.x * stance, 0.18, 0.72) *
          spread *
          (1 - stand) *
          (1 - fall)
        : 0;
      const groundTuck =
        0.15 +
        waterLoad +
        0.2 * pace +
        0.61 * r.charge +
        0.22 * Math.abs(lean) +
        0.74 * impact +
        0.52 * (atlas ? pocket : cover) +
        0.4 * floater +
        0.24 * climb;
      // Pull the legs in while rotating, release them before contact.
      const coil = atlas ? Math.abs(twist) : 0;
      let airTuck = T.MathUtils.lerp(0.55 + 0.19 * coil, 0.13, launch);
      airTuck = T.MathUtils.lerp(airTuck, 0.96, smoothGrab);
      airTuck = lerp(airTuck, 1, inversion);
      airTuck = lerp(airTuck, 0.69, brace);
      airTuck = lerp(airTuck, 0.32, spot * (1 - inversion));
      const target = T.MathUtils.clamp(airborne ? airTuck : groundTuck, 0.1, 1);
      const rate = launch > 0.1 ? 24 : target > smoothTuck ? 20 : 8.5;
      smoothTuck += (target - smoothTuck) * response(rate, dt);
      const tuck = smoothTuck;
      const rhythm =
        Math.sin(balancePhase) * 0.009 * (airborne ? 0 : 1 - impact);
      const counter = T.MathUtils.clamp(lean - smoothLean, -0.8, 0.8);
      // Feet remain pinned to the deck. Vary the pelvis and shoulder position
      // relative to them for real weight transfer instead of scaling the rig.
      const weight = smoothLean * (atlas ? 0.168 : 0.137) + counter * 0.095;
      const carve = smoothstep(Math.abs(smoothLean), 0.2, 0.94) * spread;
      const travel = 1 - 2 * smoothSwitch;
      // Spot the new line first, plant the back foot and let the upper
      // body follow as the outside fin starts to hold.
      const planted = atlas
        ? spread *
          (1 - stand) *
          (1 - fall) *
          pace *
          (1 - pocket) *
          (1 - smoothGrab)
        : 0;
      const transfer = planted * (lean - stance * r.rail);
      const edgeLoad = planted * Math.abs(r.rail) * carve;
      torso.position.set(
        -0.042 +
          weight +
          (atlas ? pocket * bankSide : cover * wall) * 0.085 +
          0.075 * smoothGrab,
        0.85 - 0.4 * tuck + rhythm - 0.035 * smoothGrab,
        -0.023 +
          stance * (0.025 * pace - 0.062 * r.charge + 0.075 * launch) +
          0.02 * smoothGrab,
      );
      torso.rotation.order = "YXZ";
      torso.rotation.set(
        0.14 + tuck * 0.51 + smoothGrab * 0.12 - launch * 0.07,
        1.17 +
          smoothSwitch * 0.67 -
          lean * 0.26 -
          counter * 0.3 +
          smoothGrab * 0.14 +
          twist * 0.23,
        -lean * 0.19 - (atlas ? pocket * bankSide : cover * wall) * 0.16,
      );
      if (atlas) {
        torso.position.y -= 0.058 * edgeLoad;
        torso.position.z -=
          travel * (0.072 * Math.abs(transfer) + 0.045 * edgeLoad);
        torso.rotation.y += 0.24 * transfer;
        torso.rotation.z -= 0.09 * edgeLoad * lean;
        // Set the tail into the wave, then drive over the front knee as
        // the rail releases. Counter-rotate the shoulders before the hips.
        torso.position.z +=
          travel * (0.048 * pace - 0.116 * carve - 0.05 * impact) * spread;
        // On release, drive out of the bottom turn over the front foot.
        // Only use the unloading edge, so reversing rails never adds a
        // second squat when the surfer crosses the stringer.
        const release =
          Math.max(0, Math.abs(smoothLean) - Math.abs(lean)) * spread;
        torso.position.z +=
          travel * (0.19 * release + 0.075 * rebound + 0.12 * climb);
        // Carve anticipation dip + asymmetric landing absorption.
        const carveDip = Math.abs(counter) * 0.055 * spread;
        torso.position.y += 0.095 * release - 0.065 * carve - carveDip;
        torso.rotation.x +=
          0.18 * rebound - 0.085 * spot + 0.14 * release + 0.11 * carveDip;
        torso.rotation.z += travel * impact * 0.09 * spread;
        // Lean forward into the tube. Shift the hips toward the wall
        // while the leading shoulder ducks and points down the open line.
        torso.position.z += travel * (0.115 * floater + 0.117 * pocket);
        torso.position.y -= pocket * 0.053;
        torso.rotation.z -= travel * 0.26 * pocket;
        // Fold around the hips through the inverted part of a rodeo.
        // Keep the feet on the deck and the grabbing hand on the rail.
        torso.position.y -= 0.056 * inversion;
        torso.rotation.x += 0.14 * floater + 0.155 * inversion;
        torso.position.lerp(
          delta.set(
            0.015 - (0.041 - 0.022 * run) * support + 0.042 * lean * stride,
            lerp(0.908, 0.857 + 0.032 * bounce, Math.min(stride, 1)) -
              0.024 * run -
              0.037 * load -
              0.083 * run * bounce +
              0.006 * Math.sin(balancePhase),
            0,
          ),
          stand,
        );
        // Let the hips settle between the uphill knee and downhill heel.
        torso.position.y -= 0.13 * Math.abs(grade) + 0.054 * Math.abs(camber);
        torso.position.y += 0.245 * hop - 0.105 * dip - 0.155 * stoop;
        // Crisp upright walk and gentle athletic lean only when actually moving.
        torso.rotation.x =
          lerp(
            torso.rotation.x + 0.03 + 0.51 * Math.min(lean, 0) * spread,
            0.035 +
              0.058 * Math.min(1, stride) +
              0.15 * run +
              0.23 * grade +
              0.14 * drive,
            stand,
          ) +
          0.23 * dip;
        // Natural counter-rotation: shoulders twist opposite the leading leg.
        torso.rotation.y = lerp(
          lerp(
            torso.rotation.y - 0.24 - 0.14 * lean + 0.16 * twist,
            Math.PI / 2 -
              0.63 * travel +
              (0.23 * lean + 0.22 * counter) * travel,
            spread,
          ),
          -(0.132 + 0.075 * run) * swing + 0.11 * lean * stride,
          stand,
        );
        torso.rotation.z =
          lerp(
            torso.rotation.z -
              0.12 * lean -
              travel * (0.12 * carve - 0.22 * climb),
            0.045 * support - 0.16 * lean * stride,
            stand,
          ) +
          0.12 * dip +
          0.56 * stoop;
        if (fall > 0) {
          torso.position.lerp(delta.set(-0.24, -0.155, -0.08), fall);
          torso.position.y += 0.17 * pull;
          torso.position.x += 0.115 * pull;
          torso.rotation.x = lerp(torso.rotation.x, 0.92, fall) + 0.16 * pull;
          torso.rotation.y = lerp(torso.rotation.y, 1.33, fall);
          torso.rotation.z = lerp(torso.rotation.z, -0.08, fall);
        }
      }
      const wet = 1 - stand * 0.82,
        breath = Math.sin(balancePhase * 0.55);
      const freeBoard =
        (1 - stand) *
        (1 - fall) *
        (1 - Number(airborne)) *
        (1 - weaponGrip) *
        (1 - pocket);
      const since = r.elapsed - r.touchAt;
      const wobble =
        freeBoard *
        r.touchSide *
        r.touchError *
        Math.sin(17 * since) *
        Math.exp(-6 * Math.max(0, since)) *
        Number(since >= 0 && since < 0.8);
      const salute = Math.max(
        victory > 3 && victory < 5.1 && !airborne && freeBoard > 0.5
          ? Math.sin((Math.PI * (victory - 3)) / 2.1) ** 2
          : 0,
        freeBoard *
          (r.landedAir && r.touchError < 0.22 && since > 0.2 && since < 1.12
            ? Math.sin((Math.PI * (since - 0.2)) / 0.92) ** 2
            : 0),
      );
      const dodgeTime = r.elapsed - r.evadeAt;
      const evade =
        dodgeTime >= 0 && dodgeTime < 0.55
          ? r.evadeSide * Math.sin((Math.PI * dodgeTime) / 0.55) ** 2
          : 0;
      const thrust = weapon === "trident" ? weaponGrip * recoil : 0;
      const lay = style?.lay ?? 0,
        snap = style?.turn ?? 0;
      torso.rotation.z += 0.33 * wobble + 0.31 * lay - 0.23 * evade;
      torso.rotation.y -= snap * 0.66 + thrust * 0.21;
      torso.position.y -=
        0.09 * Math.abs(lay) +
        0.07 * Math.abs(evade) +
        0.04 * r.pumpLoad * freeBoard;
      torso.position.y += 0.048 * (style?.lift ?? 0);
      torso.scale.z = 1.08 + 0.012 * breath;
      torso.scale.x = 1.095 + 0.005 * breath;
      torso.updateMatrix();
      if (atlas) {
        let settle = 0;
        for (const l of legs) {
          const front = l.side === 1;
          const plant = front
            ? smoothstep(beach, 0.02, 0.51)
            : smoothstep(beach, 0.31, 0.91);
          const lift = Math.sin(Math.PI * plant);
          const z = l.side * 0.49;
          const foot = footCycle(phase, l.side, stride);
          let toeYaw = 0;
          if (Math.abs(pivot) > 0.001) {
            const turn = footCycle(phase, l.side, 1);
            toeYaw = turn.z * pivot * 1.18;
            foot.z += l.side * 0.107 * toeYaw;
            foot.y += turn.y * 0.58 * Math.abs(pivot);
          }
          foot.z *= 1 - 0.49 * Math.abs(grade);
          l.foot.position.set(
            lerp(
              l.side * 0.044,
              -l.side * (0.107 - 0.025 * Math.min(1, stride) - 0.027 * run),
              front ? smoothstep(beach, 0.37, 0.51) : plant,
            ) +
              0.19 * lift,
            lerp(
              deckHeight(z) + (front ? 0.002 : 0.014),
              0.006 + foot.y + soleClearance(foot.roll),
              plant,
            ) +
              0.163 * lift +
              0.255 * hop,
            lerp(z, foot.z, plant) + 0.07 * lift,
          );
          l.foot.position.y += grade * foot.z + camber * l.foot.position.x;
          // Kick the trailing foot clear while the front foot keeps the deck.
          if (kick && l.side !== stance) {
            l.foot.position.x -= 0.39 * kick;
            l.foot.position.y += 0.28 * kick;
            l.foot.position.z -= stance * 0.1 * kick;
          }
          l.foot.rotation.set(
            0.23 * lift + foot.roll * plant - Math.atan(grade) * 0.68,
            lerp(front ? 1.08 : 1.42, toeYaw - l.side * 0.075, plant),
            Math.atan(camber) * 0.68,
            "YXZ",
          );
          if (kick && l.side !== stance) l.foot.rotation.x += 0.44 * kick;
          const remount =
            l.side === stance ? fall - 0.38 * pull : fall + 0.23 * pull;
          l.foot.position.lerp(
            delta.set(-0.405, -0.695, l.side * 0.26),
            remount,
          );
          if (grounded > 0) {
            // Solve the height shared by both hips before posing the spine.
            // Never lengthen a shin to reach the downhill ankle.
            hip.set(-l.side * 0.12, -0.046, 0).applyMatrix4(torso.matrix);
            ankle
              .set(0, 0.095, 0)
              .applyQuaternion(l.foot.quaternion)
              .add(l.foot.position);
            const horizontal = (hip.x - ankle.x) ** 2 + (hip.z - ankle.z) ** 2;
            const reach = Math.sqrt(Math.max(0, 0.813 ** 2 - horizontal));
            settle = Math.max(settle, hip.y - ankle.y - reach);
          }
        }
        if (settle > 0) {
          torso.position.y -= grounded * settle;
          torso.updateMatrix();
        }
      }
      head.rotation.set(
        -0.11 - tuck * 0.15 - launch * 0.12 + smoothGrab * 0.19 + brace * 0.08,
        -0.89 +
          smoothSwitch * 1.78 +
          lean * 0.32 -
          counter * 0.22 -
          smoothGrab * 0.12 +
          twist * 0.37,
        0.04 + lean * 0.18,
      );
      if (atlas) {
        head.rotation.x = lerp(head.rotation.x, -0.065, stand) + 0.22 * dip;
        head.rotation.y = lerp(
          head.rotation.y + 0.14 + 0.32 * lean + 0.32 * transfer,
          0,
          stand,
        );
        head.rotation.z *= 1 - stand;
        // Keep eyes on the landing in the tuck and chin above the foam.
        head.rotation.x = lerp(
          head.rotation.x + 0.14 * spot - 0.29 * smoothGrab - 0.12 * coil,
          -0.72,
          fall,
        );
        head.rotation.y = lerp(head.rotation.y + 0.19 * twist, -0.26, fall);
        // Spot the exit independently of board roll. Keep a little bank
        // in the gaze while the legs absorb the changing wave slope.
        // The gaze leads the carve. Limit the angular swing on an abrupt
        // countersteer and look through the opening under a breaking crest.
        const look =
          (0.43 * lean + 0.22 * counter) * (1 - 0.64 * pocket) -
          0.22 * pocket * bankSide;
        sightline = reset ? look : lerp(sightline, look, response(23, dt));
        gaze.set(
          lerp(
            0.08 + 0.09 * tuck - 0.6 * root.rotation.x * travel - 0.17 * pocket,
            0.04,
            stand,
          ) +
            0.38 * dip,
          lerp(Math.PI / 2 - travel * (1.47 - sightline), 0.48 * lean, stand),
          -0.65 * root.rotation.z * travel * (1 - stand),
        );
        neck
          .copy(torso.quaternion)
          .invert()
          .multiply(deltaRotation.setFromEuler(gaze));
        head.quaternion.slerp(neck, Math.max(spread, stand) * (1 - fall));
        head.rotateX(0.29 * inversion - 0.08 * salute);
        head.rotateY(0.32 * snap + freeBoard * Math.tanh(faceSide * 3) * 0.13);
        // Fabric trails the change of heading, rises in the slipstream
        // and settles against the shoulders once the rider steps ashore.
        const windPitch = lerp(
          0.81 +
            0.52 * pace -
            0.29 * Math.tanh((airborne ? r.vertical : 0) * 0.5) +
            0.28 * impact +
            0.16 * pocket,
          0.29 + 0.34 * stride + 0.14 * bounce,
          stand,
        );
        const windBank =
          -0.43 * smoothLean * travel - 0.42 * twist - 0.2 * counter * travel;
        ribbonPitch = reset
          ? windPitch
          : lerp(ribbonPitch, windPitch, response(10, dt));
        ribbonBank = reset
          ? windBank
          : lerp(ribbonBank, windBank, response(8, dt));
        for (let j = 0; j < ties.length; j++) {
          const flutter =
            Math.sin(flutterPhase + j * 1.7) * 0.72 +
            Math.sin(21 * r.elapsed + j * 3.1) * 0.28;
          ties[j].rotation.set(
            lerp(ribbonPitch, 0.34, fall) +
              flutter *
                (0.065 + 0.22 * pace + 0.1 * Number(airborne)) *
                (1 - fall),
            0,
            (j ? 1 : -1) * 0.29 +
              ribbonBank * (1 - fall) +
              0.12 * Math.sin(8.5 * r.elapsed + j),
            "ZXY",
          );
        }
      }
      for (const l of legs) {
        hip.set(-l.side * 0.12, -0.046, 0).applyMatrix4(torso.matrix);
        // Let the pelvis follow the advancing thigh instead of the opposite shoulder.
        if (atlas && grounded) {
          hip.z += grounded * l.side * (0.031 + 0.015 * run) * swing;
          hip.y += grounded * l.side * 0.012 * support;
        }
        ankle
          .set(0, 0.095, 0)
          .applyQuaternion(l.foot.quaternion)
          .add(l.foot.position);
        forwardKnee.set(0.86, 0.19 + 0.15 * tuck, l.side * (0.5 - 0.13 * tuck));
        if (atlas) {
          // The trailing knee folds towards the stringer instead of
          // mirroring the leading knee out towards the tail.
          forwardKnee.z += travel * (0.25 + 0.25 * carve) * (1 - smoothGrab);
          forwardKnee.y += 0.28 * inversion;
          // Staggered landing: front knee absorbs load slightly before rear.
          forwardKnee.z +=
            travel *
            (l.side * travel < 0 ? 0.31 : -0.13) *
            impact *
            (1 - stand);
          forwardKnee.lerp(delta.set(-0.08 * l.side, 0.2, 1), stand);
        }
        solve(hip, ankle, forwardKnee, 0.405, 0.409, knee);
        segment(l.thigh, hip, knee);
        segment(l.calf, knee, ankle);
        l.knee.position.copy(knee);
      }
      for (const a of arms) {
        const index = a.side === 1 ? 1 : 0;
        const raise =
          0.007 * breath +
          grounded * a.side * 0.016 * swing * (1 + run) -
          0.026 * a.side * lean +
          0.016 * impact -
          0.017 * smoothGrab * a.side * stance;
        collar[index] +=
          (raise - collar[index]) * (reset ? 1 : 1 - Math.exp(-13 * dt));
        shoulder
          .set(
            a.side * (0.174 + 0.008 * carve),
            0.368 + collar[index],
            0.006 + 0.023 * a.side * swing + 0.014 * lean * a.side,
          )
          .applyMatrix4(torso.matrix);
        // Let the lead arm describe the turn and open both arms for the
        // drop onto the wave. The shoulders anticipate the rail change.
        const lead = -a.side * stance;
        wrist
          .copy(shoulder)
          .add(
            delta.set(
              0.12 +
                lean * (0.14 + lead * 0.08) +
                counter * 0.2 -
                (a.side === -1 ? 0.1 * smoothGrab : 0),
              -0.25 -
                tuck * 0.09 +
                a.side * lean * 0.13 +
                0.16 * launch +
                0.17 * brace +
                0.16 * impact +
                (a.side === -1 ? 0.14 * smoothGrab : 0),
              -a.side *
                (0.4 -
                  0.09 * tuck +
                  0.065 * Math.abs(lean) +
                  0.085 * brace +
                  0.04 * launch),
            ),
          );
        // The trailing hand reaches toward the barrel wall. A grab closes
        // over the selected board's actual toe rail, then releases in time
        // for landing. The wrist stops above the hull so fingers meet it.
        if (Math.abs(twist) > 0.002) {
          // Pull the elbows in as on a real half-turn. Lead with one
          // shoulder so opposite rotations don't read as the same trick.
          grabTarget
            .set(-a.side * 0.07, 0.27 + a.side * twist * 0.052, 0.215)
            .applyMatrix4(torso.matrix);
          wrist.lerp(grabTarget, Math.abs(twist) * 0.82);
        }
        if (!atlas && cover > 0 && a.side === stance) {
          grabTarget.set(wall * 0.62, 0.42, -stance * 0.24);
          wrist.lerp(grabTarget, T.MathUtils.clamp(cover, 0, 1) * 0.78);
        }
        if (smoothGrab > 0.003 && a.side === 1) {
          grabTarget.copy(grip).add(delta.set(-0.002, 0.105, 0.004));
          wrist.lerp(grabTarget, smoothGrab);
        }
        const inside = Math.max(0, a.side * lean);
        const skim = atlas
          ? inside * carve * (1 - stand) * (1 - fall) * (1 - armLoad)
          : 0;
        if (atlas) {
          // The free hand fans out above the leading shoulder, giving the
          // grab a distinct silhouette even directly behind the rider.
          if (a.side === -1 && smoothGrab > 0) {
            grabTarget.copy(shoulder).add(delta.set(-0.39, 0.27, 0.28));
            wrist.lerp(grabTarget, smoothGrab);
          }
          // The inside hand drops toward the foam. Let the outside arm
          // reach across the board and trail the drop for balance.
          const outside = Math.max(0, -a.side * lean) * carve;
          // Reach down the new line before the hips finish crossing rails.
          // Sweep back toward the hip as the board straightens.
          const leadReach = Math.max(0, lead) * counter * freeBoard;
          wrist.x += 0.16 * leadReach;
          wrist.z += 0.105 * travel * Math.abs(leadReach);
          wrist.x += a.side * (0.42 * outside - 0.16 * rebound);
          wrist.y += 0.1 * outside - 0.23 * rebound - lead * 0.13 * climb;
          wrist.z +=
            travel *
            (0.13 * counter * a.side + 0.16 * rebound + 0.14 * lead * climb);
          wrist.x +=
            (0.235 * a.side +
              0.072 * lean +
              0.033 * Math.sin(balancePhase + a.side)) *
            spread;
          wrist.y += (0.145 - 0.31 * lean * a.side - 0.105 * armLoad) * spread;
          wrist.y += 0.26 * floater - 0.185 * inside * carve;
          wrist.y -= edgeLoad * (0.17 * inside - 0.085 * outside);
          wrist.z -=
            travel * (inside * edgeLoad * 0.21 + 0.13 * transfer * a.side);
          wrist.z -= a.side * 0.14 * floater;
          wrist.z += 0.18 * a.side * inside * carve - 0.27 * armLoad * travel;
          // Trail the rear palm along the face. Keep the other hand
          // forward, inside the lip, rather than spreading both elbows.
          if (pocket > 0) {
            if (a.side === stance)
              grabTarget.set(bankSide * 0.62, 0.38, -stance * 0.25);
            else grabTarget.set(-bankSide * 0.16, 0.46, stance * 0.62);
            wrist.lerp(grabTarget, pocket * (1 - smoothGrab) * 0.94);
          }
          const carrying = a.side === -1;
          // Lift the near rail first and slip the palm under the hull
          // as the board turns upright under the arm.
          if (carrying && beach > 0.28) {
            const cradle = smoothstep(pickup, 0.28, 0.94);
            const curl = Math.sin(Math.PI * smoothstep(pickup, 0.065, 0.41));
            // Keep fingertips wrapped cleanly around the lower rail without
            // sinking into the board thickness.
            delta
              .set(
                lerp(0.3, carryRail + 0.083, cradle) + 0.09 * curl,
                0.095 - 0.197 * smoothstep(pickup, 0.11, 0.35) + 0.036 * cradle,
                0.045,
              )
              .applyQuaternion(board.quaternion)
              .add(board.position);
            wrist.lerp(delta, smoothstep(beach, 0.28, 0.54));
          }
          if (stand > 0 && (!carrying || carryBoard < 1)) {
            // Oppose the passing leg. Elbows flex during the forward drive.
            const pump = a.side * Math.sin(phase - 0.17) * Math.min(1, stride);
            wrist.lerp(
              delta.set(
                a.side *
                  (0.286 -
                    (0.055 + 0.04 * run) * Math.max(0, pump) +
                    0.024 * load),
                0.766 + 0.078 * pump * pump + run * (0.23 + 0.15 * pump),
                0.04 +
                  0.145 * run +
                  (0.305 + 0.033 * run) * pump -
                  0.075 * drive,
              ),
              stand * (carrying ? 1 - carryBoard : 1),
            );
          }
          wrist.y += hop * 0.16;
          if (fall > 0) {
            // Hands straddle the board's midpoint on the dipped rail.
            grabTarget
              .set(-0.245, 0.185, -a.side * 0.315)
              .applyQuaternion(board.quaternion)
              .add(board.position);
            wrist.lerp(grabTarget, Math.min(1, fall + 0.36 * pull));
          }
        }
        wrist.y +=
          a.side * 0.16 * wobble +
          0.12 * Math.abs(snap) -
          0.26 * Math.max(0, a.side * lay);
        if (a.side === 1) {
          wrist.y += salute * 0.43 + 0.13 * thrust;
          wrist.x -= salute * 0.11;
        }
        if (
          a.side === -1 &&
          r.touchError > 1 &&
          since > 0.93 &&
          since < 1.86 &&
          freeBoard > 0
        ) {
          const u = (since - 0.93) / 0.93;
          head.updateMatrix();
          grabTarget
            .set(0.18 * u - 0.09, 0.15, 0.16)
            .applyMatrix4(head.matrix)
            .applyMatrix4(torso.matrix);
          wrist.lerp(grabTarget, freeBoard * Math.sin(Math.PI * u) ** 2);
        }
        const armed = a.side === -1 ? weaponGrip : 0;
        if (armed)
          wrist.lerp(
            grabTarget
              .copy(shoulder)
              .add(
                delta.set(
                  0.41 - 0.16 * thrust,
                  -0.055 + 0.09 * recoil - 0.13 * thrust,
                  0.33 - 0.11 * recoil + 0.26 * thrust,
                ),
              ),
            armed,
          );
        delta.subVectors(wrist, shoulder).clampLength(0.15, 0.565);
        wrist.copy(shoulder).add(delta);
        elbowAim.set(-0.83, -0.42 - 0.19 * lead, -a.side * 0.35);
        if (!airborne && !armed && !fall) {
          const open =
            (1 - stand) * (1 - pocket) * (1 - smoothGrab) * (1 - carve);
          wrist.x += 0.118 * open;
          wrist.y -= 0.089 * open;
          wrist.z -= a.side * 0.046 * open;
          delta.subVectors(wrist, shoulder).clampLength(0.15, 0.565);
          wrist.copy(shoulder).add(delta);
        }
        if (kite > 0) {
          wrist.lerp(
            delta.set(
              a.side * 0.215 + 0.1 * pullBar,
              shoulder.y + 0.26 - 0.105 * pullBar * a.side,
              0.32,
            ),
            kite,
          );
          delta.subVectors(wrist, shoulder).clampLength(0.15, 0.565);
          wrist.copy(shoulder).add(delta);
          elbowAim.lerp(delta.set(a.side, -1, -0.2), kite);
        }
        if (atlas) {
          // Keep the carrying elbow clear of the rail. The free forearm
          // swings in a vertical plane, close to the ribs.
          const rail = a.side === -1 ? carryBoard : 0;
          elbowAim.lerp(
            delta.set(a.side * lerp(0.24, 1, rail), lerp(-0.48, 0.1, rail), -1),
            stand,
          );
        }
        solve(shoulder, wrist, elbowAim, 0.287, 0.287, elbow);
        segment(a.upper, shoulder, elbow);
        segment(a.fore, elbow, wrist);
        a.elbow.position.copy(elbow);
        a.hand.position.copy(wrist);
        // Start with the palms facing in, then pronate over the water.
        // Wrist roll follows the shoulder even when the forearm is vertical.
        wristRotation.set(
          0.13 * (1 - stand) + 0.08 * Math.sin(balancePhase + a.side),
          torso.rotation.y - a.side * (Math.PI / 2 - 0.5 * (1 - stand)),
          a.side * (0.13 + 0.13 * carve),
        );
        a.hand.quaternion
          .copy(a.fore.quaternion)
          .multiply(deltaRotation.setFromEuler(wristRotation));
        // Turn the inside palm toward the water. Project the fingers along
        // the rail, with the fingertips trailing slightly behind the wrist.
        if (skim > 0) {
          palmNormal.set(
            -Math.sin(root.rotation.z),
            -Math.cos(root.rotation.z),
            0,
          );
          palmUp
            .set(a.side * palmNormal.y, -a.side * palmNormal.x, 0.55 * travel)
            .normalize();
          palmAcross.crossVectors(palmUp, palmNormal);
          palmAxes.makeBasis(palmAcross, palmUp, palmNormal);
          a.hand.quaternion.slerp(
            deltaRotation.setFromRotationMatrix(palmAxes),
            skim * 0.76,
          );
        }
        if (pocket > 0 && a.side === stance) {
          palmNormal.set(bankSide, 0, 0);
          palmUp.set(0, 0.47, stance).normalize();
          palmAcross.crossVectors(palmUp, palmNormal);
          palmAxes.makeBasis(palmAcross, palmUp, palmNormal);
          a.hand.quaternion.slerp(
            deltaRotation.setFromRotationMatrix(palmAxes),
            pocket,
          );
        }
        const grasp = a.side === 1 ? smoothGrab : 0;
        const carry =
          atlas && a.side === -1
            ? smoothstep(pickup, 0.27, 0.91) * carryBoard
            : 0;
        if (grasp > 0) a.hand.quaternion.slerp(grabRotation, grasp);
        if (carry > 0) {
          deltaRotation.copy(board.quaternion).multiply(carryRotation);
          a.hand.quaternion.slerp(deltaRotation, carry);
        }
        const relaxed =
          0.21 +
          0.13 * stand +
          0.23 * armLoad +
          0.24 * coil -
          0.11 * skim +
          0.085 * settle +
          0.049 * Math.sin(balancePhase + a.side) * (1 - skim);
        if (armed)
          a.hand.quaternion.slerp(
            deltaRotation.setFromEuler(
              wristRotation.set(-Math.PI / 2, 0, -0.35),
            ),
            armed,
          );
        a.flex(
          lerp(
            relaxed,
            1,
            Math.max(kite, armed, carry, smoothstep(grasp, 0.46, 1)),
          ),
        );
      }
      if (atlas) {
        power.pulse(r, dt, reset, stand, fall, travel);
        textile.emissiveIntensity *= 0.17;
        if (rest && rest.sit + rest.paddle > 0.2) power.fins.visible = false;
        if (rest && rest.sit + rest.paddle > 0)
          relax(rest.sit, rest.paddle, r.elapsed, rest.strokeTime);
        for (let i = 0; i < 2; i++) {
          sleeves[i](arms[i].upper, arms[i].fore, wet);
          leggings[i](legs[i].thigh, legs[i].calf, wet);
        }
        locks.morphTargetInfluences![0] =
          0.43 +
          0.26 * Math.sin(balancePhase * 1.5) +
          0.2 * lean +
          0.1 * impact;
        locks.material.roughness = 0.69 - 0.21 * wet;
        textile.roughness = 0.76 - 0.25 * wet;
        textile.color.setRGB(1 - 0.13 * wet, 1 - 0.09 * wet, 1 - 0.055 * wet);
        head.rotation.y += 0.065 * Math.sin(balancePhase * 0.51) * stand;
        head.rotation.x += 0.014 * breath;
        animateFace(
          dt,
          r.elapsed,
          carve + impact + pocket + Number(airborne) + weaponGrip,
          wet,
        );
      }
    },
  };
}
