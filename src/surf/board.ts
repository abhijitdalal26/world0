import * as T from "three";
import type { BoardId } from "./loadout";

// Width stations run from the squash tail to the tip. Both rocker and foil
// are part of the shell so the silhouette holds up in profile and in the air.
const outline = [
  [-1.2, 0.17],
  [-1.16, 0.228],
  [-1.02, 0.259],
  [-0.76, 0.3],
  [-0.4, 0.338],
  [0, 0.351],
  [0.36, 0.328],
  [0.66, 0.284],
  [0.91, 0.211],
  [1.13, 0.123],
  [1.31, 0.044],
  [1.37, 0.006],
];
function foil(z: number) {
  const u = T.MathUtils.clamp((z + 1.2) / 2.57, 0, 1);
  return {
    rocker: 0.016 + 0.116 * Math.pow(1 - u, 3.6) + 0.205 * Math.pow(u, 4.3),
    thickness:
      0.023 + 0.042 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), 0.72),
  };
}
export function deckHeight(z: number) {
  const { rocker, thickness } = foil(z);
  return rocker + thickness;
}

// Fish tails split into two pins; guns draw both rails steadily into a pin.
// All shapes keep identical deck contact points and the same physics collider.
export function railPoint(
  id: BoardId,
  z: number,
  width: number,
  angle: number,
) {
  const u = T.MathUtils.clamp((z + 1.2) / 2.57, 0, 1);
  const rim = Math.cos(angle),
    tail = Math.pow(1 - u, 8);
  switch (id) {
    case "manta":
      return {
        x: width * (1.09 + 0.21 * tail) * rim,
        z: z + tail * 0.245 * (1 - Math.abs(rim)) ** 1.35,
      };
    case "aurora":
      return {
        x: width * (0.94 - 0.87 * tail) * rim,
        z: z + Math.sign(z) * Math.max(0, Math.abs(z) - 0.67) * 0.24,
      };
    case "daybreak": {
      // Broader rounded shoulders and more rail in front of the rider.
      const nose = T.MathUtils.smoothstep(u, 0.55, 0.9);
      const roundWidth = Math.sqrt(Math.max(0, width / 0.351)) * 0.351;
      return {
        x: rim * (width + (roundWidth - width) * nose) * 1.15,
        z: z + Math.max(0, z - 0.56) * 0.71 - Math.max(0, -z - 0.68) * 0.27,
      };
    }
    case "vector": {
      // Right-hand toe rail is straight and long; the heel pocket steps in
      // sooner. This changes the visible geometry, not the player's collider.
      const heel = (1 - rim) * 0.5,
        step = 1 - T.MathUtils.smoothstep(u, 0.13, 0.27);
      return {
        x: width * rim * (1.025 - heel * 0.25 * step),
        z: z + tail * (0.275 * heel - 0.065 * (1 - heel)),
      };
    }
    default:
      return { x: width * rim, z };
  }
}

// The grab uses a point on the actual loft (near the toe-side rail), rather
// than reaching for a fixed coordinate that can miss a wider board. Interpolate
// exactly between the same two hull stations and radial mesh vertices.
export function gripPoint(id: BoardId): T.Vector3 {
  const z = -0.24;
  const angle = (2 * Math.PI) / 28;
  const upper = outline.findIndex(([stationZ]) => stationZ >= z);
  const [z0, w0] = outline[upper - 1],
    [z1, w1] = outline[upper];
  const at = (station: number, width: number) => {
    const point = railPoint(id, station, width, angle);
    const { rocker, thickness } = foil(station);
    return new T.Vector3(
      point.x,
      rocker + thickness * Math.sin(angle) ** 0.66,
      point.z,
    );
  };
  return at(z0, w0).lerp(at(z1, w1), (z - z0) / (z1 - z0));
}

