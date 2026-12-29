import { test } from "node:test";
import assert from "node:assert/strict";
import { Group, Vector4 } from "three";
import { kraken } from "../src/surf/kraken";
import { krakenPath, armSample, worldPoint, den } from "../src/surf/krakenPath";
import { riderScale as unit } from "../src/surf/mapWater";
import { powerRun } from "../src/surf/powers";
import { newRide } from "../src/surf/ride";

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
