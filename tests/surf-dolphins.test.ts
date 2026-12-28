import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { dolphins } from "../src/surf/dolphins";
import { newRide } from "../src/surf/ride";
import { riderScale } from "../src/surf/mapWater";

test("dolphins launch in tandem, keep their bearing and splash once each", () => {
  const ride = newRide(0, 0, 0);
  ride.speed = 10;
  const pod = dolphins(
    new T.Group(),
    () => 1,
    () => 0,
  );
  const [first, second, spray] = pod.group.children as T.Mesh[];
  assert.equal(first.geometry, second.geometry);
  assert.ok(first.geometry.index!.count < 3000);
  let impacts = 0,
    crest = -1,
    launch = 0;
  for (let i = 0; i < 240; i++) {
    ride.elapsed = i / 60;
    ride.z = ride.elapsed * 10;
    if (i === 70) ride.heading = 1.9;
    if (pod.update(ride, false)) impacts++;
    if (i === 61) {
      assert.ok(first.visible && !second.visible);
      launch = first.position.x;
    }
    if (i === 96) {
      assert.ok(first.visible && second.visible && spray.visible);
      assert.equal(first.position.x, launch);
      assert.equal(first.rotation.y, 0);
      assert.ok(first.position.z > ride.z * riderScale);
    }
    if (first.visible) crest = Math.max(crest, first.position.y);
  }
  assert.ok(crest > 0.63);
  assert.equal(impacts, 2);
  assert.ok(!pod.group.visible);
});

test("reject an obstructed route, prefer the open side and clear on entering the den", () => {
  const ride = newRide(0, 0, 0);
  ride.speed = 9;
  ride.elapsed = 1;
  const shallow = dolphins(
    new T.Group(),
    (_, z) => (z > 2 ? 0 : 1),
    () => 0,
  );
  assert.equal(shallow.update(ride, false), false);
  assert.ok(!shallow.group.visible);
  const pod = dolphins(
    new T.Group(),
    (x) => (x < 0 ? 0 : 1),
    () => 0,
  );
  pod.update(ride, false);
  assert.ok(pod.group.visible);
  assert.ok(pod.group.children[0].position.x > 0);
  ride.elapsed = 1.2;
  assert.equal(pod.update(ride, true), false);
  assert.ok(!pod.group.visible);
  ride.elapsed = 2.5;
  assert.equal(pod.update(ride, false), false);
  assert.ok(!pod.group.visible);
  pod.reset();
  ride.elapsed = 0.2;
  pod.update(ride, false);
  assert.ok(!pod.group.visible);
});
