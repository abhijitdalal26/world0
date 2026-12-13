import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as T from "three";
import { batchFigure } from "../src/batchFigure";
import roster from "../src/studioPeople.json";
test("static batches preserve dimensions, triangles and materials across the roster", async () => {
  const loader = new GLTFLoader();
  let before = 0,
    after = 0;
  function counts(model: T.Group) {
    const totals = new Map<T.Material, number>();
    model.traverse((obj) => {
      if (obj instanceof T.Mesh)
        totals.set(
          obj.material,
          (totals.get(obj.material) ?? 0) + obj.geometry.index.count,
        );
    });
    return totals;
  }
  for (const slug of roster) {
    const bytes = readFileSync("public/models/standing/" + slug + ".glb");
    const { scene } = await loader.parseAsync(
      Uint8Array.from(bytes).buffer,
      "",
    );
    const bounds = new T.Box3().setFromObject(scene, true);
    const original = counts(scene);
    scene.traverse((item) => {
      if (item instanceof T.Mesh) before++;
    });
    const merged = batchFigure(scene);
    after += merged.children.length;
    assert.notEqual(merged, scene, slug);
    assert.deepEqual(counts(merged), original);
    const box = new T.Box3().setFromObject(merged, true);
    assert.ok(
      bounds.min.distanceTo(box.min) < 0.0001 &&
        bounds.max.distanceTo(box.max) < 0.0001,
      slug,
    );
  }
  console.log({ before, after });
  assert.ok(after < before / 2);
});
