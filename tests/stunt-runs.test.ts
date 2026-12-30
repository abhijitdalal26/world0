import { rideHistory } from "../src/surf/stuntMotion";
import { mapCamera } from "../src/surf/mapCamera";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { mapIslands } from "../src/layout";
import { surfIslands } from "../src/surf/channels";
import { inRun } from "../src/surf/polar";
import { avoidCaldera, flybyPhase } from "../src/surf/stuntArt";
import {
  caldera,
  stuntRun,
  stuntSites,
  stuntApproach,
  skyhook,
  monster,
  lips,
  wing,
} from "../src/surf/stuntRuns";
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
    const events = new Set<string>();
    let launches = 0,
      peak = 0;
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
      if (event === "air") launches++;
      if (event === "deploy") events.add("deployed");
      if (s.grinding) events.add("wing");
      if (s.armHeight > 0.4) events.add("arm");
      if (s.inverted > 0.42 && s.inverted < 0.58) events.add("loop");
      peak = Math.max(peak, r.air);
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
    assert.equal(s.grade, "");
    assert.equal(launches, p.kind === "plane" || p.kind === "rebound" ? 2 : 1);
    if (p.kind === "plane") assert.ok(events.has("wing"));
    if (p.kind === "escape") assert.ok(events.has("arm"));
    if (p.kind === "heli") assert.ok(peak > 40 && events.has("deployed"));
    if (p.kind === "double") assert.ok(events.has("loop"));
    if (p.kind === "monster") assert.ok(peak > 14);
    if (p.kind === "lava") assert.ok(peak > 8);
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

