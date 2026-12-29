import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapBounds } from "../src/navigation";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { icebergs } from "../src/surf/icebergs";
import { aerials } from "../src/surf/aerials";
import { kickers, rampStarts } from "../src/surf/polar";
import { iceSurface, rampAt, slide } from "../src/surf/iceRamps";
import { newRide, step } from "../src/surf/ride";
import { riderScale as unit } from "../src/surf/mapWater";

function run(x: number, z: number, heading: number, lipHeight: number) {
  const r = newRide(x / unit, z / unit, heading);
  let launches = 0,
    landings = 0,
    airTicks = 0;
  for (let i = 0; i < 2400 && landings < 1; i++) {
    const x = r.x * unit,
      z = r.z * unit,
      grounded = !r.air;
    const event = step(r, 1 / 60, true, 0, false, false);
    if (slide(r, x, z, 0, grounded)) {
      launches++;
      assert.ok(Math.abs(r.air * unit - lipHeight) < 1e-6);
      assert.ok(r.vertical > 6);
    }
    if (event?.kind === "landing") landings++;
    if (r.air) airTicks++;
  }
  assert.equal(launches, 1);
  assert.equal(landings, 1);
  return airTicks / 60;
}

test("each isolated jump has a clear run-up and landing", () => {
  const ocean = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
  const ice = icebergs(ocean);
  const bounds = mapBounds(ocean);
  for (const a of kickers) {
    assert.ok(a.run - a.length >= 34);
    for (const b of kickers)
      if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 70);
    for (let d = -a.run; d <= 14; d += 0.25) {
      const x = a.x + d * a.dx,
        z = a.z + d * a.dz;
      assert.ok(
        x >= bounds.minX - 5 &&
          x <= bounds.maxX + 5 &&
          z >= bounds.minZ - 5 &&
          z <= bounds.maxZ + 5,
        a.id,
      );
      assert.ok(ice.clearance(x, z) > a.width / 2 + 1, a.id);
      for (const i of ocean)
        assert.ok(
          Math.hypot(x - i.x, z - i.z) - i.outer > a.width / 2 + 1,
          i.company.id,
        );
    }
  }
});
test("each separate start leads to one automatic jump with forward held", () => {
  for (const s of rampStarts) {
    const deck = kickers.find((a) => a.id === s.id)!;
    assert.ok(
      run(s.x, s.z, s.heading, deck.height) > (s.id === "west-ice" ? 1.7 : 1.2),
      s.id,
    );
  }
});
test("each deck rises continuously to the lip, with a solid back and open water beside it", () => {
  for (const a of kickers) {
    assert.equal(iceSurface(a.x, a.z, 0)?.y, a.height);
    assert.ok(iceSurface(a.x - a.dx, a.z - a.dz, 0)!.y < a.height);
    const side = a.width / 2 + 0.5;
    assert.equal(
      iceSurface(a.x + a.dz * side, a.z - a.dx * side, 0),
      undefined,
    );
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

type Ramp = (typeof kickers)[number];

function crossLip(a: Ramp, speed: number, angle = 0) {
  const r = newRide(
    (a.x + 0.02 * a.dx) / unit,
    (a.z + 0.02 * a.dz) / unit,
    Math.atan2(a.dx, a.dz) + angle,
  );
  r.speed = speed;
  assert.ok(slide(r, a.x - 0.02 * a.dx, a.z - 0.02 * a.dz, 0, true), a.id);
  return r;
}

test("each ramp accepts a straight approach and gives automatic tricks time to finish", () => {
  assert.equal(new Set(kickers.map((a) => a.style)).size, 6);
  for (const a of kickers) {
    const start = rampStarts.find((s) => s.id === a.id)!;
    const x = start.x + (a.run - a.length - 6) * a.dx;
    const z = start.z + (a.run - a.length - 6) * a.dz;
    assert.equal(rampAt(x, z, 10), a);
    assert.equal(rampAt(x, z), undefined);
    const fast = crossLip(a, 17);
    assert.ok(fast.vertical > crossLip(a, 6).vertical);
    assert.ok(fast.vertical > crossLip(a, 17, 0.65).vertical);
    const trick = aerials(() => 0);
    trick.update(fast, () => ({ height: 0 }), undefined, true);
    assert.ok(trick.move, a.id);
    const time =
      (fast.vertical + Math.sqrt(fast.vertical ** 2 + 20 * fast.air)) / 10;
    assert.ok(time < 4);
    assert.ok(time * fast.speed * unit <= 13.01);
    if (a.style === "rocket") assert.ok(time > 2.5);
    if (a.style === "neon") assert.ok(crossLip(a, 9).speed > 9);
  }
});

test("dropping off a side gives no free launch and descending onto a deck catches the board", () => {
  for (const a of kickers) {
    const x = a.x - a.dx * 0.5,
      z = a.z - a.dz * 0.5;
    const edge = a.width / 2;
    const r = newRide(x / unit, z / unit, Math.atan2(a.dx, a.dz));
    r.air = 0.25;
    r.vertical = -2;
    assert.equal(slide(r, x - a.dx * 0.03, z - a.dz * 0.03, 0, false), false);
    assert.equal(r.air, 0);
    r.x = (x + a.dz * (edge + 0.03)) / unit;
    r.z = (z - a.dx * (edge + 0.03)) / unit;
    assert.ok(
      slide(r, x + a.dz * (edge - 0.03), z - a.dx * (edge - 0.03), 0, true),
    );
    assert.ok(r.air > 0);
    assert.equal(r.vertical, 0);
    assert.equal(r.notice, 0);
  }
});

test("a low approach deflects at solid side walls while a high jump clears the lip", () => {
  for (const a of kickers) {
    const x = a.x - 0.25 * a.dx,
      z = a.z - 0.25 * a.dz;
    const edge = a.width / 2;
    const ox = x + (edge + 0.02) * a.dz,
      oz = z - (edge + 0.02) * a.dx;
    const r = newRide(
      (x + (edge - 0.02) * a.dz) / unit,
      (z - (edge - 0.02) * a.dx) / unit,
      Math.atan2(-a.dz, a.dx),
    );
    assert.equal(slide(r, ox, oz, 0, true), false);
    assert.equal(rampAt(r.x * unit, r.z * unit), undefined);
    assert.ok(Math.sin(r.heading) * a.dz - Math.cos(r.heading) * a.dx > 0);

    const high = newRide(
      (a.x - 0.02 * a.dx) / unit,
      (a.z - 0.02 * a.dz) / unit,
      Math.atan2(-a.dx, -a.dz),
    );
    high.air = (a.height + 0.15) / unit;
    high.vertical = -1;
    assert.equal(
      slide(high, a.x + 0.02 * a.dx, a.z + 0.02 * a.dz, 0, false),
      false,
    );
    assert.equal(rampAt(high.x * unit, high.z * unit), a);
    assert.equal(high.vertical, -1);
    assert.equal(high.air, (a.height + 0.15) / unit);
  }
});
