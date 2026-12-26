import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AmbientPose } from "./ambientRoutes";
import { surface } from "./ride";
import { waveCode } from "./waveShader";

const LIMIT = 2,
  STAMPS = 20,
  LIFE = 1.75,
  GAP = 0.09;
type V3 = [number, number, number];

// One colored mesh per launch, including its helm and driver. Forward is +Z.
// The deck follows the gunwale except for a genuine open, lowered cockpit.
function runabout(slot: number) {
  const p: number[] = [],
    rgb: number[] = [],
    ink = new T.Color();
  const hull = slot === 0 ? 0x94735e : 0x657c80;
  const stripe = slot === 0 ? 0xb65442 : 0x3b6476;
  const sheer = 0xf0e7ce,
    rubber = 0x37444a,
    seat = 0xcab28e;
  const tris = (a: V3, b: V3, c: V3, color: number) => {
    p.push(...a, ...b, ...c);
    ink.setHex(color);
    for (let j = 0; j < 3; j++) rgb.push(ink.r, ink.g, ink.b);
  };
  const quad = (a: V3, b: V3, c: V3, d: V3, color: number) => {
    tris(a, b, d, color);
    tris(b, c, d, color);
  };
  const parts: T.BufferGeometry[] = [];
  function part(g: T.BufferGeometry, color: number) {
    const flat = g.index ? g.toNonIndexed() : g;
    if (g !== flat) g.dispose();
    flat.deleteAttribute("uv");
    flat.deleteAttribute("normal");
    flat.computeVertexNormals();
    const attr = new Float32Array(flat.attributes.position.count * 3);
    ink.setHex(color);
    for (let k = 0; k < attr.length; k += 3) ink.toArray(attr, k);
    flat.setAttribute("color", new T.BufferAttribute(attr, 3));
    parts.push(flat);
  }
  const box = (v: V3, size: V3, color: number, tilt = 0) => {
    const g = new T.BoxGeometry(...size);
    g.rotateX(tilt);
    g.translate(...v);
    part(g, color);
  };
  const oval = (v: V3, size: V3, color: number) => {
    const g = new T.SphereGeometry(1, 9, 5);
    g.scale(...size);
    g.translate(...v);
    part(g, color);
  };
  const link = (a: V3, b: V3, ra: number, rb: number, color: number) => {
    const aa = new T.Vector3(...a),
      bb = new T.Vector3(...b),
      dir = bb.clone().sub(aa);
    const g = new T.CylinderGeometry(rb, ra, dir.length(), 7);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    part(g, color);
  };

  // Sections from transom to raked bow. Real keel, chine and painted boot stripe.
  const stations = [
    [-2.08, 0.66, 0.49, -0.31],
    [-1.49, 0.84, 0.51, -0.38],
    [-0.6, 0.89, 0.54, -0.42],
    [0.44, 0.84, 0.59, -0.36],
    [1.13, 0.69, 0.64, -0.22],
    [1.97, 0.4, 0.69, 0.02],
    [2.49, 0.018, 0.72, 0.4],
  ];
  const slice = ([z, w, y, k]: number[], s: number): V3[] => [
    [0, k, z - Math.max(0.08, (z - 1.45) * 0.45)],
    [s * w * 0.79, k + (y - k) * 0.33, z - Math.max(0.035, (z - 1.45) * 0.27)],
    [s * w * 0.96, k + (y - k) * 0.73, z],
    [s * w * 0.99, k + (y - k) * 0.84, z],
    [s * w, y * 0.94, z],
    [s * w * 0.98, y, z],
  ];
  for (let j = 1; j < stations.length; j++) {
    const [az, aw, ay] = stations[j - 1],
      [bz, bw, by] = stations[j];
    for (const s of [-1, 1]) {
      const a = slice(stations[j - 1], s),
        b = slice(stations[j], s);
      [rubber, hull, stripe, sheer, 0x596664].forEach((color, k) => {
        if (s > 0) quad(a[k], a[k + 1], b[k + 1], b[k], color);
        else quad(a[k], b[k], b[k + 1], a[k + 1], color);
      });
      const inset = j === 1 || j >= 4 ? 0 : 0.68;
      const ai = Math.min(aw * 0.84, inset),
        bi = Math.min(bw * 0.84, inset);
      const q: V3[] = [
        [s * aw * 0.98, ay, az],
        [s * bw * 0.98, by, bz],
        [s * bi, by, bz],
        [s * ai, ay, az],
      ];
      if (s > 0) quad(q[3], q[2], q[1], q[0], sheer);
      else quad(q[0], q[1], q[2], q[3], sheer);
      if (inset)
        quad(q[2], q[3], [s * ai, 0.19, az], [s * bi, 0.19, bz], 0x887e6b);
    }
  }
  for (const index of [0, stations.length - 1]) {
    const st = stations[index],
      l = slice(st, -1),
      r = slice(st, 1);
    for (let k = 1; k < 5; k++)
      quad(l[k], r[k], r[k + 1], l[k + 1], k === 2 ? stripe : hull);
    tris(l[0], r[1], l[1], rubber);
  }
  // Bare teak centerline on the foredeck; not a glowing objective marker.
  quad(
    [-0.12, 0.604, 0.48],
    [0.12, 0.604, 0.48],
    [0.04, 0.698, 1.97],
    [-0.04, 0.698, 1.97],
    0xb28d60,
  );
  box([0, 0.2, -0.51], [1.41, 0.08, 1.96], 0x605c53);
  box([0, 0.47, 0.34], [1.38, 0.27, 0.15], 0x675d4f);
  for (const s of [-1, 1]) {
    box([s * 0.32, 0.39, -0.63], [0.51, 0.12, 0.49], seat);
    box([s * 0.32, 0.62, -0.88], [0.51, 0.44, 0.095], seat, -0.13);
  }
  // Sloped panoramic windshield, ivory frame and two little side returns.
  const gl: V3 = [-0.65, 0.59, 0.44],
    gr: V3 = [0.65, 0.59, 0.44],
    ur: V3 = [0.51, 0.96, 0.23],
    ul: V3 = [-0.51, 0.96, 0.23];
  quad(gl, gr, ur, ul, 0x668c9a);
  link(ul, ur, 0.021, 0.021, 0xd1d8ce);
  for (const s of [-1, 1]) {
    const top = s < 0 ? ul : ur,
      bot = s < 0 ? gl : gr;
    tris(top, bot, [s * 0.71, 0.57, -0.26], 0x526e7a);
    link(top, [s * 0.71, 0.57, -0.26], 0.025, 0.018, 0xc2c8be);
  }
  // Outboard motor with cowling, saddle and prop housing.
  box([0, 0.21, -2.12], [0.39, 0.29, 0.31], 0x5b6466);
  oval([0, 0.47, -2.29], [0.28, 0.26, 0.33], 0x374e57);
  box([0, -0.035, -2.27], [0.17, 0.58, 0.23], rubber);
  // Seated adult at the helm: bent knees, shoulders above the coaming,
  // sun cap, short sleeves, and both hands forward on the steering wheel.
  const cx = -0.32,
    skin = slot ? 0xab7254 : 0x8d5a42,
    shirt = slot ? 0xbf7850 : 0x438c90;
  oval([cx, 0.52, -0.58], [0.2, 0.13, 0.19], 0x394e58);
  for (const s of [-1, 1]) {
    link(
      [cx + s * 0.105, 0.53, -0.58],
      [cx + s * 0.11, 0.57, -0.22],
      0.085,
      0.084,
      0x41535b,
    );
    link(
      [cx + s * 0.11, 0.55, -0.23],
      [cx + s * 0.11, 0.29, -0.17],
      0.066,
      0.048,
      skin,
    );
  }
  link([cx, 0.54, -0.59], [cx, 0.93, -0.56], 0.155, 0.185, shirt);
  oval([cx, 1.125, -0.55], [0.133, 0.162, 0.139], skin);
  oval([cx, 1.23, -0.57], [0.142, 0.083, 0.147], 0xf1d8a3);
  oval([cx, 1.207, -0.432], [0.137, 0.022, 0.093], 0xdebc85);
  const wheel = new T.TorusGeometry(0.118, 0.018, 5, 12);
  wheel.rotateX(-0.52);
  wheel.translate(cx, 0.771, -0.104);
  part(wheel, rubber);
  for (const s of [-1, 1]) {
    link(
      [cx + s * 0.145, 0.91, -0.54],
      [cx + s * 0.208, 0.76, -0.34],
      0.07,
      0.061,
      shirt,
    );
    link(
      [cx + s * 0.208, 0.76, -0.34],
      [cx + s * 0.112, 0.78, -0.105],
      0.053,
      0.043,
      skin,
    );
  }
  // A second silhouette reads at harbor distance, not just a recolor:
  // the slate launch carries a small canvas bimini above the aft seats.
  if (slot === 1) {
    for (const side of [-1, 1]) {
      link(
        [side * 0.68, 0.58, -1.14],
        [side * 0.69, 1.61, -1.53],
        0.025,
        0.025,
        0xb9c7c5,
      );
      link(
        [side * 0.69, 0.58, -1.0],
        [side * 0.69, 1.64, -0.37],
        0.025,
        0.025,
        0xb9c7c5,
      );
    }
    box([0, 1.635, -0.96], [1.5, 0.075, 1.36], 0xb69b68, -0.025);
  }
  oval([cx, 1.15, -0.443], [0.12, 0.033, 0.038], 0x394c53);
  box([0, 0.52, -2.59], [0.22, 0.046, 0.025], 0xb3bebc);
  for (const side of [-1, 1])
    link(
      [side * 0.51, 0.67, 1.04],
      [side * 0.51, 0.67, 1.21],
      0.027,
      0.027,
      0x96a7a4,
    );
  const skinGeo = new T.BufferGeometry();
  skinGeo.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  skinGeo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  skinGeo.computeVertexNormals();
  parts.push(skinGeo);
  const joined = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return joined;
}