test("landing quality depends on line, rotation and contact, with a single boost", () => {
  const p = stuntSites.find((p) => p.kind === "neon")!;
  function land(x: number, error: number) {
    const s = stuntRun(),
      r = newRide(0, 0, 0);
    s.start(p.id);
    const tick = () =>
      s.tick(r, p.x + x, p.z + 7, dt, true, true, false, true, 0);
    assert.equal(tick(), "air");
    r.elapsed = 1;
    r.touchError = error;
    tick();
    assert.equal(s.grade, "");
    r.air = 0;
    tick();
    const speed = r.speed;
    tick();
    assert.equal(r.speed, speed);
    return { speed, grade: s.grade };
  }
  const perfect = land(0, 0),
    clean = land(1, 0),
    messy = land(0, 0.8);
  assert.deepEqual(
    [perfect.grade, clean.grade, messy.grade, land(4, 0).grade],
    ["Perfect", "Clean", "Messy", "Wipeout"],
  );
  assert.ok(perfect.speed > clean.speed && clean.speed > messy.speed);
});
test("avoiding the wing does not award a grind or a second boost", () => {
  const p = stuntSites.find((p) => p.kind === "plane")!,
    s = stuntRun(),
    r = newRide(0, 0, 0);
  s.start(p.id);
  const tick = () =>
    s.tick(r, p.x + 2, p.z + 7, dt, true, true, false, true, 0);
  tick();
  r.elapsed = 1;
  tick();
  assert.ok(!s.grinding);
  r.elapsed = 1.6;
  assert.notEqual(tick(), "air");
  r.air = 0;
  tick();
  assert.equal(s.grade, "Wipeout");
});
test("manual jump gets the lift once and repeat runs change the launch", () => {
  const p = stuntSites.find((p) => p.kind === "lava")!,
    s = stuntRun(),
    r = newRide(0, 0, 0);
  s.start(p.id);
  const first = s.variant;
  const tick = () => s.tick(r, p.x, p.z + 13, dt, true, true, false, false, 0);
  tick();
  assert.equal(r.air, 0);
  r.air = 0.23;
  r.vertical = 6;
  assert.equal(tick(), "air");
  assert.ok(r.vertical > 14);
  assert.equal(tick(), undefined);
  s.start(p.id);
  assert.notEqual(first, s.variant);
});
test("launch shelves match the moving surface position, normal and velocity", () => {
  for (const p of stuntSites.filter((p) =>
    ["neon", "plane", "lava"].includes(p.kind),
  )) {
    const h = 0.0001,
      x = (p.x + 0.34) / unit,
      z = (p.z + lips[p.kind]) / unit,
      t = 1.27;
    const w = giantWave(x, z, t)!;
    assert.ok(w.height > 1);
    const level = (dx: number, dz: number, dt: number) =>
      giantWave(x + dx, z + dz, t + dt)!.height;
    for (const [a, b, c, expected] of [
      [h, 0, 0, w.dx],
      [0, h, 0, w.dz],
      [0, 0, h, w.rate],
    ]) {
      assert.ok(
        Math.abs((level(a, b, c) - level(-a, -b, -c)) / (2 * h) - expected) <
          1e-5,
      );
    }
    assert.equal(giantWave(x + 7 / unit, z, t), undefined);
  }
});
test("ribbon duration is the same at 24, 60 and 120 fps and clears on restart", () => {
  for (const fps of [24, 60, 120]) {
    const line = rideHistory(42, 0.64);
    for (let i = 0; i <= fps; i++) line.sample(i / fps, 0, 1, (5 * i) / fps);
    assert.ok(Math.abs(line.at(42).z - 1.8) < 0.08);
    assert.equal(line.at(0).z, 5);
    line.sample(0.01, 2, 4, 6);
    assert.deepEqual(line.at(42).toArray(), [2, 4, 6]);
  }
});
test("an early missed intercept cannot turn into a late wing grind", () => {
  const p = stuntSites.find((p) => p.kind === "plane")!,
    s = stuntRun(),
    r = newRide(0, 0, 0);
  s.start(p.id);
  const tick = (x: number) =>
    s.tick(r, p.x + x, p.z + 7, dt, true, true, false, true, 0);
  tick(0);
  r.elapsed = wing.catch + 0.01;
  tick(1.21);
  r.elapsed = 1.04;
  tick(0);
  assert.equal(s.grinding, false);
  r.elapsed = 1.4;
  assert.notEqual(tick(0), "air");
});
test("chase cameras track the board on a crest, in flight and through impact", () => {
  for (const aspect of [390 / 844, 844 / 390, 16 / 9]) {
    const lens = mapCamera();
    for (const p of stuntSites) {
      const r = newRide(p.x / unit, p.z / unit, 0),
        s = stuntRun();
      const barrel = mapBarrel(ocean(), sea, unit, 0.235, 40);
      s.start(p.id);
      const sample = (x: number, z: number, t: number) => {
        const w = surface(x, z, t);
        for (const key of ["height", "dx", "dz", "heightRate"] as const)
          w[key] *= 0.235 / unit;
        return w;
      };
      let lastFov = 0;
      for (let i = 0; i < 870; i++) {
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
        if (event !== "carry") step(r, dt, true, 0, false, false, sample);
        barrel.update(r, false, s.tube);
        if (!s.site) break;
        const x = r.x * unit,
          z = r.z * unit,
          air = r.air * unit;
        const waterline = (a: number, b: number) =>
          unit * sample(a / unit, b / unit, r.elapsed).height;
        const height = air + waterline(x, z) + s.armHeight;
        lens.follow(
          {
            x,
            z,
            height,
            heading: r.heading,
            speed: r.speed,
            lean: 0,
            wet: true,
            size: unit,
            encounter: false,
            air,
            compression: r.compression,
            cover: barrel.state.cover,
            boosting: false,
            stunt: p.kind,
            stuntAge: s.time,
            stuntAlong: s.along,
            stuntFlight: s.flight,
            stuntHit: s.impact,
            stuntLoad: s.load,
            stuntStrike: s.strike,
            stuntMix: s.mix,
            stuntVariant: s.variant,
            vertical: r.vertical * unit,
            waterline,
          },
          aspect,
          dt,
          i === 0,
          false,
          [],
        );
        const board = new Vector3(x, height, z).project(lens.camera);
        assert.ok(
          Math.abs(board.x) < 0.88 && Math.abs(board.y) < 0.91 && board.z < 1,
          p.name + " at " + i + " " + board.toArray(),
        );
        if (i > 0)
          assert.ok(
            Math.abs(lens.camera.fov - lastFov) < 3,
            p.name + " lens jump " + i,
          );
        lastFov = lens.camera.fov;
      }
    }
    lens.dispose();
  }
});
test("a missed aerial still falls and only enters recovery on impact", () => {
  const p = stuntSites.find((p) => p.kind === "neon")!,
    s = stuntRun(),
    r = newRide(0, 0, 0);
  s.start(p.id);
  const tick = () =>
    s.tick(r, p.x + 6, p.z + 10, dt, true, true, false, true, 0);
  r.air = 3;
  r.vertical = -2;
  tick();
  assert.equal(r.recovery, 0);
  assert.equal(s.hint, "Brace for impact");
  for (let i = 0; i < 90 && r.air; i++) {
    step(r, dt, true, 0, false, false, surface);
    tick();
  }
  assert.equal(r.air, 0);
  assert.equal(s.grade, "Wipeout");
  assert.ok(r.recovery > 0);
});
test("Titan's crest stays in reach on late open-water approaches", () => {
  const x = monster.x / unit,
    z = (monster.z + lips.monster) / unit;
  for (let t = 0; t < 150; t += 0.37) {
    const w = giantWave(x, z, t)!;
    assert.ok(w.height > 5);
    const d = 0.00001;
    const rate =
      (giantWave(x, z, t + d)!.height - giantWave(x, z, t - d)!.height) /
      (2 * d);
    assert.ok(Math.abs(rate - w.rate) < 1e-5);
  }
});
test("wind-up depends on time until the lip and never leaks into free riding", () => {
  const p = stuntSites.find((p) => p.kind === "plane")!,
    s = stuntRun(),
    r = newRide(0, 0, 0);
  s.start(p.id);
  const tick = (distance: number) =>
    s.tick(
      r,
      p.x,
      p.z + lips.plane + 0.32 * s.variant - distance,
      dt,
      true,
      true,
      false,
      true,
      0,
    );
  r.speed = 5;
  tick(0.56);
  const slow = s.load;
  r.speed = 10;
  tick(1.12);
  assert.ok(slow > 0.1 && Math.abs(slow - s.load) < 1e-6);
  s.reset();
  assert.equal(s.load, 0);
});
test("a charged release on a falling Titan crest launches on the input tick", () => {
  const r = newRide(0, 0, 0),
    s = stuntRun();
  s.start(monster.id);
  const z = monster.z + lips.monster + 0.32 * s.variant;
  r.speed = 14;
  r.charge = 1;
  r.elapsed = 2.4;
  s.tick(r, monster.x, z, dt, true, true, false, false, 0);
  assert.equal(s.hint, "Release Jump");
  const event = s.tick(r, monster.x, z + 0.72, dt, true, true, true, false, 0);
  assert.equal(event, "air");
  assert.ok(r.air > 0 && r.vertical > 17);
  assert.equal(r.charge, 0);
  assert.equal(s.load, 0);
  r.elapsed += dt;
  assert.equal(
    s.tick(r, monster.x, z + 0.79, dt, true, true, false, false, 0),
    undefined,
  );
});

