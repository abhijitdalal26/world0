import test from "node:test";
import assert from "node:assert/strict";
import { mobileResolution } from "../src/surf/mobileResolution";

test("mobile buffer limits pixels across rotations and never supersamples low DPI", () => {
  const r = mobileResolution();
  assert.equal(r.ratio(390, 844, 3), 1.5);
  assert.equal(r.ratio(844, 390, 1), 1);
  assert.ok(r.ratio(1200, 900, 2) ** 2 * 1200 * 900 <= 900001);
});
test("sustained slow frames lower quality, recovery needs stable headroom", () => {
  const r = mobileResolution();
  const ratio = () => r.ratio(390, 844, 3);
  for (let i = 0; i < 35; i++) assert.equal(r.sample(50), false);
  assert.equal(r.sample(1200), false);
  for (let i = 0; i < 36; i++) r.sample(50);
  assert.equal(ratio(), 1.25);
  for (let i = 0; i < 110; i++) r.sample(33);
  assert.equal(ratio(), 1.25);
  for (let i = 0; i < 564; i++) r.sample(16);
  assert.equal(ratio(), 1.25);
  assert.equal(r.sample(16), true);
  assert.equal(ratio(), 1.5);
});
