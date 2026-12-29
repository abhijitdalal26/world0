import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Mesh, Vector4 } from "three";
import { krakenHead } from "../src/surf/krakenHead";
import { kraken } from "../src/surf/kraken";
import { krakenPath, armSample, worldPoint, den } from "../src/surf/krakenPath";
import { riderScale as unit } from "../src/surf/mapWater";
import { powerRun } from "../src/surf/powers";
import { kickers } from "../src/surf/polar";
import { slide } from "../src/surf/iceRamps";
import { newRide, step, surface } from "../src/surf/ride";

test("all eight arms remain finite and two arches clear the board and rider", () => {
  const v = new Vector4();
  for (let frame = 0; frame < 32; frame++) {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j <= 50; j++) {
        armSample(i, j / 50, frame * 0.4, v);
        assert.ok(v.toArray().every(Number.isFinite) && v.w > 0);
        if ((i === 3 || i === 4) && j === 21) assert.ok(v.y - v.w > 2.3);
      }
    }
  }
});
test("each gold tip carries the board onto the crown and kicks it clear", () => {
  for (let i = 0; i < 3; i++) {
    const p = new Vector4(),
      q = new Vector4();
    armSample(i, 0.915, 0, p);
    armSample(i, 0.83, 0, q);
    const tip = worldPoint(p.x, p.z);
    const r = newRide(
      tip.x / unit,
      tip.z / unit,
      den.yaw + Math.atan2(q.x - p.x, q.z - p.z),
    );
    const path = krakenPath();
    path.catchTip(r);
    assert.ok(path.mounted);
    let crown = false;
    for (let n = 0; n < 390 && path.mounted; n++) {
      r.elapsed += 1 / 60;
      path.rideRail(r, 1 / 60, 0, true, false);
      if (path.crown) {
        assert.ok(path.height >= 6.59);
        crown = true;
      }
    }
    assert.ok(crown && !path.mounted && r.air > 0);
    assert.ok(Math.hypot(r.x * unit - den.x, r.z * unit - den.z) > 3.2);
  }
});
test("a guarded rider can strike the kraken, avoid shock damage and leave", () => {
  const battle = kraken(new Group()),
    p = powerRun(),
    r = newRide(0, 0, 0);
  battle.enter(r);
  battle.update(r, p, false);
  battle.shoot(r);
  r.elapsed = 0.4;
  battle.update(r, p, false);
  assert.equal(battle.state?.hp, 86);
  r.elapsed = 8;
  assert.ok(p.skill(r, () => 1, false));
  r.elapsed = 9.6;
  battle.update(r, p, false);
  assert.equal(battle.state?.hearts, 3);
  r.x += 300;
  battle.update(r, p, false);
  assert.equal(battle.state, undefined);
  assert.ok(!battle.near);
});
test("a shockwave only removes one heart and a retry resets the fight", () => {
  const battle = kraken(new Group()),
    p = powerRun(),
    r = newRide(0, 0, 0);
  battle.enter(r);
  for (let i = 0; i < 2200; i++) {
    r.elapsed = i / 60;
    battle.update(r, p, false);
    if (i === 600) assert.equal(battle.state?.hearts, 2);
    if (!battle.state?.hearts) break;
  }
  assert.equal(battle.state?.hearts, 0);
  battle.enter(r);
  battle.update(r, p, false);
  assert.equal(battle.state?.hearts, 3);
});
test("all three gold slopes catch sideways approaches and descending jumps but allow overhead clearance", () => {
  for (let i = 0; i < 3; i++) {
    for (const u of [0.54, 0.7, 0.85, 0.93]) {
      const point = armSample(i, u, 3, new Vector4());
      const at = worldPoint(point.x, point.z);
      const ride = newRide(at.x / unit, at.z / unit, 0);
      ride.elapsed = 3;
      const path = krakenPath();
      ride.air = (point.y + point.w + 2) / unit;
      ride.vertical = -4;
      path.catchTip(ride, 0, false);
      assert.equal(path.mounted, false);
      ride.air = (point.y + point.w + 0.02) / unit;
      path.catchTip(ride, 0, false);
      assert.ok(path.mounted);
      assert.equal(ride.air, 0);
      assert.ok(Math.abs(path.height - point.y - point.w) < 0.32);
      for (let n = 0; n < 340 && !path.crown; n++) {
        ride.elapsed += 1 / 60;
        path.rideRail(ride, 1 / 60, 0, true, false);
      }
      assert.ok(path.crown);
    }
    const tip = armSample(i, 0.9, 0, new Vector4());
    const at = worldPoint(tip.x, tip.z);
    const path = krakenPath();
    path.catchTip(newRide(at.x / unit, at.z / unit, -Math.PI / 2), 0, false);
    assert.ok(path.mounted);
  }
});
test("a harpoon-only win needs no climb or stored power and survives simultaneous fire requests", () => {
  const b = kraken(new Group()),
    p = powerRun(),
    r = newRide(0, 0, 0);
  b.enter(r);
  let shots = 0;
  for (let i = 0; i < 2400; i++) {
    r.elapsed = i / 60;
    r.air = 1;
    b.update(r, p, false);
    if (!b.state?.hp) break;
    if (b.fire(r)) shots++;
    assert.equal(b.fire(r), false);
    assert.equal(b.path.mounted, false);
  }
  assert.equal(shots, 50);
  assert.equal(b.state?.hp, 0);
  assert.equal(b.fire(r), false);
});

