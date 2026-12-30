import * as T from "three";
import type { BoardId } from "./loadout";

// Width stations run from the squash tail to the tip. Both rocker and foil
// are part of the shell so the silhouette holds up in profile and in the air.
const outline = [
  [-1.2, 0.17],
  [-1.19, 0.201],
  [-1.16, 0.228],
  [-1.11, 0.243],
  [-1.02, 0.259],
  [-0.9, 0.28],
  [-0.76, 0.3],
  [-0.58, 0.321],
  [-0.4, 0.338],
  [-0.2, 0.348],
  [0, 0.351],
  [0.18, 0.345],
  [0.36, 0.328],
  [0.51, 0.31],
  [0.66, 0.284],
  [0.78, 0.253],
  [0.91, 0.211],
  [1.02, 0.169],
  [1.13, 0.123],
  [1.23, 0.08],
  [1.31, 0.044],
  [1.35, 0.021],
  [1.37, 0.001],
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
    case "abyss":
      return {
        x: width * rim * (1 + 0.28 * tail),
        z: z + 0.19 * tail * (1 - Math.abs(rim)) + 0.14 * Math.max(0, z - 0.6),
      };
    case "manta": {
      const shoulder = T.MathUtils.smoothstep(u, 0.61, 0.94);
      return {
        x: width * (1.09 + 0.21 * tail + 0.37 * shoulder) * rim,
        z:
          z +
          tail * 0.245 * (1 - Math.abs(rim)) ** 1.35 -
          Math.max(0, z - 0.45) * 0.22,
      };
    }
    case "aurora":
      return {
        x: width * (0.94 - 0.87 * tail) * rim,
        z: z + Math.sign(z) * Math.max(0, Math.abs(z) - 0.67) * 0.36,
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
        step = 1 - T.MathUtils.smoothstep(u, 0.13, 0.27),
        bevel = T.MathUtils.smoothstep(u, 0.8, 1);
      return {
        x:
          width * rim * (1.025 - heel * 0.25 * step) +
          bevel * (0.1 * rim - 0.05),
        z:
          z +
          tail * (0.275 * heel - 0.065 * (1 - heel)) -
          bevel * (0.14 + rim * 0.072),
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

type Brush = CanvasRenderingContext2D;
const finishes = {
  abyss: { rail: "#ffd078", ink: "#17122c", fin: "#ff462e" },
  compass: { rail: "#ffb934", ink: "#102b46", fin: "#ff693f" },
  manta: { rail: "#43e8bf", ink: "#043942", fin: "#ffd472" },
  aurora: { rail: "#c995ff", ink: "#211a47", fin: "#78fff0" },
  daybreak: { rail: "#fff0bc", ink: "#502e22", fin: "#c44526" },
  vector: { rail: "#d5f642", ink: "#131822", fin: "#ff4932" },
};

function paintFace(g: Brush, id: BoardId, bottom: boolean) {
  const { ink, rail, fin } = finishes[id];
  const ivory = "#fffae1";
  const rect = (color: string, x = 0, y = 0, w = 512, h = 1536) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  const poly = (color: string, ...points: number[]) => {
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2)
      g.lineTo(points[i], points[i + 1]);
    g.closePath();
    g.fillStyle = color;
    g.fill();
  };
  const disk = (color: string, x: number, y: number, r: number) => {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  rect(ink);
  switch (id) {
    case "abyss": {
      // Mirrored gold inlay around a scarlet mantle and curling arms.
      g.save();
      g.translate(256, bottom ? 620 : 405);
      if (bottom) g.scale(1.25, 1.25);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        poly(rail, 0, -310, 98, -140, 76, -136, 0, -257);
        poly(fin, 0, -218, 104, -77, 114, 48, 49, 106, 0, 110);
        poly("#8b1532", 0, -215, 46, -45, 0, 81);
        poly(ink, 12, 4, 102, -19, 79, 38, 27, 28);
        disk(rail, 55, 11, 13);
        disk(ink, 55, 11, 6);
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.moveTo(14 + i * 23, 65);
          g.bezierCurveTo(
            12 + i * 75,
            236,
            -5 + i * 42,
            262 + i * 190,
            32 + i * 58,
            467 + i * 160,
          );
          g.strokeStyle = i % 2 ? rail : fin;
          g.lineWidth = 15 - i * 2;
          g.stroke();
        }
        g.restore();
      }
      g.restore();
      poly(fin, 0, 1180, 256, 1375, 512, 1180, 512, 1536, 0, 1536);
      poly(rail, 0, 1210, 256, 1405, 512, 1210, 512, 1230, 256, 1425, 0, 1230);
      break;
    }
    case "compass": {
      // Enamel compass, with alternating port and starboard facets.
      const slash = (c: string, y: number, h: number) =>
        poly(c, 0, y, 512, y - 226, 512, y + h - 226, 0, y + h);
      if (!bottom) {
        slash(ivory, 740, 1050);
        slash("#128594", 637, 78);
        slash(fin, 770, 32);
        slash(ink, 1125, 12);
        slash(fin, 1160, 740);
        rect("#71312055", 254, 701, 4);
      } else {
        slash(fin, 240, 266);
        slash(rail, 538, 24);
        slash(ivory, 1132, 600);
        slash("#128594", 1172, 54);
      }
      g.save();
      g.translate(256, bottom ? 742 : 380);
      g.scale(bottom ? 1.72 : 1, bottom ? 1.72 : 1);
      disk(rail, 0, 0, 111);
      disk(ink, 0, 0, 106);
      for (let i = 0; i < 48; i++) {
        rect(i % 6 ? ivory : rail, -1.5, -101, 3, i % 6 ? 7 : 16);
        g.rotate(Math.PI / 24);
      }
      for (let i = 0; i < 8; i++) {
        const r = i % 2 === 0 ? 124 : 62;
        poly(i === 0 ? fin : ivory, 0, -r, 0, 0, -20, -20);
        poly(i === 0 ? rail : "#34babf", 0, -r, 0, 0, 20, -20);
        g.rotate(Math.PI / 4);
      }
      disk(ink, 0, 0, 12);
      disk(rail, 0, 0, 7);
      g.restore();
      break;
    }
    case "manta": {
      // Rippling batik lines with a ray swimming through the sun.
      if (bottom) rect(rail);
      for (let i = -5; i < 30; i++) {
        const x = i * 24;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(x - 250, 390, x + 200, 435, x + 35, 765);
        g.bezierCurveTo(x - 90, 1030, x + 240, 1100, x - 55, 1536);
        g.strokeStyle = bottom ? "#118881" : i % 4 ? "#11777b" : rail;
        g.lineWidth = i % 4 ? 4 : 8;
        g.stroke();
      }
      g.save();
      g.translate(256, bottom ? 640 : 455);
      g.scale(bottom ? 1.19 : 1, bottom ? 1.19 : 1);
      disk(ink, 0, 0, 141);
      disk(fin, 0, 0, 132);
      for (let i = 0; i < 7; i++)
        rect("#ed8c4c", -127 + i * 10, 31 + i * 14, 254 - i * 20, 7);
      for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.beginPath();
        g.moveTo(-1, -50);
        g.quadraticCurveTo(20, -45, 21, -92);
        g.bezierCurveTo(36, -45, 69, -49, 176, -95);
        g.bezierCurveTo(157, -7, 55, 5, 25, 49);
        g.quadraticCurveTo(6, 66, -1, 112);
        g.fillStyle = ink;
        g.fill();
        g.strokeStyle = ivory;
        g.lineWidth = 4;
        g.stroke();
        poly(rail, 32, -20, 153, -79, 78, -20);
        for (let k = 0; k < 7; k++) disk(rail, 29 + k * 11, 14 - k * 8, 3);
        g.restore();
      }
      poly(ink, 248, 55, 264, 55, 253, 284);
      g.restore();
      break;
    }
    case "aurora": {
      // Ribbons of light over a serrated ridge and its reflection.
      for (let i = 0; i < 180; i++) {
        disk(
          ivory,
          (i * 179) % 512,
          (i * i * 13 + i * 7) % 1471,
          i % 11 ? 1.5 : 3,
        );
      }
      for (let i = 0; i < 36; i++) {
        const y = i * 10;
        g.beginPath();
        g.moveTo(-40, 205 + y);
        g.bezierCurveTo(125, 680 + y, 334, -90 + y * 1.7, 550, 380 + y);
        g.strokeStyle = [
          "#673eca",
          "#9956ed",
          "#d989ff",
          "#ffa9cb",
          "#867aeb",
          "#66ece5",
        ][Math.floor(i / 6)];
        g.lineWidth = bottom ? 8 : 12;
        g.stroke();
      }
      const moonY = bottom ? 810 : 467;
      disk(ivory, 256, moonY, bottom ? 139 : 82);
      if (bottom) disk(ink, 294, moonY - 27, 124);
      const horizon = moonY + 157;
      g.save();
      g.translate(0, horizon);
      poly(
        "#8076dc",
        0,
        0,
        110,
        -130,
        169,
        -66,
        276,
        -135,
        368,
        -50,
        460,
        -190,
        512,
        0,
      );
      poly(
        ink,
        0,
        0,
        62,
        -166,
        175,
        -38,
        277,
        -95,
        326,
        -37,
        441,
        -115,
        512,
        0,
      );
      poly(fin, 61, -166, 94, -72, 77, -90, 87, -36, 126, -25, 175, -38);
      poly(rail, 277, -95, 305, -21, 326, -37);
      rect(fin, 0, 0, 512, 9);
      for (let i = 0; i < 22; i++) {
        const w = 250 - i * 9;
        rect(
          i % 3 ? rail : fin,
          256 - w / 2 + Math.sin(i * 17) * 27,
          26 + i * 18,
          w,
          9,
        );
      }
      g.restore();
      break;
    }
    case "daybreak": {
      rect("#e6a556");
      for (let i = 0; i < 95; i++) {
        const x = i * 5.5;
        g.beginPath();
        g.moveTo(x, 0);
        g.bezierCurveTo(
          x + 26 * Math.sin(i * 0.3),
          390,
          x - 24,
          850,
          x + 6,
          1536,
        );
        g.strokeStyle = i % 3 ? "#af5b2c66" : "#f9d385";
        g.lineWidth = i % 4 ? 1.2 : 3.4;
        g.stroke();
      }
      for (const x of [129, 383]) {
        rect(ink, x - 20, 0, 40);
        rect(rail, x - 16, 0, 32);
        rect(fin, x - 9, 0, 18);
      }
      rect(ink, 252, 0, 8);
      g.save();
      g.translate(256, bottom ? 760 : 428);
      g.scale(bottom ? 1.36 : 1, bottom ? 1.04 : 0.78);
      disk(ink, 0, 0, 158);
      disk(rail, 0, 0, 150);
      g.beginPath();
      g.arc(0, 0, 139, 0, Math.PI * 2);
      g.clip();
      [
        "#fcbe30",
        "#ff932e",
        "#ee5e22",
        "#cb3821",
        "#7c3033",
        "#23616a",
        "#278e89",
        "#4cb9a4",
      ].forEach((c, i) => rect(c, -140, i * 35 - 140, 280, 32));
      disk(rail, 38, -24, 55);
      rect("#8d2b1c", -138, 0, 276, 8);
      poly(ink, -146, 29, -60, 50, 10, 88, 152, 91, 141, 146, -146, 146);
      // Windswept palm in silhouette.
      poly(ink, -93, 55, -54, -55, -64, 55);
      g.translate(-54, -55);
      for (let i = 0; i < 7; i++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(54, -39, 89, 10);
        g.quadraticCurveTo(49, -7, 0, 0);
        g.fillStyle = ink;
        g.fill();
        g.rotate(-0.65);
      }
      g.restore();
      break;
    }
    case "vector": {
      // Offset lightning bolt over a twill carbon field.
      for (let i = 0; i < 86; i++) {
        for (let j = 0; j < 15; j++)
          rect("#273142", j * 36 + (i % 2) * 18, i * 18, 17, 16);
      }
      poly(rail, 0, 0, 455, 0, 317, 429, 0, 659);
      poly(ivory, 0, 687, 374, 405, 512, 0, 512, 162, 399, 452, 0, 750);
      poly(fin, 512, 680, 512, 1065, 119, 1536, 0, 1536, 0, 1430);
      poly(rail, 512, 1210, 512, 1536, 136, 1536);
      for (let i = 0; i < 11; i++) {
        const y = 793 + i * 29;
        poly(rail, 48, y, 195, y - 114, 195, y - 103, 48, y + 11);
      }
      g.save();
      g.translate(256, bottom ? 694 : 320);
      const scale = bottom ? 1.85 : 1;
      g.scale(scale, scale);
      poly(
        bottom ? rail : ink,
        19,
        -155,
        93,
        -155,
        18,
        -18,
        92,
        -18,
        -92,
        177,
        -23,
        32,
        -87,
        32,
      );
      g.restore();
      break;
    }
  }
}

