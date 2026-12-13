import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as T from "three";
import {
  animatedLeaders,
  jointedFigure,
  leaderMotion,
} from "../src/leaderMotion";

test("all 38 island rigs retain the original pose and greet only up close", async () => {
  assert.equal(animatedLeaders.length, 38);
  const loader = new GLTFLoader();
  for (const slug of animatedLeaders) {
    const { scene } = await loader.parseAsync(
      Uint8Array.from(readFileSync("public/models/figures/" + slug + ".glb"))
        .buffer,
      "",
    );
    const before = new T.Box3().setFromObject(scene, true);
    const source = jointedFigure(scene);
    const rig = source.clone();
    const motion = leaderMotion(rig, slug);
    motion.update(0, 8, 0);
    const after = new T.Box3().setFromObject(rig, true);
    assert.ok(
      before.min.distanceTo(after.min) < 0.0001 &&
        before.max.distanceTo(after.max) < 0.0001,
      slug,
    );
    const head = rig.getObjectByName("Face")!,
      arm = rig.getObjectByName("ShoulderR")!;
    assert.equal(head.rotation.x, 0);
    motion.update(1, 60, 0.25);
    motion.update(3, 60, 0.25);
    assert.ok(head.rotation.y > 0, slug);
    assert.equal(arm.rotation.z > 1, motion.greeting === "Wave", slug);
    motion.update(4, 8, 0.25);
    assert.equal(arm.rotation.z, 0);
    assert.equal(head.rotation.y, 0);
    assert.equal(source.getObjectByName("Face")!.rotation.y, 0);
  }
});
