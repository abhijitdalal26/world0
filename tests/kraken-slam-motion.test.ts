import assert from "node:assert/strict";
import test from "node:test";
import { Vector4, Mesh } from "three";
import { poseSlam, slamImpact } from "../src/surf/slamMotion";
import { armSample } from "../src/surf/krakenPath";
import { krakenArms } from "../src/surf/krakenArms";

test("paired strikes touch the splash origins on release and recover tip last", () => {
  for (const side of [-1, 1]) {
    const arm = side < 0 ? 3 : 4;
    function pose(age: number, u = 0.72) {
      const p = armSample(arm, u, 6 + age, new Vector4());
      poseSlam(p, side, u, age);
      return p;
    }
    assert.ok(pose(-0.48).y > 8);
    const contact = pose(0),
      anchor = slamImpact(side);
    assert.ok(Math.hypot(contact.x - anchor.x, contact.z - anchor.z) < 0.001);
    assert.ok(Math.abs(contact.y) < contact.w);
    assert.ok(pose(-0.08).y > 1.5 && pose(0.09).y < -0.6);
    assert.ok(pose(0, 1).y > 1 && pose(0.19, 1).y < -1);
    assert.ok(pose(0.72).y > 1 && pose(0.72, 1).y < 0);
    assert.deepEqual(pose(1.7), armSample(arm, 0.72, 7.7, new Vector4()));
    for (let frame = -108; frame <= 102; frame++) {
      const high = pose(frame / 60, 0.42);
      assert.ok(high.y - high.w > 2.3);
    }
  }
});

test("a slam changes both striking meshes while all three gold decks remain identical", () => {
  const arms = krakenArms(armSample, true);
  const mesh = arms.group.children.find(
    (o) => o instanceof Mesh && o.geometry.type === "BufferGeometry",
  ) as Mesh;
  const vertices = mesh.geometry.attributes.position.array;
  const stride = vertices.length / 8;
  arms.update(6, false, 0);
  const rest = vertices.slice();
  arms.update(6, false, 0, -1, 0, "slam");
  assert.deepEqual(vertices.slice(0, stride * 3), rest.slice(0, stride * 3));
  for (const i of [3, 4])
    assert.notDeepEqual(
      vertices.slice(i * stride, (i + 1) * stride),
      rest.slice(i * stride, (i + 1) * stride),
    );
  assert.ok(vertices.every(Number.isFinite));
  assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite));
});
