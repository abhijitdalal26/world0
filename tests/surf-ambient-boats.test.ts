import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createAmbientBoats } from "../src/surf/ambientBoats";
import { surface } from "../src/surf/ride";

function setup(cap = 1) {
  const scene = new T.Scene(),
    system = createAmbientBoats(scene, cap);
  return {
    scene,
    system,
    root: scene.getObjectByName("Harbour launches")!,
    hull: scene.getObjectByName("Sienna runabout with driver") as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >,
    wash: scene.getObjectByName("Runabout wash") as T.Mesh<
      T.BufferGeometry,
      T.ShaderMaterial
    >,
  };
}
const point = (
  x: number,
  z: number,
  t: number,
  bearing = 0,
  seed = 10,
  presence = 1,
) => ({
  x,
  z,
  y: surface(x, z, t).height,
  heading: bearing,
  bank: 0.11,
  seed,
  presence,
});
test("fixed-budget launches have a seated helm, full hull/deck and no per-part draw calls", () => {
  const { root, hull, wash, scene, system } = setup(50);
  assert.equal(
    root.children.length,
    4,
    "two hulls and two thin foam sheets maximum",
  );
  const bounds = new T.Box3().setFromObject(hull);
  const span = bounds.getSize(new T.Vector3());
  assert.ok(
    span.z > 4.7 &&
      span.z < 5.6 &&
      span.x > 1.65 &&
      span.x < 1.9 &&
      span.y > 1.4,
  );
  assert.ok(hull.geometry.attributes.position.count / 3 < 2500);
  assert.equal(wash.geometry.attributes.position.count, 104);
  assert.ok(wash.geometry.index!.count / 3 <= 100);
  assert.equal(hull.visible, false);
  const released = new Set<string>();
  for (const m of root.children as T.Mesh[])
    for (const v of [m.geometry, m.material as T.Material])
      v.addEventListener("dispose", () => released.add(v.uuid));
  system.dispose();
  system.dispose();
  assert.equal(released.size, 8);
  assert.equal(scene.children.length, 0);
  assert.equal(setup(-10).root.children.length, 0);
});
test("hull follows actual modeled swells; wake diverges from the stern along the traveled arc", () => {
  const { hull, wash, system } = setup();
  const array = wash.geometry.attributes.position.array;
  const radius = 15,
    speed = 5,
    w = speed / radius;
  for (let n = 0; n <= 600; n++) {
    const t = n / 60,
      a = t * w;
    system.update(
      [
        point(
          radius * Math.sin(a),
          radius * (1 - Math.cos(a)),
          t,
          Math.PI / 2 - a,
        ),
      ],
      t,
    );
  }
  const t = 10,
    a = t * w,
    v = point(
      radius * Math.sin(a),
      radius * (1 - Math.cos(a)),
      t,
      Math.PI / 2 - a,
    );
  assert.ok(Math.abs(hull.position.y - v.y - 0.045) < 1e-8);
  const wave = surface(v.x, v.z, t),
    sx = Math.sin(v.heading),
    sz = Math.cos(v.heading);
  assert.ok(
    Math.abs(
      hull.rotation.x + Math.atan(wave.dx * sx + wave.dz * sz) * 0.93 + 0.022,
    ) < 1e-8,
  );
  assert.ok(wash.visible);
  const pos = wash.geometry.attributes.position,
    data = wash.geometry.attributes.foam;
  assert.equal(pos.array, array);
  assert.equal(wash.material.uniforms.t.value, t);
  let largestAge = 0,
    seenCurvature = false;
  for (let j = 0; j < 21; j++) {
    const k = j * 4,
      age = data.getY(k);
    if (data.getZ(k) < 0.002) continue;
    largestAge = Math.max(largestAge, age);
    const then = (t - age) * w,
      heading = Math.PI / 2 - then;
    const cx = (pos.getX(k) + pos.getX(k + 2)) / 2,
      cz = (pos.getZ(k) + pos.getZ(k + 2)) / 2;
    // The center point is where the stern *was*, not a line attached to its bow.
    assert.ok(
      Math.hypot(
        cx - (radius * Math.sin(then) - 2.04 * Math.sin(heading)),
        cz - (radius * (1 - Math.cos(then)) - 2.04 * Math.cos(heading)),
      ) < 0.001,
    );
    const spread = Math.hypot(
      pos.getX(k) - pos.getX(k + 3),
      pos.getZ(k) - pos.getZ(k + 3),
    );
    assert.ok(spread < 5.5);
    if (age > 1.2) seenCurvature = true;
  }
  assert.ok(seenCurvature && largestAge <= 1.75);
  assert.ok(array.every(Number.isFinite));
  for (let j = 21 * 4; j < 104; j++)
    assert.ok(pos.getY(j) >= 0.05 && pos.getY(j) < 0.3);
});
test("a paused/cut/recycled slot never draws a bridging wake across another island", () => {
  const { hull, wash, system } = setup();
  function pass(begin: number, bias: number, seed: number) {
    for (let n = 0; n <= 100; n++) {
      const t = begin + n / 60;
      system.update([point(bias, (5 * n) / 60, t, 0, seed)], t);
    }
  }
  pass(0, 0, 1);
  assert.equal(wash.visible, true);
  system.update([point(90, 90, 1.68, 0, 1)], 1.68);
  assert.equal(wash.visible, false);
  pass(3, 90, 1);
  system.update([point(90, 9, 4.68, 0, 2)], 4.68);
  assert.equal(wash.visible, false);
  pass(6, 91, 2);
  system.update([point(91, 9, 7.68, 0, 2, 0)], 7.68);
  assert.equal(hull.visible, false);
  assert.equal(wash.visible, false);
  system.update([point(-300, 99, 0, 0, 3, 0.3)], 0);
  assert.equal(wash.visible, false);
  assert.equal(hull.visible, true);
  assert.equal(hull.material.alphaHash, true);
  for (let i = 0; i <= 200; i++)
    system.update([point(-300, 99, i / 60, 0, 3)], i / 60);
  assert.equal(wash.visible, false, "idle boats don't spray");
  assert.equal(hull.material.alphaHash, false);
  system.update([], 4);
  assert.equal(hull.visible, false);
});
