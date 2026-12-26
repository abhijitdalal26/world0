import assert from "node:assert/strict";
import test from "node:test";
import { Scene } from "three";
import { createBarrel } from "../src/surf/barrel";

test("the approach, open shoulder and exit stay outside the barrel camera zone", () => {
  const islands = [
    { x: 10, z: 12, r: 25 },
    { x: 12, z: 64, r: 13 },
  ];
  const barrel = createBarrel(new Scene(), islands),
    site = barrel.site;
  const s = Math.sin(site.angle),
    c = Math.cos(site.angle);
  function point(along: number, side: number) {
    return {
      x: site.x + along * s + side * c,
      z: site.z + along * c - side * s,
    };
  }
  assert.equal(barrel.sample(barrel.approach.x, barrel.approach.z, 0).cover, 0);
  for (const [along, side, inside] of [
    [27, 0, 1],
    [27, 5, 0],
    [27, -6, 0],
    [64, 0, 0],
  ]) {
    const { x, z } = point(along, side);
    for (const time of [0, 5, 10])
      assert.equal(barrel.sample(x, z, time).cover, inside);
  }
  for (let along = -7; along < 77; along++) {
    const { x, z } = point(along, 0);
    for (const i of islands) assert.ok(Math.hypot(x - i.x, z - i.z) > i.r + 12);
  }
});
