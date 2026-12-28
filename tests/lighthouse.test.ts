import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { lighthouse } from "../src/lighthouse";
import { mapIslands, siteUnit } from "../src/layout";
import { city } from "../src/terrain";
import { shoreFraction } from "../src/surf/mapRider";

test("Alphabet's lighthouse stands on dry grass clear of buildings and trees", () => {
  const i = mapIslands(
    JSON.parse(readFileSync("public/world.json", "utf8")),
  ).find((i) => i.company.id === "GOOG")!;
  const campus = city(i);
  lighthouse(campus);
  const house = campus.getObjectByName("Channel lighthouse")!;
  campus.updateMatrixWorld(true);
  const ray = new T.Raycaster();
  const down = new T.Vector3(0, -1, 0);
  for (const radius of [0, 0.2, 0.4])
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16;
      const p = house.localToWorld(
        new T.Vector3(Math.cos(a) * radius, 4, Math.sin(a) * radius),
      );
      const fraction = shoreFraction(
        i,
        i.x + p.x * siteUnit(i),
        i.z + p.z * siteUnit(i),
      );
      assert.ok(fraction < 0.88);
      ray.set(p, down);
      assert.equal(ray.intersectObject(campus, false).length, 0);
    }
});

test("a single rotating night beam dims at dawn and cannot obstruct the chase camera", () => {
  const parent = new T.Group();
  const update = lighthouse(parent);
  const beam = parent.getObjectByName("Sweeping beam") as T.Mesh<
    T.BufferGeometry,
    T.ShaderMaterial
  >;
  assert.equal(parent.children.length, 1);
  assert.equal(beam.visible, false);
  update(2, 1);
  assert.equal(beam.visible, true);
  assert.equal(beam.material.uniforms.power.value, 1);
  assert.ok(Math.abs(beam.rotation.y - Math.PI / 2) < 1e-6);
  parent.updateMatrixWorld(true);
  const ray = new T.Raycaster(
    beam.localToWorld(new T.Vector3(0, 2, 3)),
    new T.Vector3(0, -1, 0).applyQuaternion(
      beam.getWorldQuaternion(new T.Quaternion()),
    ),
  );
  assert.equal(ray.intersectObject(beam, true).length, 0);
  update(8, 0.35);
  assert.equal(beam.material.uniforms.power.value, 0.35);
  assert.ok(Math.abs(beam.rotation.y - 2 * Math.PI) < 1e-6);
  update(9, 0);
  assert.equal(beam.visible, false);
});
