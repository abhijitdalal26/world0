import { coastFinish } from "./coastFinish";
import { wildCoasts } from "./wildCoasts";
import { wildScene } from "./wildScene";
import { vault, spouts } from "./seaVault";
import { nozzle, tideSites } from "./tides";
import { outcrop } from "./outcrop";
import { deflect, type Ride } from "./ride";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { oceanRegions } from "./oceanRegions";
import { canopy } from "./kiteWing";

// One merged, vertex-coloured mesh per coast, built only on approach.
type Obstacle = { x: number; z: number; radius: number; top: number };
function coast(id: string, solids: Obstacle[]) {
  const pieces: T.BufferGeometry[] = [];
  let seed = id.charCodeAt(0) * 513;
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  function part(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute("uv");
    geo.scale(w, h, d).rotateZ(tilt).translate(x, y, z);
    const rgb = new T.Color(c),
      pos = geo.getAttribute("position"),
      colors = [];
    for (let i = 0; i < pos.count; i++) {
      const light =
        0.67 + 0.33 * T.MathUtils.smoothstep(pos.getY(i), -0.5, 1.5);
      colors.push(rgb.r * light, rgb.g * light, rgb.b * light);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    pieces.push(geo);
  }
  const rock = () => new T.DodecahedronGeometry(1, 0);
  const box = () => new T.BoxGeometry();
  const pole = () => new T.CylinderGeometry(0.6, 1, 1, 7);
  const special = tideSites.some((site) => site.id === id);
  if (id === "doors" || id === "passage") {
    const cave = id === "passage";
    for (const [index, start] of (cave ? [8, 19] : [9, 22]).entries()) {
      const length = cave ? 8 : 2.6;
      pieces.push(vault(start, length, cave, index + 1));
      for (const side of [-1, 1]) {
        for (let z = start; z <= start + length + 0.1; z += 1.3)
          solids.push({
            x: side * (cave ? 4.21 : 4.54),
            z,
            radius: 1.81,
            top: cave ? 5 : 4.6,
          });
        for (let j = 0; j < (cave ? 4 : 2); j++) {
          const z = start + (j * length) / (cave ? 3 : 1);
          pieces.push(
            outcrop(
              side * (cave ? 5 : 4.6),
              z,
              2.7 + rand() * 2,
              cave ? 0x495862 : 0xb98a63,
              Array.from({ length: 6 }, rand),
              cave,
            ),
          );
        }
      }
    }
  }
  if (id === "vents")
    for (const z of nozzle)
      for (const sign of [-1, 1]) {
        const x = sign * 2.48;
        solids.push({ x, z, radius: 1.15, top: 1 });
        for (let j = 0; j < 11; j++) {
          const a = (j * 2 * Math.PI) / 11;
          part(
            rock(),
            j % 3 ? 0x374751 : 0x556369,
            x + 0.67 * Math.cos(a),
            -0.13,
            z + 0.67 * Math.sin(a),
            0.53,
            0.74 + rand() * 0.34,
            0.48,
            0.2 * Math.sin(a),
          );
        }
      }
  if (id === "vortex")
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? -1 : 1,
        x = side * (10.7 + rand() * 2),
        z = 6 + Math.floor(i / 2) * 6.3,
        h = 1.2 + 3 * rand();
      solids.push({ x, z, radius: 2.1, top: h * 1.1 });
      pieces.push(
        outcrop(x, z, h, 0x495565, Array.from({ length: 6 }, rand), false),
      );
    }
  const count = special ? 0 : id === "wind-bay" ? 2 : 16;
  for (let i = 0; i < count; i++) {
    const sign = i % 2 ? -1 : 1;
    const x = sign * (4 + rand() * 5),
      z = 3 + i * 2.35 + rand() * 2;
    const h = 1 + rand() * 3;
    if (
      id === "arch" ||
      id === "karst" ||
      id === "ember" ||
      id === "giant-coast"
    ) {
      const basalt = id === "ember",
        karst = id === "karst";
      const stone = basalt
        ? 0x44383e
        : karst
          ? 0xa5ac94
          : id === "arch"
            ? 0xd58454
            : 0x84716a;
      const size = karst ? h * 1.65 : basalt ? h * 0.68 : h;
      solids.push({ x, z, radius: 2.1, top: size * 1.1 });
      if (karst || id === "giant-coast") {
        // Consume the same six seeded offsets as the old stacked rocks.
        pieces.push(
          outcrop(x, z, size, stone, Array.from({ length: 6 }, rand), karst),
        );
      } else
        for (let k = 0; k < 6; k++) {
          const y = k * size * 0.15;
          part(
            basalt ? pole() : rock(),
            stone,
            x + rand() * 0.55,
            y - 0.2,
            z,
            2.15 - 0.15 * k,
            size * 0.65,
            1.9 - 0.1 * k,
            0.12 * sign,
          );
          if (k === 0) part(rock(), stone, x, -0.89, z, 2, 1.32, 1.8);
        }
      if (karst)
        for (let k = 0; k < 8; k++)
          part(
            rock(),
            k % 2 ? 0x268451 : 0x486f2c,
            x + rand() * 1.7 - 0.65,
            size * 0.91 + 0.22 * rand(),
            z + rand() - 0.5,
            0.7,
            0.45,
            0.8,
          );
      if (basalt)
        part(
          rock(),
          0xde5934,
          x - sign * 1.57,
          0.27,
          z,
          0.66,
          0.085,
          0.55,
          -sign * 0.31,
        );
    } else if (id === "hull") {
      if (i > 0) break;
      for (let dz = -2; dz <= 2; dz += 2)
        solids.push({ x: 3.9, z: 12 + dz, radius: 1.35, top: 1.2 });
      for (let j = -7; j <= 7; j++) {
        const width = 1.25 - 0.016 * j * j;
        part(
          box(),
          0x713d29,
          3.9,
          0.17 + j * 0.052,
          12 + j * 0.41,
          width * 2,
          0.94,
          0.39,
          -0.23,
        );
        part(
          box(),
          0xce9059,
          3.9 - width,
          0.82 + j * 0.052,
          12 + j * 0.41,
          0.1,
          0.97,
          0.12,
          -0.3,
        );
      }
      part(pole(), 0x483732, 3.2, 1.62, 12, 0.13, 5, 0.13, 0.48);
      part(box(), 0xb38759, 3, 2.32, 12, 3.3, 0.09, 0.12, 0.48);
      part(box(), 0xe56f48, 2.36, 3.65, 12, 1.1, 0.41, 0.03, 0.21);
    } else if (id === "kelp") {
      for (let k = 0; k < 10; k++) {
        const xx = x + rand() * 2,
          zz = z + rand() * 2;
        const length = 4 + rand() * 1.6;
        part(pole(), 0x637336, xx, -2, zz, 0.06, length, 0.04, 0.06);
        for (let j = 0; j < 7; j++)
          part(
            rock(),
            j % 2 ? 0x9aaf49 : 0x528551,
            xx + 0.1 * Math.sin(j),
            -4.1 + (length * j) / 7,
            zz,
            0.12,
            0.55,
            0.06,
            j % 2 ? 0.67 : -0.67,
          );
      }
    } else {
      solids.push({ x, z, radius: 1.93, top: 0.55 });
      const sand = id === "glow" ? 0x475876 : 0xf7d999;
      part(rock(), sand, x, -0.44, z, 2.1, 0.82, 1.9);
      if (i % 3 === 0 || id === "wind-bay") {
        part(pole(), 0x945c37, x, 0.94, z, 0.092, 1.92, 0.092, sign * 0.17);
        for (let k = 0; k < 9; k++) {
          const a = k * 0.698;
          const leaf = rock().scale(1, 0.1, 0.25).rotateZ(-0.2).rotateY(a);
          part(
            leaf,
            k % 2 ? 0x319560 : 0x76b839,
            x - sign * 0.32 + 0.67 * Math.cos(a),
            1.8,
            z - 0.67 * Math.sin(a),
            1,
            1,
            1,
          );
        }
      }
      for (let k = 0; k < 9; k++)
        part(
          rock(),
          [0xff7759, 0xb977cf, 0xfca656][k % 3],
          x - sign * (1.55 + rand()),
          -0.19,
          z + rand() - 0.5,
          0.19,
          0.29 + rand() * 0.4,
          0.17,
          rand() - 0.5,
        );
    }
  }
  if (id === "arch") {
    for (const sign of [-1, 1])
      solids.push({ x: 5 * sign, z: 12, radius: 1.55, top: 3 });
    for (let j = 0; j < 19; j++) {
      const a = (j * Math.PI) / 18;
      part(
        rock(),
        j % 3 ? 0xcb8657 : 0xe09d66,
        5 * Math.cos(a),
        4.45 * Math.sin(a),
        12,
        1.23,
        1.13,
        1.42,
        a,
      );
    }
  }
  return new T.Mesh(
    mergeGeometries(pieces),
    special
      ? coastFinish("stone")
      : new T.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          side: T.FrontSide,
        }),
  );
}

