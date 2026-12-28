import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Build a single mesh per gull. Only the wing vertices move during a beat.
function gullGeometry() {
  const parts: T.BufferGeometry[] = [];
  function plumage(g: T.BufferGeometry, color: number) {
    const mesh = g.index ? g.toNonIndexed() : g;
    if (mesh !== g) g.dispose();
    mesh.deleteAttribute("uv");
    const rgb = new T.Color(color),
      colors = new Float32Array(mesh.attributes.position.count * 3);
    for (let j = 0; j < colors.length; j += 3) rgb.toArray(colors, j);
    mesh.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(mesh);
  }
  function oval(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const g = new T.SphereGeometry(1, 12, 8);
    g.scale(w, h, d);
    g.translate(x, y, z);
    plumage(g, color);
  }
  oval(0, 0, 0, 0.12, 0.115, 0.36, 0xe5e9dd);
  oval(0, 0.079, 0.245, 0.103, 0.107, 0.138, 0xf6f1de);
  oval(0, 0.055, 0.398, 0.044, 0.034, 0.12, 0xe7ae49);
  oval(0, 0.016, -0.35, 0.14, 0.026, 0.18, 0xc4d0cf);
  for (const side of [-1, 1]) {
    oval(side * 0.09, 0.1, 0.293, 0.016, 0.016, 0.017, 0x2e3636);
    // Span stations run from shoulder to swept, dark primary feathers.
    const stations = [
      [0.07, 0.044, 0.17, -0.22],
      [0.35, 0.15, 0.16, -0.16],
      [0.66, 0.19, 0.13, -0.1],
      [0.87, 0.16, -0.005, -0.19],
      [1.08, 0.12, -0.2, -0.24],
    ];
    for (let i = 1; i < stations.length; i++) {
      const [ax, ay, af, ab] = stations[i - 1],
        [bx, by, bf, bb] = stations[i];
      const g = new T.BufferGeometry();
      g.setAttribute(
        "position",
        new T.Float32BufferAttribute(
          [
            ax * side,
            ay,
            af,
            bx * side,
            by,
            bf,
            ax * side,
            ay - 0.032,
            ab,
            bx * side,
            by,
            bf,
            bx * side,
            by - 0.023,
            bb,
            ax * side,
            ay - 0.032,
            ab,
          ],
          3,
        ),
      );
      g.computeVertexNormals();
      plumage(g, i === 4 ? 0x374449 : i === 3 ? 0x9cadb1 : 0xdae4df);
    }
  }
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  const down = g.attributes.position.clone();
  for (let j = 0; j < down.count; j++) {
    const span = Math.max(0, Math.abs(down.getX(j)) - 0.12);
    down.setY(j, down.getY(j) - Math.pow(span, 1.25) * 0.63);
  }
  g.morphAttributes.position = [down];
  return g;
}
export function gulls(
  scene: T.Object3D,
  islands: { x: number; z: number; r: number }[],
) {
  const geometry = gullGeometry(),
    material = new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.92,
    });
  const birds = Array.from({ length: 6 }, (_, i) => {
    const bird = new T.Mesh(geometry, material);
    bird.scale.setScalar(1.05 + i * 0.045);
    scene.add(bird);
    return bird;
  });
  let cx = 0,
    cz = 0;
  return (
    x: number,
    z: number,
    heading: number,
    t: number,
    dt: number,
    reset: boolean,
  ) => {
    const aimX = x + Math.sin(heading) * 26,
      aimZ = z + Math.cos(heading) * 26;
    const follow = reset ? 1 : 1 - Math.exp(-dt * 0.18);
    cx += (aimX - cx) * follow;
    cz += (aimZ - cz) * follow;
    birds.forEach((bird, i) => {
      const phase = t * (0.16 + i * 0.011) + i * 1.21,
        radius = 14 + i * 2.6;
      const bx = cx + Math.sin(phase) * radius,
        bz = cz + Math.cos(phase) * radius * 0.67;
      let altitude = 5.2 + i * 0.61 + Math.sin(phase * 2.2) * 0.65;
      for (const island of islands) {
        // Climb before crossing an island's peaks.
        const proximity =
          1 -
          T.MathUtils.smoothstep(
            Math.hypot(bx - island.x, bz - island.z),
            0,
            island.r * 1.5,
          );
        altitude = Math.max(altitude, 4 + island.r * proximity);
      }
      bird.position.set(bx, altitude, bz);
      bird.rotation.order = "YXZ";
      bird.rotation.set(
        0.035 * Math.sin(phase),
        Math.atan2(Math.cos(phase), -0.67 * Math.sin(phase)),
        -0.22 - 0.12 * Math.cos(phase),
      );
      const beat = Math.max(0, Math.sin(t * 0.94 + i * 1.9));
      bird.morphTargetInfluences![0] =
        0.08 + beat * beat * (0.48 + 0.44 * Math.sin(t * 7.6 + i));
    });
  };
}
