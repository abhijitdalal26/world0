import * as T from "three";

// Standalone procedural AAA-style athletic surfer built purely in Three.js
// (zero external GLB downloads — loads instantaneously on web).
// Kept separate from surfer.ts so you can inspect it before integrating.

type Ring = [number, number, number, number?];

function loft(
  rings: Ring[],
  material: T.Material,
  segments = 28,
  withUv = false,
) {
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const stride = segments + (withUv ? 1 : 0);
  const yMin = rings[0][0];
  const ySpan = Math.max(0.001, rings[rings.length - 1][0] - yMin);

  for (let row = 0; row < rings.length; row++) {
    const [y, rx, rz, shift = 0] = rings[row];
    for (let k = 0; k < stride; k++) {
      const a = (2 * Math.PI * k) / segments;
      vertices.push(rx * Math.sin(a), y, rz * Math.cos(a) + shift);
      if (withUv) uvs.push(k / segments, (y - yMin) / ySpan);
      if (row > 0 && k < segments) {
        const b = row * stride + k;
        const n = row * stride + ((k + 1) % stride);
        indices.push(b - stride, n - stride, b, n - stride, n, b);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  if (withUv) g.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  if (withUv) {
    const n = g.attributes.normal;
    const v = new T.Vector3();
    const w = new T.Vector3();
    for (let i = 0; i < n.count; i += stride) {
      v.fromBufferAttribute(n, i)
        .add(w.fromBufferAttribute(n, i + segments))
        .normalize();
      for (const j of [i, i + segments]) n.setXYZ(j, v.x, v.y, v.z);
    }
  }
  return new T.Mesh(g, material);
}

// High-resolution procedural boardshorts fabric texture (tropical sunset & teal stripes).
function boardshortsTexture() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;

  // Deep ocean navy base
  g.fillStyle = "#0e2b3d";
  g.fillRect(0, 0, size, size);

  // Bold retro surf stripes wrapped around the waist & thighs
  const bands = [
    { y: 0, h: 90, col: "#103a4f" },
    { y: 120, h: 56, col: "#149894" },
    { y: 184, h: 24, col: "#42e3c5" },
    { y: 218, h: 50, col: "#ff6938" },
    { y: 274, h: 20, col: "#ffd166" },
    { y: 310, h: 60, col: "#0f3246" },
    { y: 380, h: 42, col: "#149894" },
    { y: 430, h: 82, col: "#0b2232" },
  ];
  for (const b of bands) {
    g.fillStyle = b.col;
    g.fillRect(0, b.y, size, b.h);
  }

  // Subtle woven canvas grain
  g.fillStyle = "rgba(255,255,255,0.035)";
  for (let y = 0; y < size; y += 4) {
    g.fillRect(0, y, size, 1);
  }
  // Waistband seam line
  g.fillStyle = "#071620";
  g.fillRect(0, 446, size, 6);
  g.fillStyle = "#fff1d0";
  g.fillRect(0, 456, size, 4);

  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.wrapS = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

export type ProSurferPose = "hero" | "carve" | "air" | "run";

export function createProSurfer() {
  const root = new T.Group();
  root.name = "pro:surfer";

  // Rich PBR materials with true wet-vs-dry contrast
  const skinMat = new T.MeshPhysicalMaterial({
    color: 0xc27e56,
    roughness: 0.42,
    metalness: 0.0,
    clearcoat: 0.35, // wet ocean sheen on sun-kissed skin
    clearcoatRoughness: 0.28,
  });
  const shortsMat = new T.MeshStandardMaterial({
    map: boardshortsTexture(),
    roughness: 0.78, // matte quick-dry boardshort fabric
    metalness: 0.02,
  });
  const hairMat = new T.MeshStandardMaterial({
    color: 0x3b261d,
    roughness: 0.38,
    metalness: 0.06,
  });
  const highlightHairMat = new T.MeshStandardMaterial({
    color: 0x7b5133,
    roughness: 0.34,
    metalness: 0.08,
  });
  const frameMat = new T.MeshStandardMaterial({
    color: 0x101820,
    roughness: 0.28,
    metalness: 0.45,
  });
  const lensMat = new T.MeshPhysicalMaterial({
    color: 0x17d8e8,
    roughness: 0.05,
    metalness: 0.88,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  });
  const cordMat = new T.MeshStandardMaterial({
    color: 0xffd166,
    roughness: 0.82,
  });
  const bandMat = new T.MeshStandardMaterial({
    color: 0x18a399,
    roughness: 0.75,
  });
  const boardDeckMat = new T.MeshPhysicalMaterial({
    color: 0xfff4dd,
    roughness: 0.22,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });
  const boardAccentMat = new T.MeshPhysicalMaterial({
    color: 0xff5a36,
    roughness: 0.2,
    clearcoat: 0.85,
  });
  const boardFinMat = new T.MeshStandardMaterial({
    color: 0x0f3b4a,
    roughness: 0.32,
  });

  // Minimal clean shortboard so the preview reads in full surfing context
  const board = new T.Group();
  const hull = loft(
    [
      [-1.08, 0.16, 0.018],
      [-0.82, 0.27, 0.032],
      [-0.4, 0.33, 0.044],
      [0.0, 0.345, 0.048],
      [0.45, 0.31, 0.042],
      [0.85, 0.21, 0.028],
      [1.18, 0.06, 0.014],
      [1.26, 0.008, 0.008],
    ],
    boardDeckMat,
    24,
  );
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1, 1, 1.0);
  const stripe = new T.Mesh(
    new T.BoxGeometry(0.11, 0.025, 2.08),
    boardAccentMat,
  );
  stripe.position.set(0, 0.042, 0.04);
  board.add(hull, stripe);
  for (const s of [-1, 0, 1]) {
    const fin = new T.Mesh(new T.BoxGeometry(0.018, 0.14, 0.18), boardFinMat);
    fin.position.set(s * 0.17, -0.075, s === 0 ? -0.92 : -0.72);
    fin.rotation.x = -0.25;
    board.add(fin);
  }
  board.position.y = 0.05;
  root.add(board);

  // Pelvis / Hips in boardshorts
  const hips = new T.Group();
  hips.position.y = 0.94;
  root.add(hips);

  const pelvis = loft(
    [
      [-0.14, 0.16, 0.115],
      [-0.08, 0.185, 0.128],
      [0.0, 0.178, 0.126],
      [0.08, 0.168, 0.118],
      [0.125, 0.162, 0.112],
    ],
    shortsMat,
    28,
    true,
  );
  pelvis.castShadow = true;
  hips.add(pelvis);

  // White drawstring tie hanging cleanly on front waist
  for (const side of [-1, 1]) {
    const curve = new T.CatmullRomCurve3([
      new T.Vector3(side * 0.018, 0.105, 0.118),
      new T.Vector3(side * 0.036, 0.05, 0.132),
      new T.Vector3(side * 0.048, -0.015, 0.138),
    ]);
    hips.add(
      new T.Mesh(new T.TubeGeometry(curve, 10, 0.008, 6, false), cordMat),
    );
  }

  // Sculpted athletic shirtless torso (V-taper, defined chest/pecs, abs, neck)
  const torso = new T.Group();
  torso.position.y = 0.11;
  hips.add(torso);

  const chest = loft(
    [
      [0.0, 0.156, 0.108],
      [0.08, 0.152, 0.106, 0.006],
      [0.18, 0.168, 0.116, 0.009],
      [0.29, 0.206, 0.138, 0.014], // broad lats & ribcage
      [0.39, 0.228, 0.136, 0.01], // muscular pecs & deltoid shelf
      [0.445, 0.18, 0.108, 0.002],
      [0.49, 0.084, 0.072],
    ],
    skinMat,
    32,
  );
  chest.castShadow = true;
  torso.add(chest);

  // Sculpted pectorals for crisp silhouette light catching
  const pecGeo = new T.SphereGeometry(1, 16, 12);
  for (const side of [-1, 1]) {
    const pec = new T.Mesh(pecGeo, skinMat);
    pec.scale.set(0.085, 0.058, 0.042);
    pec.position.set(side * 0.078, 0.355, 0.122);
    pec.rotation.z = side * -0.14;
    torso.add(pec);
  }

  // Subtle teal surf-wax necklace cord
  const necklace = new T.Mesh(
    new T.TorusGeometry(0.095, 0.007, 8, 24),
    bandMat,
  );
  necklace.rotation.x = Math.PI / 2 + 0.34;
  necklace.position.set(0, 0.445, 0.015);
  torso.add(necklace);

  // Head with sculpted jawline, ears, nose, reflective sunglasses & windswept hair
  const head = new T.Group();
  head.position.y = 0.48;
  torso.add(head);

  const neck = loft(
    [
      [-0.02, 0.068, 0.064],
      [0.06, 0.066, 0.062],
      [0.11, 0.072, 0.068],
    ],
    skinMat,
    20,
  );
  head.add(neck);

  const skull = loft(
    [
      [0.075, 0.044, 0.052, 0.022], // strong chin
      [0.105, 0.072, 0.078, 0.016], // jaw
      [0.15, 0.092, 0.09, 0.008], // cheekbones
      [0.2, 0.102, 0.096, 0.002],
      [0.255, 0.098, 0.095, -0.004],
      [0.298, 0.072, 0.075, -0.008],
      [0.32, 0.016, 0.018, -0.01],
    ],
    skinMat,
    26,
  );
  skull.castShadow = true;
  head.add(skull);

  // Sculpted nose & ears
  const nose = new T.Mesh(new T.SphereGeometry(1, 10, 8), skinMat);
  nose.scale.set(0.016, 0.026, 0.026);
  nose.position.set(0, 0.172, 0.096);
  head.add(nose);
  for (const side of [-1, 1]) {
    const ear = new T.Mesh(new T.SphereGeometry(1, 10, 8), skinMat);
    ear.scale.set(0.015, 0.028, 0.02);
    ear.position.set(side * 0.098, 0.175, -0.006);
    head.add(ear);
  }

  // Sleek curved sport sunglasses with reflective cyan-gold mirror lenses
  const shades = new T.Group();
  shades.position.set(0, 0.196, 0.088);
  const bridge = new T.Mesh(new T.BoxGeometry(0.036, 0.012, 0.014), frameMat);
  shades.add(bridge);
  for (const side of [-1, 1]) {
    const rim = new T.Mesh(new T.BoxGeometry(0.068, 0.036, 0.016), frameMat);
    rim.position.set(side * 0.044, -0.002, -0.008);
    rim.rotation.y = side * -0.22;
    const lens = new T.Mesh(new T.BoxGeometry(0.058, 0.026, 0.012), lensMat);
    lens.position.set(side * 0.044, -0.002, -0.002);
    lens.rotation.y = side * -0.22;
    const arm = new T.Mesh(new T.BoxGeometry(0.01, 0.01, 0.12), frameMat);
    arm.position.set(side * 0.084, 0.004, -0.065);
    shades.add(rim, lens, arm);
  }
  head.add(shades);

  // Windswept layered sunlit surfer hair (no clunky helmet/hood)
  const hairCap = new T.Mesh(new T.SphereGeometry(1, 22, 16), hairMat);
  hairCap.scale.set(0.114, 0.096, 0.112);
  hairCap.position.set(0, 0.258, -0.012);
  head.add(hairCap);
  for (let i = -3; i <= 3; i++) {
    const lock = new T.CatmullRomCurve3([
      new T.Vector3(i * 0.028, 0.268 - Math.abs(i) * 0.008, 0.082),
      new T.Vector3(i * 0.032 + 0.015, 0.342 - Math.abs(i) * 0.012, 0.012),
      new T.Vector3(i * 0.028 + 0.024, 0.312 - Math.abs(i) * 0.01, -0.095),
      new T.Vector3(i * 0.022 + 0.02, 0.215, -0.128),
    ]);
    const strand = new T.Mesh(
      new T.TubeGeometry(lock, 12, 0.022 - Math.abs(i) * 0.0018, 7, false),
      i % 2 === 0 ? highlightHairMat : hairMat,
    );
    head.add(strand);
  }

  // Helper to build articulated shoulder/arm/forearm/hand groups
  function makeArm(side: number) {
    const shoulder = new T.Group();
    shoulder.position.set(side * 0.232, 0.39, 0.006);
    torso.add(shoulder);

    const delt = new T.Mesh(new T.SphereGeometry(0.068, 16, 12), skinMat);
    shoulder.add(delt);

    const upper = loft(
      [
        [-0.27, 0.044, 0.046],
        [-0.14, 0.056, 0.058],
        [-0.03, 0.062, 0.06],
        [0.0, 0.054, 0.054],
      ],
      skinMat,
      20,
    );
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new T.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);

    const joint = new T.Mesh(new T.SphereGeometry(0.044, 12, 10), skinMat);
    elbow.add(joint);

    const fore = loft(
      [
        [-0.26, 0.033, 0.031],
        [-0.12, 0.042, 0.04],
        [0.0, 0.045, 0.044],
      ],
      skinMat,
      18,
    );
    fore.castShadow = true;
    elbow.add(fore);

    // Braided wrist band on right arm
    if (side === 1) {
      const band = new T.Mesh(
        new T.TorusGeometry(0.036, 0.009, 8, 18),
        bandMat,
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = -0.22;
      elbow.add(band);
    }

    const hand = new T.Mesh(new T.SphereGeometry(0.046, 12, 10), skinMat);
    hand.scale.set(0.75, 1.25, 0.55);
    hand.position.y = -0.29;
    elbow.add(hand);

    return { shoulder, elbow };
  }

  // Helper to build articulated hip/thigh/shin/foot groups
  function makeLeg(side: number) {
    const hip = new T.Group();
    hip.position.set(side * 0.105, -0.09, 0);
    hips.add(hip);

    // Upper thigh covered by knee-length tropical boardshorts
    const shortLeg = loft(
      [
        [-0.36, 0.088, 0.092],
        [-0.2, 0.098, 0.102],
        [-0.04, 0.108, 0.112],
        [0.04, 0.092, 0.096],
      ],
      shortsMat,
      24,
      true,
    );
    shortLeg.castShadow = true;
    hip.add(shortLeg);

    // Exposed knee & bare athletic calf
    const knee = new T.Group();
    knee.position.y = -0.4;
    hip.add(knee);

    const kneeCap = new T.Mesh(new T.SphereGeometry(0.062, 14, 12), skinMat);
    knee.add(kneeCap);

    const calf = loft(
      [
        [-0.4, 0.042, 0.044],
        [-0.26, 0.056, 0.06],
        [-0.12, 0.068, 0.072],
        [0.0, 0.058, 0.06],
      ],
      skinMat,
      20,
    );
    calf.castShadow = true;
    knee.add(calf);

    // Ankle leash cuff on rear leg
    if (side === -1) {
      const cuff = new T.Mesh(
        new T.TorusGeometry(0.05, 0.014, 8, 18),
        frameMat,
      );
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.35;
      knee.add(cuff);
    }

    // Bare athletic foot
    const foot = new T.Mesh(new T.SphereGeometry(1, 14, 10), skinMat);
    foot.scale.set(0.056, 0.036, 0.128);
    foot.position.set(0, -0.425, 0.055);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee };
  }

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  function setPose(pose: ProSurferPose, t = 0) {
    const breath = Math.sin(t * 2.1) * 0.018;
    board.visible = pose !== "run";
    if (pose === "hero") {
      hips.position.set(0, 0.94 + breath * 0.4, 0);
      hips.rotation.set(0, 0.15, 0);
      torso.rotation.set(0.04 + breath, -0.1, 0);
      head.rotation.set(-0.04, 0.08, 0);
      leftArm.shoulder.rotation.set(0.12, 0, -0.26);
      leftArm.elbow.rotation.set(-0.35, 0, 0);
      rightArm.shoulder.rotation.set(-0.18, 0, 0.34);
      rightArm.elbow.rotation.set(-0.48, 0, 0);
      leftLeg.hip.rotation.set(-0.06, 0.12, -0.08);
      leftLeg.knee.rotation.set(0.12, 0, 0);
      rightLeg.hip.rotation.set(0.08, -0.14, 0.08);
      rightLeg.knee.rotation.set(0.08, 0, 0);
      board.rotation.set(0, 0, 0);
    } else if (pose === "carve") {
      hips.position.set(0, 0.78 + breath, 0);
      hips.rotation.set(0.12, 1.12, -0.22);
      torso.rotation.set(0.28, -0.45, -0.18);
      head.rotation.set(-0.14, -0.62, 0.12);
      leftArm.shoulder.rotation.set(-0.35, 0, -1.15);
      leftArm.elbow.rotation.set(-0.42, 0, 0);
      rightArm.shoulder.rotation.set(0.42, 0, 1.05);
      rightArm.elbow.rotation.set(-0.28, 0, 0);
      leftLeg.hip.rotation.set(-0.62, 0, -0.18);
      leftLeg.knee.rotation.set(0.95, 0, 0);
      rightLeg.hip.rotation.set(-0.44, 0, 0.22);
      rightLeg.knee.rotation.set(0.76, 0, 0);
      board.rotation.set(-0.08, 0, -0.22);
    } else if (pose === "air") {
      hips.position.set(0, 1.15 + Math.sin(t * 2.8) * 0.05, 0);
      hips.rotation.set(-0.22, 1.35, 0.36);
      torso.rotation.set(0.44, -0.35, 0.15);
      head.rotation.set(-0.22, -0.45, -0.1);
      leftArm.shoulder.rotation.set(-0.85, 0.3, -1.35);
      leftArm.elbow.rotation.set(-0.22, 0, 0);
      rightArm.shoulder.rotation.set(0.95, 0, 0.45);
      rightArm.elbow.rotation.set(-0.7, 0, 0);
      leftLeg.hip.rotation.set(-1.15, 0, -0.25);
      leftLeg.knee.rotation.set(1.55, 0, 0);
      rightLeg.hip.rotation.set(-0.98, 0, 0.2);
      rightLeg.knee.rotation.set(1.38, 0, 0);
      board.rotation.set(-0.22, 0.2, 0.38);
    } else {
      const s = Math.sin(t * 8.5);
      const c = Math.cos(t * 8.5);
      hips.position.set(0, 0.92 + Math.abs(c) * 0.06, 0);
      hips.rotation.set(0.08, -s * 0.16, 0);
      torso.rotation.set(0.24, s * 0.24, 0);
      head.rotation.set(-0.16, -s * 0.08, 0);
      leftArm.shoulder.rotation.set(-s * 0.72, 0, -0.22);
      leftArm.elbow.rotation.set(-0.85, 0, 0);
      rightArm.shoulder.rotation.set(s * 0.72, 0, 0.22);
      rightArm.elbow.rotation.set(-0.85, 0, 0);
      leftLeg.hip.rotation.set(s * 0.65, 0, 0);
      leftLeg.knee.rotation.set(Math.max(0, -c) * 0.85, 0, 0);
      rightLeg.hip.rotation.set(-s * 0.65, 0, 0);
      rightLeg.knee.rotation.set(Math.max(0, c) * 0.85, 0, 0);
    }
  }

  setPose("hero", 0);
  return { root, setPose };
}
