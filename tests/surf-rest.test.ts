import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { handWash } from "../src/surf/handWash";
import { surfer } from "../src/surf/riptide";
import { newRide } from "../src/surf/ride";
import { batchOutfit } from "../src/surf/rigBatch";
import { deckHeight } from "../src/surf/board";

function idleRig() {
  const draw = new Proxy({}, { get: () => () => {}, set: () => true });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => draw }) },
  });
  try {
    const model = surfer();
    model.mapOutfit();
    batchOutfit(model.root);
    const part = (name: string) => model.root.getObjectByName("rig:" + name)!;
    const r = newRide(0, 0, 0);
    function pose(sit: number, paddle: number, time: number) {
      r.elapsed = time;
      model.pose(r, false, 1 / 60, 0, 0);
      model.relax(sit, paddle, time);
      model.root.updateMatrixWorld();
    }
    return { part, model, pose };
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}
test("seated pelvis rests on the deck while the feet sway outside the rails", () => {
  const { part, pose } = idleRig();
  for (let i = 0; i < 250; i++) {
    pose(1, 0, i / 30);
    const seat = part("torso").position;
    assert.ok(Math.abs(seat.y - deckHeight(seat.z) - 0.155) < 0.01);
    for (const foot of ["front-foot", "rear-foot"]) {
      assert.ok(Math.abs(part(foot).position.x) > 0.42);
      assert.ok(part(foot).position.y < -0.2);
      assert.ok(part(foot + ":thigh").position.y > 0.08);
    }
    assert.ok(part("head").getWorldDirection(new T.Vector3()).z > 0.8);
  }
});
test("paddling alternates submerged hand pulls with an above-water recovery", () => {
  const { model, part, pose } = idleRig();
  for (let i = 0; i < 100; i++) {
    const phase = i / 100;
    pose(0, 1, phase * 1.64);
    for (const [index, hand] of model.hands.entries()) {
      const pull = (index === 0 ? -1 : 1) * Math.sin(phase * Math.PI * 2);
      const tip = new T.Vector3(0, -0.16, 0)
        .applyQuaternion(hand.quaternion)
        .add(hand.position);
      if (pull > 0.6) assert.ok(tip.y < -0.1 && Math.abs(tip.x) > 0.36);
      if (pull < -0.6) assert.ok(tip.y > 0.1);
      assert.ok(
        Math.abs(part(hand.name.slice(4) + ":upper").scale.y - 0.287) < 0.001,
      );
      assert.ok(
        Math.abs(part(hand.name.slice(4) + ":fore").scale.y - 0.287) < 0.001,
      );
    }
    assert.ok(part("head").getWorldDirection(new T.Vector3()).z > 0.9);
    for (const foot of ["front-foot", "rear-foot"]) {
      assert.ok(part(foot).position.z < -0.93);
      assert.ok(part(foot + ":thigh").position.y > 0.16);
      assert.ok(Math.abs(part(foot + ":calf").scale.y - 0.409) < 0.001);
    }
  }
});
test("moving from the seated straddle to the paddle clears the rails without stretching joints", () => {
  const { part, pose } = idleRig();
  for (let i = 0; i <= 60; i++) {
    const mix = i / 60;
    pose(1 - mix, mix, mix);
    for (const foot of ["front-foot", "rear-foot"]) {
      const boot = part(foot).position;
      assert.ok(Math.abs(boot.x) > 0.4 || boot.y > deckHeight(boot.z));
      assert.ok(Math.abs(part(foot + ":thigh").scale.y - 0.405) < 0.001);
      assert.ok(Math.abs(part(foot + ":calf").scale.y - 0.409) < 0.001);
    }
  }
});
test("hand ripples follow individual entries and stop after standing up", () => {
  const { model, pose } = idleRig();
  const parent = new T.Group(),
    wash = handWash(parent);
  model.root.scale.setScalar(0.32);
  let splashes = 0;
  for (let i = 0; i < 200; i++) {
    const t = i / 60;
    pose(0, 1, t);
    if (wash(t, model.root, model.hands, () => 0, 1)) splashes++;
  }
  assert.ok(splashes >= 4 && splashes <= 6, String(splashes));
  wash(4, model.root, model.hands, () => 0, 0);
  assert.equal(parent.children[0].visible, false);
});
