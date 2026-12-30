import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Half span coordinate u [-1,1], chord v [leading tube -> trailing hem].
export function foilPoint(u: number, v: number, out = new T.Vector3()) {
  const tip = u * u;
  const arc = 1.49 * u;
  const billow =
    Math.sin(Math.PI * v) * (0.145 + 0.024 * Math.sin(6 * Math.PI * u) ** 2);
  const chord = 0.64 - 0.21 * tip;
  const hem = 0.035 * v * v * Math.sin(3 * Math.PI * u) ** 2;
  return out.set(
    1.18 * Math.sin(arc) * (1 - 0.055 * v),
    -0.91 * (1 - Math.cos(arc)) - chord * v + billow + hem,
    0.48 * tip + 0.34 * v - billow - 0.055 * Math.cos(Math.PI * u),
  );
}

// A cut-and-sew pattern. Paint once at loading time, keep seams sharp at a
// distance with mipmaps. Both the parked and ridden wings use the same cut.
function cloth() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const ink = "#08213a",
    lime = "#deff64",
    white = "#fff8e4";
  function panel(color: string, ...xy: number[]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < xy.length; i += 2) ctx.lineTo(xy[i], xy[i + 1]);
    ctx.closePath();
    ctx.fill();
  }
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, "#ff422d");
  grad.addColorStop(0.64, "#ff6c23");
  grad.addColorStop(1, "#ffb534");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);
  for (let side = 0; side < 2; side++) {
    ctx.save();
    if (side) {
      ctx.translate(1024, 0);
      ctx.scale(-1, 1);
    }
    panel(ink, 0, 0, 390, 0, 165, 176, 345, 108, 208, 256, 0, 256);
    panel("#0d586c", 0, 0, 287, 0, 78, 136, 187, 107, 0, 252);
    panel("#20dfc6", 0, 0, 213, 0, 18, 110, 97, 93, 0, 185);
    panel(lime, 0, 0, 92, 0, 0, 51);
    panel(white, 203, 128, 358, 0, 421, 0);
    panel(lime, 57, 256, 201, 186, 129, 256);
    panel(white, 217, 256, 303, 177, 254, 256);
    panel(ink, 0, 0, 30, 0, 25, 256, 0, 256);
    ctx.restore();
  }
  // Compass bearings framing the negative-space diamond.
  panel(white, 512, 27, 584, 174, 512, 131, 440, 174);
  panel(ink, 512, 61, 548, 139, 512, 116, 476, 139);
  panel(white, 469, 173, 512, 150, 555, 173, 512, 210);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 247, 1024, 9);
  for (let i = 1; i < 24; i++) {
    const x = (1024 * i) / 24;
    ctx.fillStyle = "rgba(2,13,35,.22)";
    ctx.fillRect(x - 1, 0, 2, 256);
    ctx.fillStyle = "rgba(255,255,255,.19)";
    ctx.fillRect(x + 1, 0, 1, 256);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

export function canopy() {
  const root = new T.Group();
  const pos: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const spans = 72,
    chords = 12;
  for (let i = 0; i <= spans; i++) {
    const u = (i / spans) * 2 - 1;
    for (let j = 0; j <= chords; j++) {
      const v = j / chords;
      pos.push(...foilPoint(u, v).toArray());
      uv.push(i / spans, v);
      const light =
        0.72 +
        0.26 * Math.sin(Math.PI * v) +
        0.055 * Math.cos(12 * Math.PI * u) -
        0.19 * u * u;
      colors.push(light, light, light);
      if (i && j) {
        const k = i * (chords + 1) + j;
        indices.push(
          k,
          k - 1,
          k - chords - 1,
          k - chords - 1,
          k - 1,
          k - chords - 2,
        );
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  const fabric = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      map: cloth(),
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  const tubes: T.TubeGeometry[] = [];
  function rib(count: number, radius: number, at: (f: number) => T.Vector3) {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: count + 1 }, (_, i) => at(i / count)),
    );
    tubes.push(new T.TubeGeometry(curve, count, radius, 7, false));
  }
  rib(48, 0.047, (f) => foilPoint(2 * f - 1, 0));
  for (const u of [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1]) {
    rib(10, Math.abs(u) === 1 ? 0.023 : 0.014, (v) => {
      const pt = foilPoint(u, v);
      pt.z -= 0.008;
      return pt;
    });
  }
  const spars = new T.Mesh(
    mergeGeometries(tubes),
    new T.MeshStandardMaterial({ color: 0x112a43, roughness: 0.54 }),
  );
  root.add(fabric, spars);
  return root;
}