function laminate(id: BoardId) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 1536;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#f4eada";
  g.fillRect(0, 0, 512, 1536);
  function stripe(points: number[][], fill: string) {
    g.fillStyle = fill;
    g.beginPath();
    points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  }
  if (id === "compass") {
    stripe(
      [
        [0, 0],
        [512, 0],
        [512, 415],
        [0, 664],
      ],
      "#135969",
    );
    stripe(
      [
        [0, 0],
        [512, 0],
        [512, 267],
        [0, 518],
      ],
      "#102e41",
    );
    stripe(
      [
        [0, 567],
        [512, 318],
        [512, 338],
        [0, 588],
      ],
      "#6ed7c9",
    );
    stripe(
      [
        [0, 676],
        [512, 428],
        [512, 462],
        [0, 710],
      ],
      "#e66845",
    );
    stripe(
      [
        [0, 1200],
        [512, 952],
        [512, 1002],
        [0, 1250],
      ],
      "#df5c38",
    );
    stripe(
      [
        [0, 1262],
        [512, 1014],
        [512, 1022],
        [0, 1270],
      ],
      "#17394a",
    );
  } else if (id === "manta") {
    g.fillStyle = "#0c4e53";
    g.fillRect(0, 0, 512, 1536);
    // Batik-like nested tidal contours, printed into a single laminate.
    g.save();
    g.scale(1, 1.55);
    for (let i = 0; i < 19; i++) {
      g.beginPath();
      g.moveTo(-110 + i * 23, -80);
      g.bezierCurveTo(330 + i * 22, 210, -480 + i * 28, 370, 84 + i * 29, 700);
      g.quadraticCurveTo(365 + i * 27, 865, 185 + i * 32, 1080);
      g.strokeStyle = i % 3 === 0 ? "#b2efbc" : "#459e87";
      g.lineWidth = i % 3 === 0 ? 8 : 3;
      g.stroke();
    }
    g.restore();
    stripe(
      [
        [0, 860],
        [512, 636],
        [512, 691],
        [0, 915],
      ],
      "#f0c86b",
    );
  } else if (id === "daybreak") {
    // Honey-coloured wood veneer and a continuous set of resin stringers.
    g.fillStyle = "#d3a067";
    g.fillRect(0, 0, 512, 1536);
    for (let i = 0; i < 47; i++) {
      const x = i * 11;
      g.strokeStyle = i % 4 ? "#bd8958" : "#e3ba83";
      g.lineWidth = i % 4 ? 1.5 : 3;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + Math.sin(i) * 24, 390, x - 16, 890, x + 9, 1536);
      g.stroke();
    }
    for (const [x, w, color] of [
      [178, 14, "#623b2e"],
      [194, 7, "#efe3bb"],
      [205, 15, "#377e78"],
      [228, 4, "#684838"],
    ] as const) {
      g.fillStyle = color;
      g.fillRect(x, 0, w, 1536);
      g.fillRect(512 - x - w, 0, w, 1536);
    }
    g.fillStyle = "#c75c3c";
    g.beginPath();
    g.arc(256, 352, 89, Math.PI, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? "#efdbab" : "#387a74";
      g.fillRect(180 + i * 6, 358 + i * 14, 152 - i * 12, 7);
    }
  } else if (id === "vector") {
    g.fillStyle = "#202938";
    g.fillRect(0, 0, 512, 1536);
    stripe(
      [
        [0, 0],
        [402, 0],
        [288, 488],
        [0, 665],
      ],
      "#bdd943",
    );
    stripe(
      [
        [439, 0],
        [484, 0],
        [344, 591],
        [0, 828],
        [0, 787],
        [314, 557],
      ],
      "#f4f4db",
    );
    stripe(
      [
        [512, 629],
        [512, 766],
        [236, 943],
        [165, 1391],
        [96, 1518],
        [157, 880],
      ],
      "#f36345",
    );
    for (let i = 0; i < 15; i++) {
      const y = 1020 + i * 26;
      stripe(
        [
          [335, y],
          [478, y - 104],
          [478, y - 97],
          [335, y + 7],
        ],
        "#536479",
      );
    }
  } else {
    g.fillStyle = "#252844";
    g.fillRect(0, 0, 512, 1536);
    for (let i = 0; i < 5; i++) {
      const x = 50 + i * 67;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x - 175, 468, x + 330, 718, x - 48, 1536);
      g.bezierCurveTo(x + 195, 820, x - 100, 340, x + 37, 0);
      g.fillStyle = ["#f5b58c", "#da7ebc", "#8c82dc", "#83d7d3", "#f0e7b8"][i];
      g.fill();
    }
  }
  g.strokeStyle =
    id === "compass" ? "rgba(119,82,50,.48)" : "rgba(255,255,255,.29)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(256, 0);
  g.lineTo(256, 1536);
  g.stroke();
  // Small original compass mark, screen-printed into the laminate.
  g.strokeStyle = "#f3ebcf";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(256, 188);
  g.lineTo(276, 244);
  g.lineTo(256, 234);
  g.lineTo(236, 244);
  g.closePath();
  g.stroke();
  g.fillStyle = id === "compass" ? "#153a49" : "#f6f2d8";
  g.textAlign = "center";
  g.font = "bold 18px sans-serif";
  g.fillText("W O R L D   0", 256, 780);
  g.font = "14px sans-serif";
  g.fillText(id.toUpperCase() + "  /  W0", 256, 811);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
