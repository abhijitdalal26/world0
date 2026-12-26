import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { createAmbientSky } from "../src/surf/ambientSky";

const pose = (seed = 0, presence = 1) => ({
  x: 12,
  y: 13,
  z: 46,
  heading: 0.4,
  bank: 0.11,
  presence,
  seed,
});
const meshAt = (scene: T.Scene, i = 0) =>
  scene.children[i] as T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;

test("sky budget is bounded, opaque, and human-scale at the harness", () => {
  const scene = new T.Scene(),
    sky = createAmbientSky(scene, 99);
  assert.equal(scene.children.length, 2);
  const a = meshAt(scene),
    b = meshAt(scene, 1);
  assert.equal(a.material, b.material);
  assert.equal(a.material.transparent, false);
  assert.notEqual(a.geometry, b.geometry);
  for (const mesh of [a, b]) {
    assert.equal(mesh.visible, false);
    const g = mesh.geometry;
    assert.equal(g.groups.length, 0, "one material/draw per pilot");
    const vertices = g.attributes.position.count;
    assert.ok(vertices / 3 < 1600);
    assert.equal(g.attributes.normal.count, vertices);
    assert.equal(g.attributes.color.count, vertices);
    for (const name of ["position", "normal", "color"])
      assert.ok(g.attributes[name].array.every(Number.isFinite));
    g.computeBoundingBox();
    const box = g.boundingBox!;
    assert.ok(box.min.x < -4 && box.max.x > 4, "wing spans over eight units");
    assert.ok(
      box.min.y < -0.5 && box.max.y > 4,
      "suspended pilot under arched wing",
    );
    assert.ok(
      box.min.z < -0.7 && box.max.z > 0.9,
      "inflated foil is not a flat sprite",
    );
  }
  sky.dispose();
  assert.equal(scene.children.length, 0);
});
test("slots follow absolute time, hide when routes stop, and never mutate routes", () => {
  const scene = new T.Scene(),
    sky = createAmbientSky(scene, 2);
  const a = meshAt(scene),
    b = meshAt(scene, 1);
  const p = Object.freeze(pose(11)),
    q = Object.freeze(pose(21, 0.4));
  sky.update([p, q], 2);
  assert.deepEqual(a.position.toArray(), [12, 13, 46]);
  assert.equal(a.rotation.y, p.heading);
  assert.equal(a.scale.x, 1);
  assert.ok(b.visible && b.scale.x > 0 && b.scale.x < 1);
  const first = a.matrix.clone();
  a.updateMatrix();
  first.copy(a.matrix);
  sky.update([p, q], 50);
  sky.update([p, q], 2);
  a.updateMatrix();
  assert.deepEqual(a.matrix.elements, first.elements);
  sky.update([pose(11, 0)], 3);
  assert.equal(a.visible, false);
  assert.equal(b.visible, false);
  sky.dispose();
});
test("compact coasts use one pilot and both pilot designs without scene churn", () => {
  const scene = new T.Scene(),
    sky = createAmbientSky(scene, 1),
    m = meshAt(scene);
  sky.update([pose(0)], 0);
  const coral = m.geometry;
  sky.update([pose(1)], 0);
  const marigold = m.geometry;
  assert.notEqual(coral, marigold);
  sky.update([pose(0), pose(1)], 0);
  assert.equal(scene.children.length, 1);
  assert.equal(m.geometry, coral);
  let disposed = 0;
  [coral, marigold, m.material].forEach((x) =>
    x.addEventListener("dispose", () => disposed++),
  );
  sky.dispose();
  assert.equal(disposed, 3);
  const off = createAmbientSky(scene, 0);
  off.update([pose()], 99);
  assert.equal(scene.children.length, 0);
  off.dispose();
});
