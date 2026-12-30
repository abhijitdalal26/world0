import test from "node:test";
import assert from "node:assert/strict";
import { newRide, step, surface } from "../src/surf/ride";
import {
  tidalRide,
  maelstrom,
  vents,
  doors,
  passage,
  inTideLane,
} from "../src/surf/tides";
import { seaLandmarks } from "../src/surf/seaLandmarks";
import { Group } from "three";

const dt = 1 / 60,
  unit = 0.32;
const center = maelstrom.z + 16;
const distance = (r: ReturnType<typeof newRide>) =>
  Math.hypot(r.x * unit - maelstrom.x, r.z * unit - center);
function approach(site: typeof maelstrom) {
  const ride = newRide(site.x / unit, site.z / unit, 0);
  const tide = tidalRide();
  function tick(drive = true, steer = 0, brake = false) {
    if (tide.diving) ride.elapsed += dt;
    else step(ride, dt, drive, steer, false, false);
    return tide.update(ride, dt, steer, brake, true, drive);
  }
  return { ride, tide, tick };
}

test("Siren Deep blends into the existing sea with matching contact derivatives", () => {
  const d = 0.0001;
  for (const a of [-9, -8, -4, -1, 0, 0.5, 2, 6, 9]) {
    const x = (maelstrom.x + a) / unit,
      z = center / unit,
      t = 4;
    const s = surface(x, z, t);
    const h = (x: number, z: number, t: number) => surface(x, z, t).height;
    assert.ok(
      Math.abs((h(x + d, z, t) - h(x - d, z, t)) / (2 * d) - s.dx) < 0.00005,
    );
    assert.ok(
      Math.abs((h(x, z + d, t) - h(x, z - d, t)) / (2 * d) - s.dz) < 0.00005,
    );
    assert.ok(
      Math.abs((h(x, z, t + d) - h(x, z, t - d)) / (2 * d) - s.heightRate) <
        0.00005,
    );
    if (!a) assert.ok(s.height < -11);
  }
});
test("release holds the orbit, forward takes a submerged line and launches clear of the current", () => {
  const { ride, tide, tick } = approach(maelstrom);
  for (let i = 0; i < 600 && !tide.hint; i++) tick();
  assert.equal(tide.hint, "Steer to escape");
  const rim = distance(ride);
  for (let i = 0; i < 600; i++) tick(false);
  assert.ok(Math.abs(distance(ride) - rim) < 0.001);
  let deep = false,
    breach = false;
  for (let i = 0; i < 720; i++) {
    const event = tick();
    if (tide.dive === 1) deep = true;
    if (event === "breach") {
      breach = true;
      break;
    }
  }
  assert.ok(deep && breach && distance(ride) > 10 && ride.vertical > 0);
  assert.equal(tide.dive, 0);
});
test("both steering directions and braking can leave the whirlpool", () => {
  for (const steer of [-1, 0, 1]) {
    const { ride, tide, tick } = approach(maelstrom);
    for (let i = 0; i < 600 && !tide.hint; i++) tick();
    for (let i = 0; i < 160; i++) tick();
    tick(true, steer, !steer);
    for (let i = 0; i < 180; i++) tick();
    assert.ok(distance(ride) > 9 && !tide.diving);
  }
});
test("two timed blowhole launches, with no jets on a nearby parallel course", () => {
  for (const offset of [0, 6]) {
    const { ride, tick } = approach(vents);
    ride.x += offset / unit;
    let n = 0;
    for (let i = 0; i < 780; i++) if (tick() === "launch") n++;
    assert.equal(n, offset ? 0 : 2);
  }
});
test("both arch and grotto routes have a clear centre and solid pillars", () => {
  for (const site of [passage, doors]) {
    const scenery = seaLandmarks(new Group());
    scenery.draw(site.x, site.z, 0, false, 0);
    const r = newRide(site.x / unit, site.z / unit, 0);
    for (let dz = 0; dz <= 32; dz += 0.25) {
      r.z = (site.z + dz) / unit;
      scenery.steerClear(r, unit);
      assert.ok(Math.abs(r.x * unit - site.x) < 0.001);
    }
    r.x = (site.x + 3.5) / unit;
    r.z = (site.z + 10) / unit;
    scenery.steerClear(r, unit);
    assert.ok(r.x * unit < site.x + 3.5);
    assert.ok(inTideLane(site.x, site.z));
  }
  assert.ok(!inTideLane(0, 0));
});
