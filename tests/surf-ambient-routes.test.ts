import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapIslands } from "../src/layout";
import { barrelSite } from "../src/surf/barrel";
import { surface } from "../src/surf/ride";
import {
  ambientBudget,
  createPosePool,
  planAmbientRoutes,
  sampleRoute,
  type AmbientRoute,
  type AmbientPose,
} from "../src/surf/ambientRoutes";

const chart = mapIslands(JSON.parse(readFileSync("public/world.json", "utf8")));
function localChart(id: string) {
  const h = chart.find((i) => i.company.id === id)!;
  return [...chart]
    .sort(
      (a, b) =>
        Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z),
    )
    .slice(0, 12)
    .map((i) => ({
      id: i.company.id,
      x: (i.x - h.x) * 9,
      z: (i.z - h.z) * 9,
      r: i.r * 5.8,
      dockZ: (i.z - h.z) * 9 + i.r * 5.8 + 4,
    }));
}
const origin = (): AmbientPose => ({
  x: 0,
  z: 0,
  heading: 0,
  bank: 0,
  y: 0,
  seed: 0,
  presence: 0,
});

test("loaded coasts have continuous repeatable routes clear of shore, docks and the barrel approach", () => {
  for (const id of ["AAPL", "GOOG", "TSLA", "BRK-B"]) {
    const islands = localChart(id),
      site = barrelSite(islands);
    const routes = planAmbientRoutes(islands, site);
    assert.deepEqual(routes, planAmbientRoutes(islands, site));
    const probe = origin(),
      tx = Math.sin(site.angle),
      tz = Math.cos(site.angle);
    for (const k of ["boat", "rider", "sky"])
      assert.ok(routes.some((r) => r.kind === k));
    for (const r of routes) {
      for (let t = 0; t < (Math.PI * 2) / Math.abs(r.rate); t += 0.4) {
        sampleRoute(r, t, probe);
        for (const i of islands) {
          assert.ok(
            Math.hypot(probe.x - i.x, probe.z - i.z) >=
              i.r + (r.kind === "sky" ? 2 : 7.5),
          );
          assert.ok(Math.hypot(probe.x - i.x, probe.z - i.dockZ) >= 14);
        }
        const d = Math.min(
          84,
          Math.max(-18, (probe.x - site.x) * tx + (probe.z - site.z) * tz),
        );
        assert.ok(
          Math.hypot(probe.x - site.x - tx * d, probe.z - site.z - tz * d) >=
            18,
        );
        if (r.kind !== "sky")
          assert.equal(probe.y, surface(probe.x, probe.z, t).height);
      }
    }
  }
});
test("course never places water tracks over each other; underspecified coast is silent", () => {
  assert.deepEqual(planAmbientRoutes([], { x: 0, z: 0, angle: 0 }), []);
  const islands = localChart("AAPL");
  const r = planAmbientRoutes(islands, barrelSite(islands)).filter(
    (x) => x.kind !== "sky",
  );
  for (let i = 0; i < r.length; i++)
    for (let j = i + 1; j < r.length; j++) {
      assert.ok(
        Math.hypot(r[i].x - r[j].x, r[i].z - r[j].z) >=
          r[i].major + r[j].major + 7,
      );
    }
});
test("step follows the same tangent at any frame rate and wraps without a jump", () => {
  const islands = localChart("AAPL"),
    paths = planAmbientRoutes(islands, barrelSite(islands));
  for (const r of paths) {
    const a = origin(),
      b = origin(),
      c = origin();
    sampleRoute(r, 1, a);
    sampleRoute(r, 1 + 0.0001, b);
    assert.ok(Math.cos(Math.atan2(b.x - a.x, b.z - a.z) - a.heading) > 0.999);
    sampleRoute(r, 1 + (Math.PI * 2) / Math.abs(r.rate), c);
    assert.ok(Math.hypot(a.x - c.x, a.z - c.z) < 0.000001);
  }
});
test("pose pool clears around the player and a live gate, fades in at new anchor and honors slot caps", () => {
  const base: AmbientRoute = {
    kind: "boat",
    seed: 3,
    x: 0,
    z: 30,
    ax: 0,
    az: 1,
    major: 7,
    minor: 5,
    phase: 0,
    rate: 0.4,
  };
  const pool = createPosePool([base, { ...base, x: 350, seed: 11 }], "boat", 2);
  pool.update(0, 0, 0, 1);
  const a = pool.poses[0];
  assert.equal(a.presence, 1);
  assert.equal(pool.poses[1].presence, 0);
  pool.update(a.x, a.z, 0, 1);
  assert.equal(a.presence, 0);
  pool.update(0, 0, 0, 1, { x: a.x, z: a.z });
  assert.equal(a.presence, 0);
  pool.update(350, 0, 5, 1);
  assert.equal(a.seed, 11);
  assert.equal(a.presence, 0);
  pool.update(350, 0, 7, 1);
  assert.equal(a.presence, 1);
  assert.equal(a, pool.poses[0]);
  pool.update(350, 0, 1, 0);
  assert.equal(a.presence, 0);
});
test("reduced motion eliminates all layers; coarse pointers and short viewports cap each kind at one", () => {
  assert.equal(ambientBudget(1440, 900, false, false), 2);
  assert.equal(ambientBudget(900, 1440, true, false), 1);
  assert.equal(ambientBudget(840, 390, false, false), 1);
  assert.equal(ambientBudget(390, 840, true, true), 0);
});

test("Apple and Toyota departures keep a glider inside the portrait chase view", () => {
  for (const id of ["AAPL", "TM"]) {
    const islands = localChart(id),
      station = islands[0];
    const next = islands
      .slice(1)
      .sort(
        (a, b) =>
          Math.hypot(a.x - station.x, a.z - station.dockZ) -
          Math.hypot(b.x - station.x, b.z - station.dockZ),
      )[0];
    const heading = Math.max(
      -1.48,
      Math.min(1.48, Math.atan2(next.x - station.x, next.z - station.dockZ)),
    );
    const routes = planAmbientRoutes(islands, barrelSite(islands));
    const pool = createPosePool(routes, "sky", 1),
      x = station.x,
      z = station.dockZ + 3;
    for (const t of [0, 0.5, 1.5]) {
      pool.update(x, z, t, 1, undefined, t === 0, heading);
      const p = pool.poses[0],
        vx = p.x - x,
        vz = p.z - z;
      const bearing = Math.atan2(
        vx * Math.cos(heading) - vz * Math.sin(heading),
        vx * Math.sin(heading) + vz * Math.cos(heading),
      );
      assert.ok(
        Math.abs(bearing + 0.08) < 0.19,
        `${id} glider left the opening portrait shot`,
      );
      assert.equal(p.presence, 1);
    }
  }
});
