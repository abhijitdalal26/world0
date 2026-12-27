import assert from "node:assert/strict";
import test from "node:test";
import type { Island } from "../src/layout";
import { shoreFraction, shoreHeight } from "../src/surf/mapRider";

test("a beach uses its original polygon, including its narrow side", () => {
  const island = {
    x: 23,
    z: -7,
    points: [
      [-4, -1],
      [4, -1],
      [4, 1],
      [-4, 1],
    ],
  } as Island;
  assert.equal(shoreFraction(island, 25, -7), 0.5);
  assert.equal(shoreFraction(island, 23, -6), 1);
  assert.ok(shoreFraction(island, 23, -5.9) > 1);
  assert.equal(shoreHeight(0.88), 0.38);
  assert.ok(Math.abs(shoreHeight(0.989) - 0.09) < 1e-9);
});
