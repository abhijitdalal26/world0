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
