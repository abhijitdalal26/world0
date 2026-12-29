import test from "node:test";
import assert from "node:assert/strict";
import { kickers, snowline } from "../src/surf/polar";
import { iceSurface, slide } from "../src/surf/iceRamps";
import { newRide, step } from "../src/surf/ride";
import { riderScale as unit } from "../src/surf/mapWater";

function run(x: number, z: number, heading: number, count: number) {
  const r = newRide(x / unit, z / unit, heading);
  let launches = 0,
    landings = 0,
    airTicks = 0;
  for (let i = 0; i < 900 && landings < count; i++) {
    const x = r.x * unit,
      z = r.z * unit,
      grounded = !r.air;
    const event = step(r, 1 / 60, true, 0, false, false);
    if (slide(r, x, z, 0, grounded)) {
      launches++;
      assert.ok(r.air * unit > 0.75);
      assert.ok(r.vertical > 6);
    }
    if (event?.kind === "landing") landings++;
    if (r.air) airTicks++;
  }
  assert.equal(launches, count);
  assert.equal(landings, count);
  return airTicks / 60;
}

test("holding forward from Snowline chains two automatic ice jumps", () => {
  run(snowline.x, snowline.z, snowline.heading, 2);
});
test("the westbound glacier jump gives room for a full aerial", () => {
  assert.ok(run(-25, -434.05, -Math.PI / 2, 1) > 1.7);
});
test("ice rises continuously to the lip, with a solid back and open water beside it", () => {
  for (const a of kickers) {
    assert.equal(iceSurface(a.x, a.z, 0)?.y, a.height);
    assert.ok(iceSurface(a.x - a.dx, a.z - a.dz, 0)!.y < a.height);
    assert.equal(iceSurface(a.x + a.dz * 3, a.z - a.dx * 3, 0), undefined);
    const r = newRide(
      (a.x - 0.02 * a.dx) / unit,
      (a.z - 0.02 * a.dz) / unit,
      Math.atan2(-a.dx, -a.dz),
    );
    assert.equal(
      slide(r, a.x + 0.02 * a.dx, a.z + 0.02 * a.dz, 0, true),
      false,
    );
    assert.equal(r.air, 0);
    assert.ok(Math.sin(r.heading) * a.dx + Math.cos(r.heading) * a.dz > 0);
  }
});