test("the full shipwreck run-up preserves damage without widening initial aggro", () => {
  const b = kraken(new Group()),
    p = powerRun(),
    r = newRide((den.x + 56) / unit, (den.z + 5) / unit, -Math.PI / 2);
  b.update(r, p, true);
  assert.equal(b.near, false);
  b.enter(r);
  b.update(r, p, true);
  b.shoot(r);
  r.elapsed += 0.5;
  b.update(r, p, true);
  r.x = (den.x + 56) / unit;
  r.z = (den.z + 5) / unit;
  b.update(r, p, true);
  assert.equal(b.state?.hp, 86);
  r.x = (den.x + 64) / unit;
  b.update(r, p, true);
  assert.match(b.state!.cue, /Turn back/);
  r.x = (den.x + 69) / unit;
  b.update(r, p, true);
  assert.equal(b.near, false);
});

test("shipwreck launches on either rail touch down once on the crown and ride clear", () => {
  const lip = kickers.find(
    (a) => a.style === "wreck" && Math.hypot(a.x - den.x, a.z - den.z) < 20,
  )!;
  for (const edge of [-1.6, 0, 1.6]) {
    const b = kraken(new Group()),
      p = powerRun(),
      r = newRide((lip.x - 0.01) / unit, (lip.z + edge) / unit, -Math.PI / 2);
    r.speed = 12;
    b.update(r, p, true);
    assert.ok(slide(r, lip.x + 0.01, lip.z + edge, 0, true));
    assert.ok(b.launchCrown(r, 0));
    const flat = (x: number, z: number, t: number) => ({
      ...surface(x, z, t),
      height: 0,
    });
    let peak = 0,
      landed = false;
    for (let i = 0; i < 270; i++) {
      if (b.path.mounted) {
        r.elapsed += 1 / 60;
        b.rideRail(r, 1 / 60, 0, true, false);
      } else step(r, 1 / 60, true, 0, false, false, flat);
      b.update(r, p, true);
      peak = Math.max(peak, r.air * unit);
      if (b.path.across) {
        landed = true;
        assert.ok(b.path.height > 6.6);
      }
    }
    assert.ok(peak > 7.5 && landed);
    assert.equal(b.state?.hp, 72);
    assert.equal(b.path.mounted, false);
    assert.ok(r.x * unit < den.x - 3.2);
  }
});

test("both Kraken detail levels have finite teeth, normals and bounds", () => {
  for (const compact of [false, true]) {
    const { group } = krakenHead(compact);
    group.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const geometry = part.geometry;
      for (const name of ["position", "normal", "color"]) {
        const attribute = geometry.getAttribute(name);
        if (attribute) assert.ok(attribute.array.every(Number.isFinite), name);
      }
      geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(geometry.boundingSphere.radius));
    });
  }
});
