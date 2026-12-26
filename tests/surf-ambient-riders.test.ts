import { strict as assert } from "node:assert";
import test from "node:test";
import * as T from "three";
import { createAmbientRiders } from "../src/surf/ambientRiders";
import { surface } from "../src/surf/ride";
const pose = (
  x: number,
  z: number,
  t: number,
  seed = 42,
  heading = 0.9,
  bank = 0.13,
  presence = 1,
) => ({ x, z, y: surface(x, z, t).height, heading, bank, presence, seed });
test("shore riders use bounded, distinct morphable silhouettes instead of player rigs", () => {
  const s = new T.Scene(),
    group = createAmbientRiders(s, 8);
  const actors = s.getObjectByName("Local wave riders")!.children as T.Mesh[];
  assert.equal(actors.length, 2);
  const p = [pose(5, 13, 0), pose(20, 45, 0, 2)];
  group.update(p, 0);
  assert.notEqual(actors[0].geometry, actors[1].geometry);
  assert.equal(actors[0].material, actors[1].material);
  assert.ok(actors.every((m) => m.children.length === 0 && m.visible));
  for (const m of actors) {
    const g = m.geometry,
      attr = g.attributes.position,
      morph = g.morphAttributes.position[0];
    assert.ok(attr.count / 3 < 2300, `budget: ${attr.count / 3} triangles`);
    let upperMoved = 0,
      feet = 0;
    for (let i = 0; i < attr.count; i++) {
      if (attr.getY(i) < 0.08) {
        assert.equal(attr.getY(i), morph.getY(i));
        feet++;
      }
      if (attr.getY(i) - morph.getY(i) > 0.15) upperMoved++;
    }
    assert.ok(upperMoved > 0 && feet > 0);
  }
  group.dispose();
  assert.equal(s.children.length, 0);
});
test("rider aligns with the simulated swell, banks into a carve, leaves fading track then resets cleanly", () => {
  const s = new T.Scene(),
    group = createAmbientRiders(s, 1),
    m = s.getObjectByName("Local wave riders")!.children[0] as T.Mesh;
  const wash = s.getObjectByName("Local surfers · rail wash") as T.Mesh;
  for (let k = 0; k < 15; k++) {
    const t = k * 0.12;
    group.update([pose(3 + t * 2, 5 + t * 1.8, t)], t);
  }
  const t = 14 * 0.12,
    p = pose(3 + t * 2, 5 + t * 1.8, t),
    w = surface(p.x, p.z, t);
  assert.ok(Math.abs(m.position.y - (w.height - 0.016)) < 1e-10);
  assert.ok(
    Math.abs(
      m.rotation.x +
        Math.atan(w.dx * Math.sin(p.heading) + w.dz * Math.cos(p.heading)),
    ) < 1e-10,
  );
  assert.ok(
    Math.abs(
      m.rotation.z -
        Math.atan(w.dx * Math.cos(p.heading) - w.dz * Math.sin(p.heading)) -
        p.bank,
    ) < 1e-10,
  );
  assert.ok(
    wash.visible &&
      wash.geometry.drawRange.count > 0 &&
      wash.geometry.drawRange.count <= 84,
  );
  group.update([pose(100, 64, t + 0.1)], t + 0.1);
  assert.equal(
    wash.geometry.drawRange.count,
    0,
    "never bridge separated routes",
  );
  group.update([], t + 0.2);
  assert.equal(m.visible, false);
  assert.equal(wash.visible, false);
  group.dispose();
});
test("a kite replaces a model only in the second eligible slot; hidden slots don't draw", () => {
  const s = new T.Scene(),
    group = createAmbientRiders(s, 2),
    [a, b] = s.getObjectByName("Local wave riders")!.children as T.Mesh[];
  const p = pose(1, 1, 0, 1);
  group.update([p, pose(20, 20, 0, 0)], 0);
  const normal = b.geometry;
  normal.computeBoundingBox();
  assert.ok(normal.boundingBox!.max.y < 2);
  group.update([p, p], 0.1);
  const kite = b.geometry;
  kite.computeBoundingBox();
  assert.ok(kite.boundingBox!.max.y > 5);
  assert.notEqual(normal, kite);
  a.geometry.computeBoundingBox();
  assert.ok(a.geometry.boundingBox!.max.y < 2);
  group.update([p, { ...p, presence: 0 }], 0.2);
  assert.equal(b.visible, false);
  group.update([p, p], 0.3);
  assert.equal(b.geometry, kite);
  assert.ok(Number.isFinite(b.morphTargetInfluences![0]));
  group.dispose();
});
