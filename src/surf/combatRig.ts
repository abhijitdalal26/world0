import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Weapon } from "./weapons";

// Build the two silhouettes once. Each drawn weapon costs one metal mesh,
// one luminous inlay and a brief flash at the firing point.
function makeWeapon(kind: Weapon) {
  const gun = kind === "gun",
    root = new T.Group(),
    metal: T.BufferGeometry[] = [],
    lit: T.BufferGeometry[] = [];
  const navy = 0x112238,
    steel = 0x87b6c5,
    gold = 0xffb83c,
    light = gun ? 0x55ffff : 0xffec79;
  function part(
    g: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
  ) {
    g.translate(x, y, z);
    const color = new T.Color(c),
      n = g.attributes.position.count,
      data = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) color.toArray(data, 3 * i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    (c === light ? lit : metal).push(g);
  }
  const rod = (
    z: number,
    length: number,
    r: number,
    c: number,
    x = 0,
    y = 0,
    end = r,
  ) =>
    part(
      new T.CylinderGeometry(end, r, length, 10).rotateX(Math.PI / 2),
      c,
      x,
      y,
      z,
    );
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    c: number,
  ) => part(new T.BoxGeometry(w, h, l), c, x, y, z);
  if (gun) {
    box(0, 0, 0, 0.068, 0.2, 0.075, navy);
    box(0, 0.104, 0.06, 0.145, 0.135, 0.36, navy);
    box(0, 0.105, -0.19, 0.107, 0.105, 0.2, steel);
    box(0, 0.104, -0.288, 0.135, 0.165, 0.055, navy);
    rod(0.35, 0.37, 0.077, steel, 0, 0.107);
    rod(0.535, 0.13, 0.092, navy, 0, 0.107);
    rod(0.603, 0.023, 0.087, light, 0, 0.107);
    rod(0.68, 0.145, 0.046, gold, 0, 0.107, 0);
    for (const s of [-1, 1]) {
      box(s * 0.079, 0.107, 0.1, 0.024, 0.086, 0.22, gold);
      box(s * 0.093, 0.105, 0.09, 0.01, 0.029, 0.18, light);
      box(s * 0.067, 0.168, 0.32, 0.027, 0.029, 0.35, navy);
    }
    rod(0.054, 0.14, 0.045, navy, 0, 0.218);
    rod(-0.02, 0.018, 0.041, light, 0, 0.218);
  } else {
    rod(0.11, 1.5, 0.032, navy);
    for (const z of [-0.61, -0.38, -0.13, 0.13, 0.38, 0.63, 0.78])
      rod(z, 0.054, 0.047, gold);
    rod(0.51, 0.29, 0.035, light);
    rod(-0.69, 0.2, 0.001, gold, 0, 0, 0.055);
    rod(0.89, 0.32, 0.061, gold);
    rod(1.15, 0.31, 0.07, light, 0, 0, 0);
    for (const s of [-1, 1]) {
      part(
        new T.BoxGeometry(0.053, 0.068, 0.3).rotateY(s * 0.83),
        gold,
        s * 0.107,
        0,
        0.857,
      );
      rod(1.032, 0.19, 0.041, gold, s * 0.215);
      rod(1.18, 0.19, 0.056, light, s * 0.215, 0, 0);
      rod(0.98, 0.12, 0.046, light, s * 0.215);
    }
    part(new T.OctahedronGeometry(0.097), light, 0, 0, 0.81);
  }
  for (const parts of [metal, lit]) {
    // Octahedra are already expanded, while boxes and cylinders are indexed.
    const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    const geometry = mergeGeometries(flat);
    flat.forEach((g, i) => {
      if (g !== parts[i]) g.dispose();
    });
    for (const g of parts) g.dispose();
    root.add(
      new T.Mesh(
        geometry,
        parts === metal
          ? new T.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.38,
              metalness: 0.24,
            })
          : new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
      ),
    );
  }
  const flash = new T.Mesh(
    new T.OctahedronGeometry(0.14),
    new T.MeshBasicMaterial({ color: light, toneMapped: false }),
  );
  flash.position.set(0, gun ? 0.107 : 0, gun ? 0.68 : 1.29);
  root.add(flash);
  root.name = gun ? "Abyss harpoon gun" : "Storm trident";
  return { root, flash };
}

export function combatRig(parent: T.Group) {
  const models = { gun: makeWeapon("gun"), trident: makeWeapon("trident") };
  const rig = new T.Group();
  parent.add(rig);
  rig.add(models.gun.root, models.trident.root);
  rig.visible = false;
  const muzzle = new T.Vector3();
  let last: Weapon = "gun",
    fired = -Infinity,
    draw = 0;
  function update(
    weapon: Weapon,
    active: boolean,
    t: number,
    dt: number,
    shoot: boolean,
  ) {
    if (t < fired || last !== weapon || !active) {
      fired = -Infinity;
      draw = 0;
    }
    last = weapon;
    if (shoot) fired = t;
    rig.visible = active;
    draw = active ? Math.min(1, draw + dt * 4) : 0;
    const kick = 1 - T.MathUtils.smoothstep(t - fired, 0, 0.32);
    const mix = T.MathUtils.smoothstep(draw, 0, 1);
    models.gun.root.visible = weapon === "gun";
    models.trident.root.visible = weapon === "trident";
    rig.rotation.set(
      weapon === "gun"
        ? -0.27 - 0.72 * (1 - mix) - 0.28 * kick
        : -1.16 + 0.92 * kick,
      weapon === "gun" ? 0.37 : 0.12 - 0.26 * kick,
      weapon === "gun" ? 0 : -0.38,
      "YXZ",
    );
    const { flash } = models[weapon];
    flash.visible = kick > 0.48;
    flash.scale.set(kick, kick, 2.4 * kick);
    rig.scale.setScalar(mix);
    return { mix, kick };
  }
  function grip(hand: T.Group) {
    rig.position.copy(hand.position);
    rig.position.z += 0.058;
    rig.position.y += 0.014;
    return models[last].flash.getWorldPosition(muzzle);
  }
  return { update, grip };
}
