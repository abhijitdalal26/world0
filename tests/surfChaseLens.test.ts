import assert from "node:assert/strict";
import test from "node:test";
import { createChaseLens, neutralFov } from "../src/surf/chaseLens";

const options = { reduced: false, preview: false, reset: false, paused: false };
test("chase view eases toward a subtly wider lens as a ride reaches planing speed", () => {
  const lens = createChaseLens();
  assert.equal(lens(4, 16 / 9, 0, 1, options), neutralFov);
  let previous = neutralFov;
  for (let i = 0; i < 300; i++) {
    const next = lens(16, 16 / 9, 0, 1 / 60, options);
    assert.ok(next >= previous && next - previous <= 2 / 60 + 1e-12);
    previous = next;
  }
  assert.ok(previous > 57.45 && previous <= 57.5);
  for (let i = 0; i < 300; i++) previous = lens(16, 16 / 9, 1, 1 / 60, options);
  assert.ok(previous < 54.05);
});
test("steady locker, reduced-motion, portrait, pause and newly launched rides", () => {
  const lens = createChaseLens();
  for (let i = 0; i < 240; i++) lens(16, 16 / 9, 0, 1 / 60, options);
  const before = lens(16, 16 / 9, 0, 1 / 60, options);
  assert.equal(
    lens(2.2, 16 / 9, 0, 0.33, { ...options, paused: true }),
    before,
  );
  assert.equal(lens(16, 390 / 844, 0, 1, options), neutralFov);
  for (const key of ["reduced", "preview", "reset"] as const) {
    for (let i = 0; i < 240; i++) lens(16, 16 / 9, 0, 1 / 60, options);
    assert.equal(
      lens(16, 16 / 9, 0, 1, { ...options, [key]: true }),
      neutralFov,
    );
  }
});
test("lens settling is independent of display refresh rate", () => {
  const result = (hz: number) => {
    const lens = createChaseLens();
    for (let i = 0; i < 3 * hz; i++) lens(16, 16 / 9, 0, 1 / hz, options);
    return lens(16, 16 / 9, 0, 0, options);
  };
  assert.ok(Math.abs(result(30) - result(120)) < 0.025);
});
