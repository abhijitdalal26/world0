import assert from "node:assert/strict";
import test from "node:test";
import { Group, Vector3 } from "three";
import { aerials, type Aerial } from "../src/surf/aerials";
import { boardYaw, newRide, step, surface } from "../src/surf/ride";

const tick = 1 / 60;
const flight = (vertical = 7) => ({
  ...newRide(0, 0, 0.65),
  air: 0.01,
  speed: 11,
  vertical,
});
const flat = () => ({ height: 0 });

for (const name of [
  "Backflip",
  "Rodeo flip",
  "Air reverse",
  "Alley-oop",
] as Aerial[]) {
  test(
    name + " rotates around the body and settles before moving-water contact",
    () => {
      const r = flight(10.5);
      const trick = aerials();
      const root = new Group();
      root.scale.setScalar(0.32);
      const up = new Vector3(0, 1, 0);
      const nose = new Vector3(0, 0, 1);
      let lowestUp = 1,
        maxRoll = 0,
        minHeading = 1,
        tightest = 0;
      let angle = 0;
      for (let frame = 0; r.air && frame < 200; frame++) {
        trick.update(r, surface, frame === 0 ? name : undefined);
        assert.equal(trick.move, name);
        root.position.set(r.x, r.air, r.z);
        root.rotation.set(-0.11, boardYaw(r), 0.06, "YXZ");
        const base = root.quaternion.clone();
        const center = () => root.localToWorld(new Vector3(0, 0.52, 0));
        const before = center();
        trick.apply(root, r);
        assert.ok(center().distanceTo(before) < 1e-9);
        const local = base.invert().multiply(root.quaternion);
        angle = local.angleTo(new Group().quaternion);
        const normal = up.clone().applyQuaternion(local);
        lowestUp = Math.min(lowestUp, normal.y);
        maxRoll = Math.max(maxRoll, Math.abs(normal.x));
        minHeading = Math.min(
          minHeading,
          nose.clone().applyQuaternion(local).z,
        );
        tightest = Math.max(tightest, trick.tuck);
        step(r, tick, false, 0, false, false, surface);
      }
      assert.equal(r.air, 0);
      assert.ok(angle < 1e-6);
      assert.equal(trick.tuck, 0);
      assert.equal(tightest, 1);
      if (name === "Alley-oop") {
        assert.ok(lowestUp > 0.45 && minHeading < -0.99 && maxRoll > 0.7);
      } else if (name === "Air reverse") {
        assert.ok(lowestUp > 0.7 && minHeading < -0.99);
      } else {
        assert.ok(lowestUp < -0.99);
        if (name === "Backflip") assert.ok(maxRoll < 1e-6);
        else assert.ok(maxRoll > 0.5);
      }
    },
  );
}

test("early input preserves the rider's spin, grab, stance and landing result", () => {
  const r = { ...flight(), switchStance: true };
  const reference = { ...r };
  const trick = aerials();
  const root = new Group();
  let samples = 0;
  const sample = (x: number, z: number, t: number) => {
    samples++;
    return surface(x, z, t);
  };
  for (let i = 0; r.air && i < 200; i++) {
    trick.update(r, sample, i === 10 ? "Backflip" : undefined);
    if (i < 10) assert.equal(samples, 0);
    else assert.equal(trick.move, "Backflip");
    root.position.set(0, 0, 0);
    root.rotation.set(0, boardYaw(r), 0, "YXZ");
    trick.apply(root, r);
    if (i === 20) assert.ok(root.rotation.x > 0);
    const advance = (ride: typeof r) =>
      step(ride, tick, false, Number(i < 35), i > 10, false);
    assert.deepEqual(advance(r), advance(reference));
    assert.deepEqual(r, reference);
  }
  assert.ok(samples > 0 && samples < 30);
  assert.equal(r.switchStance, false);
  assert.ok(r.score > 0);
});

test("short hops, late presses, and resets leave no partial rotation", () => {
  const trick = aerials();
  const low = flight(2.5);
  trick.update(low, flat, "Backflip");
  assert.equal(trick.move, undefined);
  trick.reset();
  const r = flight();
  trick.update(r, flat);
  r.elapsed += 0.4;
  trick.update(r, flat, "Rodeo flip");
  assert.equal(trick.move, undefined);
  trick.reset();
  trick.update(r, flat, "Air reverse", true);
  assert.equal(trick.move, "Air reverse");
  trick.reset();
  assert.equal(trick.move, undefined);
  assert.equal(trick.tuck, 0);
});

test("automatic jumps choose only moves with time to land", () => {
  const trick = aerials(() => 0);
  for (const [speed, expected] of [
    [2.5, undefined],
    [3.4, "Air reverse"],
    [4, "Backflip"],
    [6.25, "Rodeo flip"],
  ] as const) {
    trick.update(flight(speed), flat, undefined, true);
    assert.equal(trick.move, expected);
    trick.reset();
  }
});

test("takeoff lean weights the choice and a jump never rerolls in flight", () => {
  for (const lean of [0, 1, -1]) {
    let draws = 0;
    const trick = aerials(() => {
      draws++;
      return 0.45;
    });
    const r = { ...flight(), lean };
    trick.update(r, flat, undefined, true);
    const first = trick.move;
    assert.equal(first, lean ? "Rodeo flip" : "Backflip");
    r.elapsed += 0.1;
    r.lean = 0;
    trick.update(r, flat, undefined, true);
    assert.equal(trick.move, first);
    assert.equal(draws, 1);
    trick.reset();
    trick.update(r, flat, undefined, true);
    assert.notEqual(trick.move, first);
  }
});

test("Cork 540 settles without a last-frame snap in either stance", () => {
  for (const switchStance of [false, true])
    for (const lean of [-1, 1]) {
      const r = { ...flight(), switchStance, lean };
      const trick = aerials(),
        root = new Group();
      trick.update(r, flat, "Cork 540", true, 1.2);
      r.elapsed += 1.14;
      trick.update(r, flat);
      assert.equal(trick.move, "Cork 540");
      trick.apply(root, r);
      assert.ok(root.quaternion.angleTo(new Group().quaternion) < 0.01);
      assert.ok(root.position.length() < 0.01);
    }
});
