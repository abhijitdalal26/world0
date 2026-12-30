import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { Group } from "three";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { airCourses, airCourseName } from "../src/surf/airCourses";
import { coastCourses, coastRoutes } from "../src/surf/coastCourses";
import { buoyStart } from "../src/surf/slalom";
import { dolphins, dolphinStart } from "../src/surf/dolphins";
import { kickers, inRun } from "../src/surf/polar";
import { riderScale as unit } from "../src/surf/mapWater";
import { newRide, step, surface } from "../src/surf/ride";
import { slide } from "../src/surf/iceRamps";
import { waveTricks, transferCrest } from "../src/surf/waveTricks";
const sea = () => 0;

test("regional routes stay offshore with unobstructed approaches and exits", () => {
  const islands = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
  for (const c of [
    ...coastRoutes,
    {
      ...buoyStart,
      length: 24,
      point: (d: number) => ({ x: buoyStart.x, z: buoyStart.z + d }),
    },
    {
      ...dolphinStart,
      length: 32,
      bend: 0,
      point: (d: number) => ({ x: dolphinStart.x + d, z: dolphinStart.z }),
    },
  ]) {
    for (let d = -9; d <= c.length + 7; d += 0.5) {
      const { x, z } = c.point(d);
      assert.ok(!inRun(x, z, 1), c.name);
      const land = islands.find(
        (i) => Math.hypot(x - i.x, z - i.z) < i.outer + (c.name === buoyStart.name ? 3.2 : 1.6),
      );
      assert.ok(!land, c.name + " " + land?.company.name + " " + d);
    }
  }
});

test("arches and carving trails work both ways and reject missed gates", () => {
  for (const r of coastRoutes)
    for (const reverse of [false, true])
      for (const miss of [false, true]) {
        const c = coastCourses(new Group(), sea);
        let wins = 0;
        for (let i = -4; i < r.length + 4; i++) {
          const p = r.point(
            reverse ? r.length - i : i,
            miss && i === 0 ? 3 : 0,
          );
          if (c.update(p.x, p.z, 10, (i + 4) / 3, true)) wins++;
        }
        assert.equal(wins, miss ? 0 : 1, r.name);
      }
});

test("dolphins reward a full eastward run once and drop a broken line", () => {
  for (const miss of [false, true]) {
    const pod = dolphins(new Group(), () => 1, sea);
    const ride = newRide(0, 0, Math.PI / 2);
    ride.speed = 10;
    let rewards = 0;
    for (let i = 0; i < 650; i++) {
      ride.elapsed = i / 60;
      ride.x = dolphinStart.x / unit + ride.elapsed * 10;
      ride.z = (dolphinStart.z + (miss && i === 240 ? 5 : 0)) / unit;
      pod.update(ride, false);
      if (pod.reward) rewards++;
    }
    assert.equal(rewards, miss ? 0 : 1);
  }
});

for (const ramp of kickers.filter((a) => airCourseName(a))) {
  test(
    ramp.name + " can hit its " + airCourseName(ramp) + " at cruising speed",
    () => {
      const course = airCourses(new Group());
      const ride = newRide(
        (ramp.x - ramp.dx * (ramp.length + 0.5)) / unit,
        (ramp.z - ramp.dz * (ramp.length + 0.5)) / unit,
        Math.atan2(ramp.dx, ramp.dz),
      );
      const flat = () => ({
        ...surface(0, 0, 0),
        height: 0,
        dx: 0,
        dz: 0,
        heightRate: 0,
        crest: 0,
        faceDrive: 0,
      });
      ride.speed = 11;
      let rewards = 0;
      for (let i = 0; i < 360; i++) {
        const x = ride.x * unit,
          z = ride.z * unit,
          grounded = !ride.air;
        step(ride, 1 / 60, true, 0, false, false, flat);
        if (slide(ride, x, z, 0, grounded) && ride.vertical > 0)
          course.launch(ramp);
        if (course.update(ride, true, sea)) rewards++;
      }
      assert.equal(rewards, 1);
    },
  );
}

test("foam climbs require a carve before driving straight up the broken lip", () => {
  const r = newRide(0, 0, 0),
    trick = waveTricks();
  r.speed = 9;
  r.lean = 0.7;
  trick.update(
    r,
    true,
    false,
    false,
    () => ({ ...surface(0, 0, 0), crest: 0 }),
    () => 1,
  );
  r.elapsed = 0.4;
  r.lean = 0;
  trick.update(
    r,
    true,
    false,
    false,
    () => ({ ...surface(0, 0, 0), height: 1, crest: 0.9, heightRate: 1 }),
    () => 1,
  );
  assert.equal(trick.move, "Foam climb");
  assert.ok(r.speed > 9 && !r.air);
  assert.ok(trick.floatPose(0.7) > 0.9);
});
test("wave transfers distinguish adjacent peaks from troughs", () => {
  const r = newRide(0, 13, 0);
  assert.equal(transferCrest(r), 0);
  r.z = 30;
  assert.equal(transferCrest(r), undefined);
  r.z = 57;
  assert.equal(transferCrest(r), 1);
});