export function seaLandmarks(parent: T.Group) {
  const zones = oceanRegions.map((site) => {
    const root = new T.Group();
    root.position.set(site.x, 0, site.z);
    root.name = site.name;
    parent.add(root);
    return {
      root,
      site,
      solids: [] as Obstacle[],
      wild: wildCoasts.some((s) => s.id === site.id),
      animate: undefined as ReturnType<typeof wildScene> | undefined,
    };
  });
  let spray: ReturnType<typeof spouts> | undefined;
  let marker: ReturnType<typeof canopy> | undefined;
  function steerClear(r: Ride, scale: number) {
    for (const { root, site, solids } of zones) {
      if (!root.visible) continue;
      for (const obstacle of solids) {
        const x = r.x * scale - site.x - obstacle.x,
          z = r.z * scale - site.z - obstacle.z;
        const gap = Math.hypot(x, z);
        if (
          gap >= obstacle.radius ||
          gap < 0.0001 ||
          r.air * scale > obstacle.top + 0.3
        )
          continue;
        const push = (obstacle.radius - gap) / (gap * scale);
        r.x += push * x;
        r.z += push * z;
        deflect(r, x / gap, z / gap);
      }
    }
  }
  function draw(
    x: number,
    z: number,
    t: number,
    kiting: boolean,
    night: number,
    jet = -1,
    shower = -100,
    reduced = false,
  ) {
    for (const zone of zones) {
      const { root, site, solids } = zone;
      root.visible = Math.hypot(x - site.x, z - site.z - 18) < 45;
      if (!root.visible) continue;
      if (zone.wild) {
        zone.animate ??= wildScene(site.id, root, solids);
        zone.animate(t, night, reduced);
        continue;
      }
      if (!root.children.some((c) => c instanceof T.Mesh))
        root.add(coast(site.id, solids));
      if (site.id === "vents") {
        if (!spray) {
          spray = spouts();
          root.add(spray);
        }
        const u = spray.material.uniforms;
        u.time.value = t;
        u.burst.value = jet;
        u.age.value = t - shower;
        u.moon.value = night;
      }
      if (site.id === "wind-bay") {
        if (!marker) {
          marker = canopy();
          root.add(marker);
        }
        marker.visible = !kiting;
        marker.position.set(0, 1.54 + 0.13 * Math.sin(t * 2), 0);
        marker.rotation.set(-0.2, 0.27, 0.12 * Math.sin(t));
      }
      if (site.id === "glow") {
        const reef = root.children[0] as T.Mesh<
          T.BufferGeometry,
          T.MeshStandardMaterial
        >;
        reef.material.emissive.setRGB(0.01, 0.21, 0.43).multiplyScalar(night);
      }
    }
  }
  return { draw, steerClear };
}
