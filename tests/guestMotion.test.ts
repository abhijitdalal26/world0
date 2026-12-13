import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { guestFigure, guestMotion, animatedGuests } from "../src/guestMotion";
import { hosts } from "../src/people";
test("all visiting hosts have distinct routines and settle when zoomed out", async () => {
  const loader = new GLTFLoader(),
    labels = new Set<string>();
  assert.deepEqual(
    animatedGuests.toSorted(),
    hosts.map((h) => h.photo.split("/").pop()).sort(),
  );
  for (const slug of animatedGuests) {
    const { scene } = await loader.parseAsync(
      Uint8Array.from(readFileSync("public/models/figures/" + slug + ".glb"))
        .buffer,
      "",
    );
    const rig = guestFigure(scene, slug).clone();
    const head = rig.getObjectByName("Face")!,
      arm = rig.getObjectByName("ShoulderL")!;
    for (const side of [-1, 1]) {
      const motion = guestMotion(rig, slug, side);
      labels.add(motion.greeting);
      motion.update(0, 8, 0);
      motion.update(1, 60, 0.2);
      motion.greet(1);
      for (let n = 0; n <= 60; n++) {
        motion.update(1 + n / 10, 60, 0.2);
        if (n === 15) assert.ok(arm.rotation.x < -0.1, slug);
        if (n === 40) assert.ok(head.rotation.y * side > 0.33, slug);
      }
      motion.update(8, 8, 0);
      assert.ok(
        Math.abs(head.rotation.y) + Math.abs(arm.rotation.x) === 0,
        slug,
      );
    }
  }
  assert.equal(labels.size, 15);
});
