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
    default:
      return { x: width * rim, z };
  }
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
        0.5 + x / (id === "manta" ? 0.82 : 0.73),
        T.MathUtils.clamp((z + 1.2) / 2.57, 0, 1),
      );
      if (j && k) {
        const cur = j * (railSegments + 1) + k,
          last = cur - railSegments - 1;
        indices.push(last - 1, last, cur - 1, last, cur, cur - 1);
      }
    }
  }
  for (const j of [0, outline.length - 1]) {
    const start = j * (railSegments + 1);
    for (let k = 1; k < railSegments - 1; k++) {
      if (j === 0) indices.push(start, start + k + 1, start + k);
      else indices.push(start, start + k, start + k + 1);
    }
  }
  const hull = new T.BufferGeometry();
  hull.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  hull.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  board.add(
    new T.Mesh(
      hull,
      new T.MeshPhysicalMaterial({
        map: laminate(id),
        roughness: 0.32,
        clearcoat: 0.8,
        clearcoatRoughness: 0.2,
      }),
    ),
  );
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
      p.setXYZ(
        j,
        (p.getX(j) + side * 0.129) * width,
        deckHeight(z) + 0.013 + 0.047 * Math.max(0, (-0.83 - z) / 0.19),
        z,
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
  const railColor =
    id === "aurora" ? 0xe99d96 : id === "manta" ? 0xe5c673 : 0x124253;
  const finMat = new T.MeshStandardMaterial({
    color: railColor,
    roughness: 0.4,
  });
  for (const side of id === "manta" ? [-1, 1] : [-1, 0, 1]) {
    const fin = new T.ExtrudeGeometry(finShape, {
      depth: 0.017,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.005,
      bevelSegments: 1,
    });
    fin.rotateY(-Math.PI / 2);
    const m = new T.Mesh(fin, finMat);
    const z = side ? -0.79 : -1.04;
    if (id === "manta") m.scale.set(1.05, 1.14, 1.25);
    if (id === "aurora") m.scale.set(1, side ? 0.74 : 1.4, side ? 0.78 : 1.16);
    m.position.set(side * 0.172, foil(z).rocker - 0.015, z);
    m.rotation.z = side * 0.13;
    board.add(m);
  }
  return board;
}
