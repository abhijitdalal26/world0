import { test } from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";
import { stuntRun, stuntSites, lips, secondLip } from "../src/surf/stuntRuns";
const unit = 0.32;
const sample = (x: number, z: number, t: number) => {
  const w = surface(x, z, t);
  for (const k of ["height", "dx", "dz", "heightRate"] as const)
    w[k] *= 0.235 / unit;
  return w;
};
test("all three wave courses accept automatic and charged jumps across swell phases", () => {
  for (const p of stuntSites.filter((p) =>
    ["twin", "rebound", "floater"].includes(p.kind),
  )) {
    for (const manual of [true, false]) {
      for (const fps of [30, 60, 120])
        for (const phase of [0, 1, 3, 5, 11, 19, 37, 68, 112, 123])
          for (const speed of [5, 10, 16])
            for (const timing of manual ? [-0.45, 0.1, 0.5] : [0]) {
              const s = stuntRun(),
                r = newRide(p.x / unit, p.z / unit, 0);
              r.elapsed = phase;
              r.speed = speed;
              let launches = 0;
              for (let i = 0; i < fps * 12 && !s.grade; i++) {
                const z = r.z * unit - p.z;
                const pop =
                  manual &&
                  z >= (s.secondWave ? secondLip : lips[p.kind]) + timing &&
                  s.flight < 0;
                if (pop) r.charge = 0.65;
                if (
                  s.tick(
                    r,
                    r.x * unit,
                    r.z * unit,
                    1 / fps,
                    true,
                    true,
                    pop,
                    !manual,
                    0,
                    sample(r.x, r.z, r.elapsed).height * unit,
                  ) === "air"
                )
                  launches++;
                step(r, 1 / fps, true, 0, false, false, sample);
              }
              assert.equal(
                s.grade,
                "Perfect",
                p.name + " " + phase + " " + fps + " " + timing,
              );
              assert.equal(launches, p.kind === "rebound" ? 2 : 1);
              if (p.kind === "twin") assert.equal(s.gatesPassed, 2);
            }
    }
  }
});
test("a pass through only the first arch cannot earn a clear", () => {
  const p = stuntSites.find((p) => p.kind === "twin")!;
  const s = stuntRun(),
    r = newRide(0, 0, 0);
  s.start(p.id);
  const tick = (z: number, x = 0) =>
    s.tick(r, p.x + x, p.z + z, 1 / 60, true, true, false, true, 0);
  tick(8.5);
  r.elapsed = 0.6;
  r.air = 3 / unit;
  tick(10.6);
  tick(11);
  assert.equal(s.gatesPassed, 1);
  assert.equal(s.threaded, false);
  r.elapsed = 1.55;
  tick(14, 2.4);
  tick(14.3, 2.4);
  assert.equal(s.threaded, false);
  r.air = 0;
  r.elapsed = 2.65;
  tick(18);
  assert.equal(s.grade, "Wipeout");
});
test("cutting across Whitewater Line cannot earn the lip jump", () => {
  const p = stuntSites.find((p) => p.kind === "floater")!,
    r = newRide(0, 0, 0),
    s = stuntRun();
  s.start(p.id);
  r.speed = 10;
  for (let i = 0; i < 280 && !s.grade; i++) {
    r.elapsed += 1 / 60;
    const d = i * 0.053;
    const event = s.tick(
      r,
      p.x + (d > 8 && d < 11 ? 2 : 0),
      p.z + d,
      1 / 60,
      true,
      true,
      false,
      true,
      0,
    );
    assert.notEqual(event, "air");
  }
  assert.equal(s.grade, "Wipeout");
});