function laminate(id: BoardId) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 1536;
  const g = canvas.getContext("2d")!;
  const { ink, rail } = finishes[id];
  for (const bottom of [false, true]) {
    g.save();
    g.translate(bottom ? 512 : 0, 0);
    g.beginPath();
    g.rect(0, 0, 512, 1536);
    g.clip();
    paintFace(g, id, bottom);
    // Trace both actual rails in the planar UVs, including the asym heel.
    g.lineJoin = "round";
    for (const angle of [0, Math.PI]) {
      g.beginPath();
      outline.forEach(([z, w], i) => {
        const { x } = railPoint(id, z, w, angle);
        const px = 256 + (bottom ? 1 : -1) * x * 600;
        const py = ((1.37 - z) * 1536) / 2.57;
        if (i) g.lineTo(px, py);
        else g.moveTo(px, py);
      });
      g.strokeStyle = ink;
      g.lineWidth = 45;
      g.stroke();
      g.strokeStyle = rail;
      g.lineWidth = 29;
      g.stroke();
      // Resin catchlight and a thin reveal along the rolled rail.
      g.strokeStyle = bottom ? "#ffffff52" : "#fffde8ac";
      g.lineWidth = 7;
      g.stroke();
    }
    g.fillStyle = rail;
    g.fillRect(0, 1518, 512, 18);
    g.fillRect(0, 0, 512, 15);
    g.restore();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// World Zero's small shaper stamp stays clear of the individual nose artwork.
export function atlasLivery(board: T.Group) {
  const shell = board.getObjectByName("hull") as T.Mesh<
    T.BufferGeometry,
    T.MeshPhysicalMaterial
  >;
  const texture = shell.material.map!;
  if (texture.userData.stamped) return;
  const id = board.name.slice("board:".length) as BoardId;
  const { ink, rail } = finishes[id];
  const g = (texture.image as HTMLCanvasElement).getContext("2d")!;
  g.fillStyle = ink;
  g.fillRect(172, 890, 168, 56);
  g.fillStyle = rail;
  g.font = "bold 22px sans-serif";
  g.textAlign = "center";
  g.fillText(id.toUpperCase(), 256, 914);
  g.font = "bold 13px sans-serif";
  g.fillText("W O R L D   0", 256, 935);
  texture.userData.stamped = true;
  texture.needsUpdate = true;
}
export function shortboard(id: BoardId = "compass") {
  const board = new T.Group(),
    positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  board.name = "board:" + id;
  const railSegments = 14;
  const row = railSegments + 1;
  const stride = 2 * row;
  for (let j = 0; j < outline.length; j++) {
    const [z, width] = outline[j];
    const { rocker, thickness } = foil(z);
    // Duplicate both rails so no triangle samples across the deck / belly seam.
    for (const bottom of [false, true]) {
      for (let k = 0; k <= railSegments; k++) {
        const angle = (k * Math.PI) / railSegments;
        const { x, z: shapedZ } = railPoint(id, z, width, angle);
        const y = thickness * Math.sin(angle) ** 0.66;
        positions.push(x, rocker + (bottom ? -y : y), shapedZ);
        uv.push(
          ((bottom ? 768 : 256) + (bottom ? 1 : -1) * x * 600) / 1024,
          (z + 1.2) / 2.57,
        );
        if (j && k) {
          const cur = positions.length / 3 - 1,
            last = cur - stride;
          if (bottom) indices.push(last, last - 1, cur - 1, cur, last, cur - 1);
          else indices.push(last - 1, last, cur - 1, last, cur, cur - 1);
        }
      }
    }
  }
  // Strip caps preserve the swallowtail notch. Their flat end-grain normals
  // and solid rail UVs are separate from the two printed faces.
  for (const j of [0, outline.length - 1]) {
    const start = positions.length / 3;
    for (let i = 0; i < stride; i++) {
      const p = 3 * (j * stride + i);
      positions.push(positions[p], positions[p + 1], positions[p + 2]);
      uv.push(0.25, 0.005);
    }
    const cap = (a: number, b: number, c: number) =>
      indices.push(start + a, start + (j ? b : c), start + (j ? c : b));
    for (let k = 0; k < railSegments; k++) {
      if (k !== railSegments - 1) cap(k, k + 1, row + k + 1);
      if (k) cap(k, row + k + 1, row + k);
    }
  }
  const hull = new T.BufferGeometry();
  hull.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  hull.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  hull.setIndex(indices);
  hull.computeVertexNormals();
  // The resin highlight wraps continuously around each rolled edge.
  const normals = hull.attributes.normal;
  for (let j = 0; j < outline.length; j++) {
    for (const i of [j * stride, j * stride + railSegments]) {
      const n = new T.Vector3()
        .fromBufferAttribute(normals, i)
        .add(new T.Vector3().fromBufferAttribute(normals, i + row))
        .normalize();
      normals.setXYZ(i, n.x, n.y, n.z);
      normals.setXYZ(i + row, n.x, n.y, n.z);
    }
  }
  const shell = new T.Mesh(
    hull,
    new T.MeshPhysicalMaterial({
      map: laminate(id),
      roughness: 0.26,
      clearcoat: 0.92,
      clearcoatRoughness: 0.15,
    }),
  );
  shell.name = "hull";
  board.add(shell);
  // Three separate traction pieces follow the rocker. A diamond tread is
  // baked into their maps so it costs the same at riding distance.
  const tile = document.createElement("canvas");
  tile.width = 64;
  tile.height = 320;
  const g = tile.getContext("2d")!;
  const finish = finishes[id];
  g.fillStyle = finish.ink;
  g.fillRect(0, 0, 64, 320);
  // Offset the tread shadow at path construction, before rasterisation.
  for(const offset of [3,0]){
    g.strokeStyle=offset?"#00000069":"#ffffff47";
    g.lineWidth=offset?3:2;
    g.beginPath();
    for(let i=-320;i<=384;i+=16){
      g.moveTo(i,offset);
      g.lineTo(i+320,320+offset);
      g.moveTo(i,offset);
      g.lineTo(i-320,320+offset);
    }
    g.stroke();
  }
  g.fillStyle = finish.rail;
  g.fillRect(0, 274, 64, 15);
  g.fillRect(0, 262, 64, 4);
  g.fillStyle = finish.fin;
  g.fillRect(0, 303, 64, 17);
  const tread = new T.CanvasTexture(tile);
  tread.colorSpace = T.SRGBColorSpace;
  const rubber = new T.MeshStandardMaterial({ map: tread, roughness: 0.98 });
  for (const side of [-1, 0, 1]) {
    const geom = new T.PlaneGeometry(0.116, 0.64, 5, 16);
    geom.rotateX(-Math.PI / 2);
    const p = geom.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const localX = p.getX(j);
      const inset = T.MathUtils.smoothstep(p.getZ(j), 0.18, 0.32);
      const z =
          p.getZ(j) - 0.7 - inset * Math.abs(localX + side * 0.129) * 0.47,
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
    const grip = new T.Mesh(geom, rubber);
    grip.name = "traction";
    board.add(grip);
  }
  const finShape = new T.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.28, 0);
  if (id === "manta") {
    // Broad twin keels, laid back to follow the two tips of the swallowtail.
    finShape.bezierCurveTo(0.19, -0.12, 0.06, -0.226, -0.14, -0.24);
    finShape.quadraticCurveTo(-0.03, -0.13, 0, 0);
  } else if (id === "daybreak") {
    finShape.bezierCurveTo(0.15, -0.085, 0.14, -0.3, -0.09, -0.3);
    finShape.bezierCurveTo(-0.17, -0.3, 0.04, -0.23, 0, 0);
  } else {
    finShape.bezierCurveTo(0.23, -0.1, 0.11, -0.22, -0.07, -0.29);
    finShape.quadraticCurveTo(0.03, -0.15, 0, 0);
  }
  const finMat = new T.MeshStandardMaterial({
    vertexColors: true,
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
  const fin = new T.ExtrudeGeometry(finShape, {
    curveSegments: 8,
    depth: 0.017,
    bevelEnabled: true,
    bevelSize: 0.008,
    bevelThickness: 0.005,
    bevelSegments: 1,
  });
  fin.rotateY(-Math.PI / 2);
  fin.translate(0.0085, 0, 0);
  const rootColor = new T.Color(finish.fin),
    tipColor = new T.Color(finish.rail);
  const colors: number[] = [];
  const vertices = fin.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const t = T.MathUtils.smoothstep(-vertices.getY(i), 0.14, 0.245);
    colors.push(...rootColor.clone().lerp(tipColor, t).toArray());
  }
  fin.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  for (const side of fins) {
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