test("every stunt starts from open water without a menu selection", () => {
  for (const p of stuntSites) {
    const s = stuntRun();
    const r = newRide(p.x / unit, (p.z - 1) / unit, 0);
    r.elapsed = 84;
    r.speed = 11;
    s.tick(r, p.x, p.z - 1, dt, true, true, false, true, 0);
    assert.equal(s.site?.id, p.id, p.name);
    assert.equal(s.time, 0);
  }
});

test("Crest Ring checks lateral and vertical clearance and waits for touchdown", () => {
  const p = stuntSites.find((p) => p.kind === "ring")!;
  for (const [offset, height, pass] of [
    [0, 3, true],
    [2, 3, false],
    [0, 0.6, false],
    [0, 5.6, false],
  ] as const) {
    const r = newRide(0, 0, 0),
      s = stuntRun();
    s.start(p.id);
    const go = (d: number) =>
      s.tick(r, p.x + offset, p.z + d, dt, true, true, false, true, 0);
    assert.equal(go(8.5), "air");
    r.air = height / unit;
    r.elapsed = 1;
    go(11.85);
    go(12.35);
    assert.equal(s.threaded, pass);
    assert.equal(s.grade, "");
    r.elapsed = 2.7;
    r.air = 0;
    go(18);
    assert.equal(s.grade, pass ? "Perfect" : "Wipeout");
  }
});