// Follow the Compass rail stations in its existing planar UV layout.
// Painting the race livery on the original canvas keeps a single hull draw.
export function atlasLivery(board: T.Group) {
  const hull = board.getObjectByName("hull") as T.Mesh<
    T.BufferGeometry,
    T.MeshPhysicalMaterial
  >;
  const texture = hull.material.map!;
  const g = (texture.image as HTMLCanvasElement).getContext("2d")!;
  // A hot tail and a contrasting kick line make switch landings legible.
  g.fillStyle = "#ff5735";
  g.fillRect(0, 1350, 512, 186);
  g.fillStyle = "#ffcd43";
  g.fillRect(0, 1368, 512, 26);
  g.fillStyle = "#112a43";
  g.fillRect(0, 1483, 512, 20);
  g.lineJoin = "round";
  for (const side of [-1, 1]) {
    g.beginPath();
    outline.forEach(([z, width], i) => {
      const x = 256 + (side * width * 512) / 0.76,
        y = ((1.37 - z) * 1536) / 2.57;
      if (!i) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    g.strokeStyle = "#102841";
    g.lineWidth = 42;
    g.stroke();
    g.strokeStyle = "#ffb72e";
    g.lineWidth = 23;
    g.stroke();
  }
  // Compass rose surrounding the printed needle at the nose.
  g.beginPath();
  g.arc(256, 221, 60, 0, Math.PI * 2);
  g.strokeStyle = "#ffe39b";
  g.lineWidth = 9;
  g.stroke();
  g.fillStyle = "#ffcd43";
  g.beginPath();
  g.moveTo(256, 146);
  g.lineTo(288, 240);
  g.lineTo(256, 223);
  g.lineTo(224, 240);
  g.fill();
  texture.needsUpdate = true;
}
export function shortboard(id: BoardId = "compass") {
  const board = new T.Group(),
    positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  board.name = "board:" + id;
  const railSegments = 28;
  for (let j = 0; j < outline.length; j++) {
    const [z, width] = outline[j],
      { rocker, thickness } = foil(z);
    for (let k = 0; k <= railSegments; k++) {
      const angle = (k / railSegments) * Math.PI * 2;
      const { x, z: shapedZ } = railPoint(id, z, width, angle);
      const y = Math.sin(angle);
      positions.push(
        x,
        rocker + thickness * Math.sign(y) * Math.pow(Math.abs(y), 0.66),
        shapedZ,
      );
      uv.push(
        0.5 + x / (id === "manta" || id === "daybreak" ? 0.84 : 0.76),
        T.MathUtils.clamp((z + 1.2) / 2.57, 0, 1),
      );
      if (j && k) {
        const cur = j * (railSegments + 1) + k,
          last = cur - railSegments - 1;
        indices.push(last - 1, last, cur - 1, last, cur, cur - 1);
      }
    }
  }
  // Close each station in narrow vertical strips, not a fan across the
  // entire rim: a fan would bridge the notch between the fish's tail pins.
  for (const j of [0, outline.length - 1]) {
    const start = j * (railSegments + 1);
    const cap = (a: number, b: number, c: number) =>
      indices.push(
        start + a,
        start + (j === 0 ? c : b),
        start + (j === 0 ? b : c),
      );
    for (let k = 0; k < railSegments / 2; k++) {
      const hi0 = k,
        hi1 = k + 1,
        lo0 = (railSegments - k) % railSegments,
        lo1 = railSegments - k - 1;
      if (hi1 !== lo1) cap(hi0, hi1, lo1);
      if (hi0 !== lo0) cap(hi0, lo1, lo0);
    }
  }
  const hull = new T.BufferGeometry();
  hull.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  hull.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  const shell = new T.Mesh(
    hull,
    new T.MeshPhysicalMaterial({
      map: laminate(id),
      roughness: 0.32,
      clearcoat: 0.8,
      clearcoatRoughness: 0.2,
    }),
  );
  shell.name = "hull";
  board.add(shell);
  // Three separate traction pieces follow the rocker. A diamond tread is
  // baked into their maps so it costs the same at riding distance.
  const tile = document.createElement("canvas");
  tile.width = tile.height = 64;
  const g = tile.getContext("2d")!;
  g.fillStyle = "#183b45";
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "#325561";
  g.lineWidth = 3;
  for (let i = -64; i <= 128; i += 16) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 64, 64);
    g.moveTo(i, 0);
    g.lineTo(i - 64, 64);
    g.stroke();
  }
  const tread = new T.CanvasTexture(tile);
  tread.wrapS = tread.wrapT = T.RepeatWrapping;
  tread.repeat.set(1, 3);
  tread.colorSpace = T.SRGBColorSpace;
  const rubber = new T.MeshStandardMaterial({ map: tread, roughness: 0.98 });
  for (const side of [-1, 0, 1]) {
    const geom = new T.PlaneGeometry(0.116, 0.64, 5, 16);
    geom.rotateX(-Math.PI / 2);
    const p = geom.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const z = p.getZ(j) - 0.7,
        width = 0.87 + (0.13 * (z + 1.02)) / 0.64;
      const padX = (p.getX(j) + side * 0.129) * width;
      const upperStation = outline.findIndex(([stationZ]) => stationZ >= z);
      const [z0, w0] = outline[upperStation - 1],
        [z1, w1] = outline[upperStation];
      const rail = T.MathUtils.lerp(w0, w1, (z - z0) / (z1 - z0));
      const angle = Math.acos(T.MathUtils.clamp(padX / rail, -1, 1));
      const placed = railPoint(id, z, rail, angle);
      const { rocker, thickness } = foil(z);
      p.setXYZ(
        j,
        placed.x,
        rocker +
          thickness * Math.sin(angle) ** 0.66 +
          0.013 +
          0.047 * Math.max(0, (-0.83 - z) / 0.19),
        placed.z,
      );
    }
    geom.computeVertexNormals();
    board.add(new T.Mesh(geom, rubber));
  }
  const finShape = new T.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.28, 0);
  finShape.bezierCurveTo(0.23, -0.1, 0.11, -0.22, -0.07, -0.29);
  finShape.quadraticCurveTo(0.03, -0.15, 0, 0);
  const railColor = {
    aurora: 0xe99d96,
    manta: 0xe5c673,
    compass: 0x124253,
    daybreak: 0x357b74,
    vector: 0xcede4a,
  }[id];
  const finMat = new T.MeshStandardMaterial({
    color: railColor,
    roughness: 0.4,
  });
  const fins =
    id === "daybreak"
      ? [0]
      : id === "manta"
        ? [-1, 1]
        : id === "vector"
          ? [-1, 1, -0.66, 0.66]
          : [-1, 0, 1];
  for (const side of fins) {
    const fin = new T.ExtrudeGeometry(finShape, {
      depth: 0.017,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.005,
      bevelSegments: 1,
    });
    fin.rotateY(-Math.PI / 2);
    const m = new T.Mesh(fin, finMat);
    const trailer = side !== 0 && Math.abs(side) < 1;
    const z =
      id === "vector"
        ? (trailer ? -1 : -0.62) + (side < 0 ? 0.06 : 0)
        : side
          ? -0.79
          : -1.04;
    m.name = "fin";
    if (id === "daybreak") m.scale.set(1.07, 1.64, 1.48);
    if (trailer) m.scale.set(1, 0.73, 0.76);
    if (id === "manta") m.scale.set(1.05, 1.14, 1.25);
    if (id === "aurora") m.scale.set(1, side ? 0.74 : 1.4, side ? 0.78 : 1.16);
    m.position.set(side * 0.172, foil(z).rocker - 0.015, z);
    m.rotation.z = side * 0.13;
    board.add(m);
  }
  return board;
}
