import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { icebergs } from "../src/surf/icebergs";
import { kickers, iceStarts } from "../src/surf/polar";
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

test("each isolated ice jump has a clear run-up and landing", () => {
  const ocean = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
  const ice = icebergs(ocean);
  for (const a of kickers) {
    assert.ok(a.run - a.length >= 16);
    for (const b of kickers)
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 70);
    for (let d = -a.run; d <= 14; d += 0.25) {
      const x = a.x + d * a.dx,
        z = a.z + d * a.dz;
      assert.ok(ice.clearance(x, z) > a.width / 2 + 1);
      for (const i of ocean)
        assert.ok(
          Math.hypot(x - i.x, z - i.z) - i.outer > a.width / 2 + 1,
          i.company.id,
        );
    }
  }
});
test("each separate start leads to one automatic jump with forward held", () => {
  for (const s of iceStarts)
    assert.ok(run(s.x, s.z, s.heading, 1) > (s.id === "west-ice" ? 1.7 : 1.2));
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