test("a charged manual release can clear Crest Ring in different ocean phases", () => {
  const p = stuntSites.find((p) => p.kind === "ring")!;
  for (const fps of [30, 60, 120])
    for (const phase of [0, 5, 11, 19, 37, 68, 112]) {
      const r = newRide(p.x / unit, p.z / unit, 0),
        s = stuntRun();
      r.elapsed = phase;
      r.speed = 9;
      const sample = (x: number, z: number, t: number) => {
        const w = surface(x, z, t);
        for (const k of ["height", "dx", "dz", "heightRate"] as const)
          w[k] *= 0.235 / unit;
        return w;
      };
      for (let i = 0; i < fps * 8 && !s.grade; i++) {
        const pop = r.z * unit - p.z >= 8 && s.flight < 0;
        if (pop) r.charge = 0.48;
        s.tick(
          r,
          r.x * unit,
          r.z * unit,
          1 / fps,
          true,
          true,
          pop,
          false,
          0,
          sample(r.x, r.z, r.elapsed).height * unit,
        );
        step(r, 1 / fps, true, 0, false, false, sample);
      }
      assert.ok(
        s.threaded && s.grade === "Perfect",
        fps + "fps at " + phase + "s " + s.grade,
      );
    }
});

test("free surfers can line up after the marker and leave the approach without a wipeout", () => {
  const p = stuntSites.find((p) => p.kind === "ring")!;
  const r = newRide(0, 0, 0),
    s = stuntRun();
  const travel = (z: number, x = 0) =>
    s.tick(r, p.x + x, p.z + z, dt, true, true, false, true, 0);
  travel(5);
  assert.equal(s.site?.id, p.id);
  travel(6, 3.4);
  assert.equal(s.hint, undefined);
  assert.equal(r.recovery, 0);
  travel(7);
  assert.equal(travel(8.35), "air");
  assert.ok(r.vertical > 0);
});

test("Crest Ring never launches a surfer arriving from behind or past the wave", () => {
  const p = stuntSites.find((p) => p.kind === "ring")!;
  const r = newRide(0, 0, Math.PI),
    s = stuntRun();
  s.tick(r, p.x, p.z + 4, dt, true, true, false, true, 0);
  assert.equal(s.site, undefined);
  r.heading = 0;
  s.tick(r, p.x, p.z + 9, dt, true, true, false, true, 0);
  assert.equal(s.site, undefined);
  assert.equal(r.air, 0);
});

test("each map route feeds the open-water entry with no menu activation", () => {
  for (const p of stuntSites) {
    assert.equal(stuntApproach(p, p.x, p.z + 4), p.z - 8);
    assert.equal(stuntApproach(p, p.x + 7, p.z), p.z - 8);
    assert.equal(stuntApproach(p, p.x, p.z - 8), p.z);
    const r = newRide(p.x / unit, p.z / unit, Math.PI),
      run = stuntRun();
    run.tick(r, p.x, p.z, dt, true, true, false, true, 0);
    assert.equal(Boolean(run.site), false);
    r.heading = 0;
    run.tick(r, p.x, p.z, dt, true, true, false, true, 0);
    assert.equal(run.site?.name, p.name);
  }
});
test("Skyhook picks up, drops and deploys the kite with forward alone", () => {
  const p = skyhook,
    r = newRide(p.x / unit, p.z / unit, 0),
    run = stuntRun();
  let event;
  for (let i = 0; i < 240; i++) {
    event = run.tick(r, r.x * unit, r.z * unit, dt, true, true, false, true, 0);
    if (event === "air") break;
    assert.equal(event, "carry");
  }
  assert.equal(event, "air");
  assert.ok(r.air > 40);
  r.elapsed += 1.6;
  assert.equal(
    run.tick(r, r.x * unit, r.z * unit, dt, true, true, false, true, 0),
    "deploy",
  );
});