// Two thin strands of foam follow stamped stern positions rather than being
// painted behind the boat's current bearing. The bow has separate short
// sheets of spray. All four strips use one draw call and the sea's own waves.
function wash() {
  const rows = STAMPS + 1,
    bowRows = 5,
    vertices = (rows + bowRows) * 4;
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(
    T.DynamicDrawUsage,
  );
  const data = new T.BufferAttribute(
    new Float32Array(vertices * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position", pos);
  geo.setAttribute("foam", data);
  const index: number[] = [];
  for (const [start, end] of [
    [0, rows],
    [rows, rows + bowRows],
  ])
    for (let j = start + 1; j < end; j++)
      for (const side of [0, 2]) {
        const i = (j - 1) * 4 + side;
        index.push(i, i + 1, i + 4, i + 4, i + 1, i + 5);
      }
  geo.setIndex(index);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    side: T.DoubleSide,
    uniforms: { t: { value: 0 } },
    vertexShader: `uniform float t; attribute vec3 foam; varying vec3 f;
      void main(){ vec2 p0=position.xz; float h=0.,phase=0.; vec2 slope=vec2(0.);
        ${waveCode} f=foam; gl_Position=projectionMatrix*viewMatrix*vec4(p0.x,h+position.y,p0.y,1.); }`,
    fragmentShader: `varying vec3 f; void main(){
      float fade=sin(clamp(f.x,0.,1.)*3.14159);
      float flecks=.77+.23*sin(19.*f.y+f.x*3.)*sin(8.*f.y-f.x*5.);
      gl_FragColor=vec4(vec3(.74,.875,.846),f.z*fade*flecks);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.name = "Runabout wash";
  mesh.frustumCulled = false;
  const stamps = Array.from({ length: STAMPS }, () => ({
    x: 0,
    z: 0,
    dx: 0,
    dz: 1,
    t: 0,
  }));
  let used = 0,
    head = 0,
    last = -Infinity,
    lastX = 0,
    lastZ = 0,
    pace = 0,
    seed = -1;
  function reset() {
    used = head = 0;
    last = -Infinity;
    pace = 0;
    mesh.visible = false;
  }
  function update(v: AmbientPose, time: number) {
    const dx = Math.sin(v.heading),
      dz = Math.cos(v.heading),
      x = v.x - dx * 2.04,
      z = v.z - dz * 2.04;
    const dt = time - last,
      travel = Math.hypot(v.x - lastX, v.z - lastZ);
    if (
      v.seed !== seed ||
      dt < 0 ||
      dt > 0.45 ||
      travel > Math.max(1.8, dt * 18)
    )
      reset();
    else if (dt > 0)
      pace = T.MathUtils.lerp(pace, travel / dt, 1 - Math.exp(-dt * 6));
    seed = v.seed;
    last = time;
    lastX = v.x;
    lastZ = v.z;
    while (used > 0 && time - stamps[(head - used + STAMPS) % STAMPS].t > LIFE)
      used--;
    const prev = stamps[(head - 1 + STAMPS) % STAMPS];
    if (
      !used ||
      (time - prev.t >= GAP && Math.hypot(x - prev.x, z - prev.z) > 0.08)
    ) {
      const s = stamps[head];
      s.x = x;
      s.z = z;
      s.dx = dx;
      s.dz = dz;
      s.t = time;
      head = (head + 1) % STAMPS;
      used = Math.min(STAMPS, used + 1);
    }
    const foam = T.MathUtils.smoothstep(pace, 0.35, 5) * v.presence;
    mesh.visible = used >= 2 && foam > 0.015;
    if (!mesh.visible) return;
    let tailX = x,
      tailZ = z;
    for (let j = 0; j < rows; j++) {
      const s = stamps[(head - j + STAMPS) % STAMPS];
      const tip = j === 0,
        valid = j <= used,
        age = tip ? 0 : valid ? Math.max(0, time - s.t) : LIFE;
      if (valid) {
        tailX = tip ? x : s.x;
        tailZ = tip ? z : s.z;
      }
      const f = Math.min(1, age / LIFE),
        nx = tip ? dz : s.dz,
        nz = tip ? -dx : -s.dx;
      // Invalid rows collapse onto a single last point with zero opacity.
      for (let k = 0; k < 4; k++) {
        const sign = k < 2 ? -1 : 1,
          edge = k % 2,
          width = (0.1 + 0.31 * f) * (0.6 + 0.4 * foam);
        const d = valid
          ? sign * (0.4 + f * (1.35 + 0.52 * foam) + (edge - 0.5) * width * 2)
          : 0;
        pos.setXYZ(j * 4 + k, tailX + d * nx, 0.065, tailZ + d * nz);
        data.setXYZ(
          j * 4 + k,
          edge,
          age,
          valid ? 0.54 * foam * (1 - f) ** 1.3 : 0,
        );
      }
    }
    for (let j = 0; j < bowRows; j++) {
      const f = j / (bowRows - 1),
        run = 1.49 - 1.48 * f;
      for (let k = 0; k < 4; k++) {
        const edge = k % 2,
          sign = k < 2 ? -1 : 1,
          splash = Math.sin(f * Math.PI);
        const offset = sign * (0.6 + 0.65 * f + edge * 0.26 * splash * foam);
        pos.setXYZ(
          (rows + j) * 4 + k,
          v.x + dx * run + dz * offset,
          0.055 + (0.1 + 0.13 * edge) * splash * foam,
          v.z + dz * run - dx * offset,
        );
        data.setXYZ(
          (rows + j) * 4 + k,
          edge,
          f + 0.043 * Math.sin(time * 5),
          0.43 * foam * splash,
        );
      }
    }
    pos.needsUpdate = data.needsUpdate = true;
    material.uniforms.t.value = time;
  }
  return { mesh, update, reset };
}

/** Cosmetic harbor traffic: no actor or wake is a collider, ramp or score event. */
export function createAmbientBoats(scene: T.Scene, capacity: number) {
  const group = new T.Group();
  group.name = "Harbour launches";
  const count = Number.isFinite(capacity)
    ? Math.max(0, Math.min(LIMIT, Math.floor(capacity)))
    : 0;
  const boats = Array.from({ length: count }, (_, i) => {
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.64,
      metalness: 0.02,
      side: T.DoubleSide,
      flatShading: true,
    });
    const boat = new T.Mesh(runabout(i), material);
    boat.name =
      i === 0 ? "Sienna runabout with driver" : "Slate runabout with driver";
    boat.rotation.order = "YXZ";
    const wake = wash();
    boat.visible = wake.mesh.visible = false;
    group.add(boat, wake.mesh);
    return { boat, wake };
  });
  scene.add(group);
  let disposed = false;
  return {
    update(poses: readonly AmbientPose[], time: number) {
      if (disposed) return;
      for (let i = 0; i < boats.length; i++) {
        const { boat, wake } = boats[i],
          v = poses[i];
        if (!v || !(v.presence > 0.001)) {
          boat.visible = false;
          wake.reset();
          continue;
        }
        const alpha = T.MathUtils.clamp(v.presence, 0, 1);
        boat.visible = true;
        boat.position.set(v.x, v.y + 0.045, v.z);
        const dx = Math.sin(v.heading),
          dz = Math.cos(v.heading);
        const wave = surface(v.x, v.z, time);
        boat.rotation.set(
          -Math.atan(wave.dx * dx + wave.dz * dz) * 0.93 - 0.022,
          v.heading,
          Math.atan(wave.dx * dz - wave.dz * dx) * 0.9 +
            T.MathUtils.clamp(v.bank, -0.28, 0.28) * 0.55,
        );
        // Most frames are fully opaque; dither the whole hull as one solid
        // object during the distance transition instead of sorting its faces.
        if (boat.material.alphaHash !== alpha < 0.999) {
          boat.material.alphaHash = alpha < 0.999;
          boat.material.needsUpdate = true;
        }
        boat.material.opacity = alpha;
        wake.update(v, time);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      group.removeFromParent();
      for (const { boat, wake } of boats) {
        boat.geometry.dispose();
        boat.material.dispose();
        wake.mesh.geometry.dispose();
        wake.mesh.material.dispose();
      }
      group.clear();
    },
  };
}
