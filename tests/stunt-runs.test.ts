import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { inRun } from "../src/surf/polar";
import { avoidCaldera, flybyPhase } from "../src/surf/stuntArt";
import { caldera, stuntRun, stuntSites, monster } from "../src/surf/stuntRuns";
import { newRide, surface, step } from "../src/surf/ride";
import { mapBarrel } from "../src/surf/mapBarrel";
import { ShaderMaterial, Vector3 } from "three";
import { giantWave } from "../src/surf/oceanRegions";
const dt = 1 / 60,
  unit = 0.32;
const sea = () => 1;
const ocean = () =>
  new ShaderMaterial({
    uniforms: { t: { value: 0 }, storm: { value: new Vector3(0, 0, 1) } },
  });
test("stunt sites and their exits clear the atlas and existing ramps", () => {
  const islands = surfIslands(
    mapIslands(JSON.parse(readFileSync("public/world.json", "utf8"))),
  );
  for (const p of stuntSites)
    for (let z = p.z; z <= p.z + 33; z++) {
      assert.ok(!inRun(p.x, z, 3), p.name);
      assert.ok(
        !islands.some((i) => Math.hypot(i.x - p.x, i.z - z) < i.outer + 6),
        p.name,
      );
    }
});
for (const p of stuntSites)
  test(p.name + " has a playable line and ends without repeating", () => {
    const r = newRide(p.x / unit, p.z / unit, 0),
      s = stuntRun();
    const barrel = mapBarrel(ocean(), sea, unit, 0.235, 40);
    s.start(p.id);
    let success = false,
      last = 0;
    for (let frame = 0; frame < 1020; frame++) {
      const event = s.tick(
        r,
        r.x * unit,
        r.z * unit,
        dt,
        true,
        true,
        false,
        true,
        barrel.state.cover,
      );
      if (event !== "carry")
        step(r, dt, true, 0, false, false, (x, z, t) => {
          const wave = surface(x, z, t);
          for (const k of ["height", "dx", "dz", "heightRate"] as const)
            wave[k] *= 0.235 / unit;
          return wave;
        });
      barrel.update(r, false, s.tube);
      if (s.hint?.includes(" · ")) {
        success = true;
        last = r.elapsed;
      }
      if (!s.site) break;
    }
    assert.ok(success, p.name + " failed at " + s.along + " in " + r.elapsed);
    assert.ok(last > 0 && !s.site, p.name);
    s.tick(r, 0, 0, dt, true, true, false, true, 0);
    assert.equal(s.site, undefined);
  });
test("missing the first curl never awards a double barrel", () => {
  const s = stuntRun(),
    p = stuntSites.find((p) => p.kind === "double")!,
    r = newRide(0, 0, 0);
  s.start(p.id);
  for (let i = 0; i < 500; i++) {
    r.elapsed += dt;
    s.tick(r, p.x, p.z + i / 20, dt, true, true, false, true, i > 300 ? 1 : 0);
  }
  assert.equal(s.hint, "Run missed");
});
test("the Titan ridge has analytic contact slopes and a local boundary", () => {
  const x = monster.x / unit,
    z = (monster.z + 2) / unit,
    h = 0.0001;
  const a = giantWave(x, z, 0.5)!;
  assert.ok(a.height > 10);
  assert.ok(
    Math.abs(
      a.dz -
        (giantWave(x, z + h, 0.5)!.height - giantWave(x, z - h, 0.5)!.height) /
          (2 * h),
    ) < 1e-5,
  );
  assert.equal(giantWave(x + 60, z, 0.5), undefined);
});

test("surfing into Skyhook lifts gradually and releasing Jump controls the drop", () => {
  const p = stuntSites.find((p) => p.kind === "heli")!,
    r = newRide(p.x / unit, p.z / unit, 0),
    s = stuntRun();
  const tick = (pop = false) =>
    s.tick(r, r.x * unit, r.z * unit, dt, true, true, pop, false, 0);
  assert.equal(tick(), "carry");
  assert.equal(r.air, 0);
  for (let i = 0; i < 98; i++) tick();
  assert.ok(s.carrying && r.air > 11);
  assert.equal(tick(true), "air");
  assert.ok(r.vertical < 0 && !s.carrying);
});
test("manual flyby waits for actual player input and abandoning it restores the camera", () => {
  const p = stuntSites.find((p) => p.kind === "plane")!,
    r = newRide(p.x / unit, p.z / unit, 0),
    s = stuntRun();
  s.start(p.id);
  r.elapsed = 2;
  s.tick(r, p.x, p.z + 7, dt, true, true, false, false, 0);
  assert.equal(r.air, 0);
  assert.equal(s.flight, -1);
  s.tick(r, p.x + 12, p.z + 7, dt, true, true, false, false, 0);
  assert.equal(s.mix, 0);
  assert.equal(s.slow, 0);
  assert.equal(s.site, undefined);
});

test("Caldera remains solid outside the timed run and leaves the channel clear", () => {
  const r = newRide((caldera.x - 4) / unit, caldera.z / unit, Math.PI / 2);
  avoidCaldera(r, unit);
  assert.ok(Math.abs(caldera.x - r.x * unit - caldera.radius) < 1e-6);
  assert.ok(Math.sin(r.heading) < 0);
  const free = newRide((caldera.x - 7.1) / unit, caldera.z / unit, 0);
  const before = { ...free };
  avoidCaldera(free, unit);
  assert.deepEqual(free, before);
});
test("the plane keeps moving and crosses above early and late jumps", () => {
  for (const launch of [1, 2, 5]) {
    const start = flybyPhase(launch, -1);
    assert.ok(start > flybyPhase(0, -1));
    assert.equal(start, flybyPhase(launch, 0));
    assert.equal(flybyPhase(launch + 1.02, 1.02), 0);
  }
});
