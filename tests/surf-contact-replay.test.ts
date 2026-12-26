import test from "node:test";
import assert from "node:assert/strict";
import {
  newRide,
  step,
  resolveIslandContact,
  resolveOuterSwell,
} from "../src/surf/ride";
const dt = 1 / 90;
const angularDistance = (a: number, b: number) =>
  Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
test("grazing the shoreline preserves travel down the line", () => {
  for (const direction of [-1, 1]) {
    const island = { x: 0, z: 0, r: 30 };
    // Starting on the starboard side of a long coast, approach at 7° inward.
    const r = newRide(31.1, -3, direction === 1 ? -0.12 : Math.PI + 0.12);
    r.speed = 14;
    // Mirror the approach along the shore.
    if (direction === -1) r.z = 3;
    let count = 0;
    for (let i = 0; i < 180; i++) {
      step(r, dt, true, 0, false, false);
      const preHeading = r.heading,
        preSpeed = r.speed;
      if (resolveIslandContact(r, island)) {
        count++;
        const d = Math.hypot(r.x, r.z);
        assert.ok(d >= island.r + 0.65);
        // Low inward component keeps tangent and the line of travel.
        assert.ok(r.speed > preSpeed * 0.88);
        assert.ok(angularDistance(preHeading, r.heading) < 0.36);
        assert.ok(direction * Math.cos(r.heading) > 0.8);
      }
      assert.ok(
        Number.isFinite(r.x) &&
          Number.isFinite(r.z) &&
          Number.isFinite(r.heading),
      );
      assert.ok(Math.hypot(r.x, r.z) >= island.r + 0.65);
    }
    assert.ok(
      count > 0,
      "actual controlled approach should hit the boundary at least once",
    );
    assert.ok(count < 6, "not trapped against the wall");
  }
});
test("outer-swell grazing approach redirects instead of reversing travel", () => {
  const boundary = 398.3;
  for (const direction of [-1, 1]) {
    const r = newRide(
      boundary - 0.4,
      0,
      direction === 1 ? 0.14 : Math.PI - 0.14,
    );
    r.speed = 15;
    let contacts = 0;
    for (let i = 0; i < 180; i++) {
      step(r, dt, true, 0, false, false);
      const prevHeading = r.heading,
        prevSpeed = r.speed;
      if (resolveOuterSwell(r, boundary)) {
        contacts++;
        assert.ok(r.speed > prevSpeed * 0.8);
        assert.ok(angularDistance(prevHeading, r.heading) < 0.65);
        assert.ok(direction * Math.cos(r.heading) > 0.75);
      }
      assert.ok(Math.hypot(r.x, r.z) <= boundary + 1e-6);
    }
    assert.ok(contacts > 0 && contacts < 8);
  }
});
