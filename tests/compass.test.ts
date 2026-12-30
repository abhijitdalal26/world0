import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { BOARDS, RIDERS } from "../src/surf/loadout";
import { gripPoint } from "../src/surf/board";
import { landingBrace, newRide, type Ride } from "../src/surf/ride";
import { batchOutfit } from "../src/surf/rigBatch";
import { surfer } from "../src/surf/compass";

function withCanvas(run: () => void) {
  const draw = new Proxy({}, { get: () => () => {}, set: () => true });
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => ({ getContext: () => draw }) },
  });
  try {
    run();
  } finally {
    if (previous) Object.defineProperty(globalThis, "document", previous);
    else Reflect.deleteProperty(globalThis, "document");
  }
}
function rig() {
  const model = surfer();
  const ride = newRide(0, 0, 0);
  const part = (name: string) => model.root.getObjectByName(`rig:${name}`)!;
  return {
    model,
    part,
    run(props: Partial<Ride>, hold: boolean, seconds: number, hz = 60) {
      Object.assign(ride, props);
      for (let i = 0; i < Math.round(seconds * hz); i++) {
        ride.elapsed += 1 / hz;
        model.pose(ride, hold, 1 / hz, 0, 0);
      }
      model.root.updateMatrixWorld();
      return part("torso").position.clone();
    },
  };
}

test("stance changes produce a world-turn-aligned weight shift in either direction, without moving feet", () =>
  withCanvas(() => {
    for (const switchStance of [false, true]) {
      const { run, part } = rig();
      const neutral = run({ speed: 9, switchStance }, false, 1);
      const feet = [part("front-foot"), part("rear-foot")].map((o) =>
        o.position.clone(),
      );
      const right = run({ lean: 1 }, false, 1);
      const left = run({ lean: -1 }, false, 1);
      const stance = switchStance ? -1 : 1;
      assert.ok((right.x - neutral.x) * stance > 0.09);
      assert.ok((left.x - neutral.x) * stance < -0.09);
      assert.ok(neutral.y - right.y > 0.07);
      assert.ok(
        part("head").getWorldDirection(new T.Vector3()).z * stance > 0.5,
      );
      assert.ok(part("front-foot").position.equals(feet[0]));
      assert.ok(part("rear-foot").position.equals(feet[1]));
    }
  }));

test("load, launch, grab, brace and impact are distinct phases with a controlled recovery", () =>
  withCanvas(() => {
    const { run, part } = rig();
    const cruise = run({ speed: 10 }, false, 1);
    const load = run({ charge: 1 }, true, 0.45);
    assert.ok(cruise.y - load.y > 0.2);
    const lift = run({ charge: 0, air: 0.16, vertical: 4.2 }, false, 0.1);
    assert.ok(lift.y - load.y > 0.2);
    const grab = run({ air: 1.2, vertical: 0.8 }, true, 0.45);
    assert.ok(lift.y - grab.y > 0.24);
    const grabbedWrist = part("rear-hand").position.clone();
    const brace = run({ air: 0.2, vertical: -3.8 }, true, 0.18);
    assert.ok(brace.y > grab.y);
    assert.ok(part("rear-hand").position.y - grabbedWrist.y > 0.15);
    const hit = run({ air: 0, compression: 1 }, false, 0.1);
    assert.ok(brace.y - hit.y > 0.035);
    const rebound = run({ compression: 0 }, false, 0.1);
    assert.ok(rebound.y < cruise.y - 0.13);
    const settled = run({}, false, 1.4);
    assert.ok(Math.abs(settled.y - cruise.y) < 0.025);
  }));

test("grabbing reaches the actual toe rail of every kit without artificial limb stretch", () =>
  withCanvas(() => {
    for (const style of RIDERS)
      for (const board of BOARDS) {
        const { model, run, part } = rig();
        model.setLoadout(style.id, board.id);
        for (const switchStance of [false, true]) {
          run(
            { air: 1.1, vertical: 0.2, charge: 0, switchStance, lean: 0.5 },
            true,
            1,
          );
          const fingers = part("rear-hand").localToWorld(
            new T.Vector3(0, -0.105, 0.003),
          );
          const grip = gripPoint(board.id);
          assert.ok(
            fingers.distanceTo(grip) < 0.095,
            `${style.id}/${board.id}: ${fingers.distanceTo(grip)}`,
          );
          for (const [name, length] of [
            ["front-foot:thigh", 0.405],
            ["rear-foot:calf", 0.409],
            ["front-hand:upper", 0.287],
            ["rear-hand:fore", 0.287],
          ] as const) {
            assert.ok(Math.abs(part(name).scale.y - length) < 0.035, name);
          }
          model.root.traverseVisible((obj) =>
            assert.ok(obj.matrixWorld.elements.every(Number.isFinite)),
          );
        }
      }
  }));

test("time-based pose transitions are consistent at 30 Hz and 120 Hz", () =>
  withCanvas(() => {
    const low = rig(),
      high = rig();
    const phases = [
      [{ speed: 12 }, false, 1],
      [{ lean: 1 }, false, 0.3],
      [{ charge: 1 }, true, 0.4],
      [{ air: 0.22, charge: 0, vertical: 4 }, false, 0.1],
      [{ air: 1.1, vertical: 0.7 }, true, 0.35],
      [{ air: 0.2, vertical: -4 }, true, 0.2],
      [{ air: 0, compression: 0.9 }, false, 0.1],
      [{ compression: 0 }, false, 0.4],
    ] as const;
    for (const [props, hold, sec] of phases) {
      const a = low.run(props, hold, sec, 30);
      const b = high.run(props, hold, sec, 120);
      assert.ok(
        a.distanceTo(b) < 0.028,
        `${JSON.stringify(props)}: ${a.distanceTo(b)}`,
      );
    }
  }));

test("a reset clears lingering compression and a previous switch pose", () =>
  withCanvas(() => {
    const model = surfer();
    const ride = newRide(0, 0, 0);
    ride.elapsed = 12;
    ride.switchStance = true;
    ride.compression = 1;
    model.pose(ride, false, 1, 0, 0);
    const torso = model.root.getObjectByName("rig:torso")!;
    assert.ok(torso.position.y < 0.52);
    model.pose(newRide(0, 0, 0), false, 1 / 60, 0, 0);
    assert.ok(torso.position.y > 0.72);
    assert.ok(torso.rotation.y < 1.3);
  }));

test("spinning spots the turn and pulls arms in, then opens them on approach", () =>
  withCanvas(() => {
    const pose = (direction: number) => {
      const model = surfer(),
        r = newRide(0, 0, 0);
      r.air = 1.3;
      for (let i = 0; i < 26; i++) {
        r.spin += (direction * 5.4) / 60;
        r.elapsed += 1 / 60;
        model.pose(r, false, 1 / 60, 0, 0);
      }
      const head = model.root.getObjectByName("rig:head")!;
      const span = () =>
        model.root
          .getObjectByName("rig:front-hand")!
          .position.distanceTo(
            model.root.getObjectByName("rig:rear-hand")!.position,
          );
      const turning = { spot: head.rotation.y, span: span() };
      r.air = 0.15;
      r.vertical = -3;
      for (let i = 0; i < 12; i++) {
        r.elapsed += 1 / 60;
        model.pose(r, false, 1 / 60, 0, 0);
      }
      return { ...turning, braced: span() };
    };
    const left = pose(-1),
      straight = pose(0),
      right = pose(1);
    assert.ok(
      left.spot < straight.spot - 0.3 && right.spot > straight.spot + 0.3,
    );
    for (const t of [left, right]) {
      assert.ok(t.span < straight.span * 0.65);
      assert.ok(t.braced > t.span + 0.2);
    }
  }));

test("the atlas rider plants the leading foot before picking up the board, then remounts", () =>
  withCanvas(() => {
    const model = surfer(),
      ride = newRide(0, 0, 0);
    model.mapOutfit();
    const front = model.root.getObjectByName("rig:front-foot")!;
    const rear = model.root.getObjectByName("rig:rear-foot")!;
    const board = model.root.getObjectByName("board:compass")!;
    function stepOff(progress: number) {
      ride.elapsed += 1 / 60;
      model.pose(ride, false, 1 / 60, 0, 0, 0, progress);
    }
    stepOff(0);
    const deck = front.position.clone();
    stepOff(0.24);
    assert.ok(front.position.y > deck.y + 0.05 && board.position.y === 0);
    stepOff(0.51);
    assert.ok(front.position.y < 0.02 && rear.position.y > 0.1);
    assert.ok(board.position.y < 0.1);
    stepOff(0.72);
    assert.ok(board.position.y > 0.2 && board.position.y < 0.6);
    stepOff(1);
    assert.ok(rear.position.y < 0.02 && board.position.y > 0.6);
    assert.ok(board.rotation.z > 1);
    stepOff(0);
    assert.ok(front.position.equals(deck) && board.position.length() === 0);
  }));

test("the surfer hops off, stows the board inland and remounts on return", () =>
  withCanvas(() => {
    const { model, part } = rig();
    model.mapOutfit();
    const ride = newRide(0, 0, 0);
    const board = model.root.getObjectByName("board:compass")!;
    const pose = (beach: number, carry: number) =>
      model.pose(
        ride,
        false,
        1 / 60,
        0,
        0,
        0,
        beach,
        Math.PI / 2,
        1,
        0,
        0,
        carry,
      );
    for (const carry of [1, 0, 1]) {
      pose(1, carry);
      assert.equal(board.visible, carry === 1);
    }
    pose(1, 0);
    for (const deck of BOARDS) {
      const replacement = model.setBoard(deck.id);
      assert.equal(replacement.visible, false);
      pose(1, 0.5);
      assert.equal(replacement.visible, true);
      replacement.traverse((mesh) => {
        if (mesh instanceof T.Mesh)
          for (const mat of [mesh.material].flat())
            assert.equal(mat.opacity, 0.5);
      });
      pose(1, 0);
    }
    const remounted = model.setBoard("compass");
    pose(0.25, 1);
    for (const foot of ["front-foot", "rear-foot"])
      assert.ok(part(foot).position.y > 0.22);
    pose(0, 1);
    assert.equal(remounted.position.length(), 0);
  }));

test("atlas grab holds the rail with one hand while the other rises above the shoulder", () =>
  withCanvas(() => {
    const { model, run, part } = rig();
    model.mapOutfit();
    for (const switchStance of [false, true]) {
      run({ air: 1.4, switchStance, lean: 0.5, vertical: 0.12 }, true, 0.7);
      const grip = gripPoint("compass");
      const fingers = part("rear-hand").localToWorld(
        new T.Vector3(0, -0.105, 0.003),
      );
      assert.ok(
        fingers.distanceTo(grip) < 0.095,
        `finger gap ${fingers.distanceTo(grip)}`,
      );
      assert.ok(
        part("front-hand").position.y >
          part("head").getWorldPosition(new T.Vector3()).y + 0.1,
      );
      assert.ok(
        part("front-hand").position.distanceTo(part("rear-hand").position) >
          0.85,
      );
    }
  }));

test("atlas carves look through the turn, load the tail and lower the inside hand in either stance", () =>
  withCanvas(() => {
    for (const switchStance of [false, true]) {
      const { model, part, run } = rig();
      model.mapOutfit();
      const travel = switchStance ? -1 : 1;
      const cruise = run({ speed: 12, switchStance }, false, 1);
      const front = part("front-foot").position.clone();
      const rear = part("rear-foot").position.clone();
      for (const lean of [-1, 1]) {
        const side = lean * travel;
        const carve = run({ lean }, false, 1);
        const gaze = part("head").getWorldDirection(new T.Vector3());
        assert.ok(gaze.z * travel > 0.8 && gaze.x * side > 0.2);
        assert.ok((cruise.z - carve.z) * travel > 0.08);
        assert.ok(cruise.y - carve.y > 0.1);
        assert.ok(
          (part("front-hand").position.y - part("rear-hand").position.y) *
            side >
            0.35,
        );
        assert.ok(part("front-foot").position.equals(front));
        assert.ok(part("rear-foot").position.equals(rear));
      }
    }
  }));

test("beach strides keep the supporting boot still on the sand and fingers around the lower rail", () =>
  withCanvas(() => {
    const { model, part } = rig();
    model.mapOutfit();
    const ride = newRide(0, 0, 0);
    const board = model.root.getObjectByName("board:compass")!;
    for (const direction of [1, -1]) {
      const contacts = new Map<string, number>();
      for (let tick = 0; tick < 30; tick++) {
        const elapsed = tick / 60;
        const phase = direction * elapsed * 13;
        ride.elapsed += 1 / 60;
        model.pose(ride, false, 1 / 60, 0, 0, 0, 1, phase, 1);
        model.root.updateMatrixWorld();
        const fingers = board.worldToLocal(
          part("front-hand").localToWorld(new T.Vector3(0, -0.105, 0.003)),
        );
        assert.ok(
          Math.abs(fingers.x + 0.35) < 0.05 && Math.abs(fingers.y) < 0.06,
        );
        for (const name of ["front-foot", "rear-foot"]) {
          const foot = part(name);
          assert.ok(Math.abs(part(name + ":calf").scale.y - 0.409) < 0.01);
          if (foot.position.y > 0.007) {
            contacts.delete(name);
            continue;
          }
          const z = direction * elapsed * 1.09 + foot.position.z * 0.32;
          assert.ok(Math.abs(z - (contacts.get(name) ?? z)) < 0.001);
          contacts.set(name, z);
        }
        assert.ok(contacts.size > 0);
      }
    }
  }));

test("a missed landing submerges the body and frees the board before a controlled remount", () =>
  withCanvas(() => {
    const { model, run, part } = rig();
    model.mapOutfit();
    const board = model.root.getObjectByName("board:compass")!;
    run({ speed: 8 }, false, 0.5);
    const planted = part("front-foot").position.clone();
    const hit = run({ recovery: 0.85, compression: 1 }, false, 1 / 60);
    const slip = run({ recovery: 0.74, compression: 0.4 }, false, 1 / 60);
    const fall = run({ recovery: 0.58, compression: 0.1 }, false, 1 / 60);
    assert.ok(hit.y > slip.y && slip.y > fall.y && fall.y < 0);
    assert.ok(part("head").getWorldPosition(new T.Vector3()).y > 0);
    assert.ok(board.position.x > 0.4 && board.rotation.z > 0.35);
    for (const side of ["front", "rear"]) {
      const palm = board.worldToLocal(part(side + "-hand").position.clone());
      assert.ok(Math.abs(palm.x) < 0.34 && Math.abs(palm.y) < 0.22);
      assert.ok(part(side + "-foot").position.y < 0);
    }
    const rise = run({ recovery: 0.21, compression: 0 }, false, 0.35);
    const cruise = run({ recovery: 0 }, false, 0.5);
    assert.ok(fall.y < rise.y && rise.y < cruise.y);
    assert.equal(board.position.length(), 0);
    assert.equal(board.rotation.z, 0);
    assert.ok(part("front-foot").position.equals(planted));
  }));

test("batching cuts outfit draws without moving geometry or freezing animated ties", () =>
  withCanvas(() => {
    const { model, run } = rig();
    model.mapOutfit();
    run({ speed: 9 }, false, 0.5);
    const inspect = () => {
      const bounds = new T.Box3(),
        point = new T.Vector3();
      let draws = 0,
        triangles = 0;
      model.root.traverseVisible((part) => {
        if (!(part instanceof T.Mesh)) return;
        const pos = part.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++)
          bounds.expandByPoint(
            point.fromBufferAttribute(pos, i).applyMatrix4(part.matrixWorld),
          );
        draws++;
        triangles += (part.geometry.index?.count ?? pos.count) / 3;
      });
      return { draws, triangles, bounds };
    };
    const before = inspect();
    batchOutfit(model.root);
    model.root.updateMatrixWorld();
    const after = inspect();
    assert.ok(after.draws < before.draws * 0.7);
    assert.equal(after.triangles, before.triangles);
    assert.ok(after.bounds.min.distanceTo(before.bounds.min) < 1e-5);
    assert.ok(after.bounds.max.distanceTo(before.bounds.max) < 1e-5);
    const tie = model.root.getObjectByName("rig:tie")!;
    const rest = tie.quaternion.clone();
    run({ lean: 1 }, false, 0.3);
    assert.ok(tie.quaternion.angleTo(rest) > 0.1);
  }));

test("atlas surfer counterbalances a bank with the inner palm toward the water", () =>
  withCanvas(() => {
    for (const switchStance of [false, true]) {
      const { model, part, run } = rig();
      model.mapOutfit();
      for (const lean of [-1, 1]) {
        const side = lean * (switchStance ? -1 : 1);
        model.root.rotation.z = -0.4 * side;
        run({ speed: 13, switchStance, lean }, false, 2);
        const inside = part(side > 0 ? "rear-hand" : "front-hand");
        const outside = part(side > 0 ? "front-hand" : "rear-hand");
        assert.ok(inside.getWorldDirection(new T.Vector3()).y < -0.75);
        const high = outside.getWorldPosition(new T.Vector3());
        const low = inside.getWorldPosition(new T.Vector3());
        assert.ok(high.y - low.y > 0.55);
      }
    }
  }));

test("the rider crouches over the leading boot up a steep arm without sliding", () =>
  withCanvas(() => {
    for (const switchStance of [false, true]) {
      const { model, part, run } = rig();
      model.mapOutfit();
      const travel = switchStance ? -1 : 1;
      const cruise = run({ speed: 11, switchStance }, false, 1);
      const lead = part(switchStance ? "rear-foot" : "front-foot");
      const planted = lead.position.clone();
      model.root.rotation.x = -0.74 * travel;
      const ramp = run({}, false, 1);
      assert.ok((ramp.z - cruise.z) * travel > 0.1);
      assert.ok(cruise.y - ramp.y > 0.07);
      assert.ok(lead.position.equals(planted));
    }
  }));

test("the rider ducks forward, spots the opening and skims the barrel wall in either stance", () =>
  withCanvas(() => {
    for (const switchStance of [true, false]) {
      const { model, part, run } = rig();
      model.mapOutfit();
      const stance = switchStance ? -1 : 1;
      const neutral = run({ speed: 10, switchStance }, false, 1);
      const r = newRide(0, 0, 0);
      Object.assign(r, { speed: 10, switchStance, elapsed: 1 });
      for (const side of [1, -1]) {
        for (let i = 0; i < 60; i++) {
          r.elapsed += 1 / 60;
          model.pose(r, false, 1 / 60, 1, side);
        }
        model.root.updateMatrixWorld();
        const torso = part("torso").position;
        const palm = part(switchStance ? "front-hand" : "rear-hand");
        const gaze = part("head").getWorldDirection(new T.Vector3());
        assert.ok(torso.y < neutral.y - 0.2);
        assert.ok((torso.z - neutral.z) * stance > 0.1);
        assert.ok(
          palm.getWorldDirection(new T.Vector3()).x * side * stance > 0.95,
        );
        assert.ok(gaze.x * side * stance < 0 && gaze.z * stance > 0.9);
      }
    }
  }));

test("the leading boot comes back above the trailing boot during a remount", () =>
  withCanvas(() => {
    for (const switchStance of [false, true]) {
      const { model, part, run } = rig();
      model.mapOutfit();
      run({ switchStance, recovery: 0.57 }, false, 0.3);
      run({ recovery: 0.27 }, false, 0.3);
      const front = part("front-foot").position;
      const rear = part("rear-foot").position;
      assert.ok((front.y - rear.y) * (switchStance ? -1 : 1) > 0.17);
    }
  }));

test("Compass weighted limbs follow the rig across motion changes", () =>
  withCanvas(() => {
    const { model } = rig();
    model.mapOutfit();
    batchOutfit(model.root);
    const skins: T.SkinnedMesh[] = [];
    model.root.traverse((o) => {
      if (o instanceof T.SkinnedMesh) skins.push(o);
    });
    assert.equal(skins.length, 4);
    const ride = newRide(0, 0, 0),
      p = new T.Vector3(),
      prev = new T.Vector3();
    model.setPower("compass");
    let peak = 0;
    for (let tick = 0; tick < 180; tick++) {
      ride.elapsed = tick / 60;
      ride.speed = 11;
      ride.lean = Math.sin(tick * 0.13);
      const sit = Number(tick >= 60 && tick < 120),
        paddle = Number(tick >= 120);
      model.pose(ride, false, 1 / 60, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, {
        sit,
        paddle,
        strokeTime: ride.elapsed,
      });
      model.root.updateMatrixWorld(true);
      assert.equal(
        model.root.getObjectByName("rig:power-fins")!.visible,
        !sit && !paddle,
      );
      for (const m of skins) {
        const weights = m.geometry.attributes.skinWeight;
        for (let i = 0; i < weights.count; i++) {
          assert.ok(
            Math.abs(
              weights.getX(i) +
                weights.getY(i) +
                weights.getZ(i) +
                weights.getW(i) -
                1,
            ) < 1e-5,
          );
          m.getVertexPosition(i, p);
          m.localToWorld(p);
          assert.ok(Number.isFinite(p.lengthSq()) && p.lengthSq() < 9);
        }
      }
      const first = skins[0];
      first.getVertexPosition(first.geometry.attributes.position.count - 1, p);
      first.localToWorld(p);
      if (tick % 60 === 0) {
        prev.copy(p);
        peak = 0;
      }
      peak = Math.max(peak, p.distanceTo(prev));
      if (tick === 59 || tick === 119 || tick === 179)
        assert.ok(peak > 0.01, "wrist excursion " + peak + " at " + tick);
      if (tick % 60 === 0) prev.copy(p);
    }
  }));
import { diveReef } from "../src/surf/diveReef";
import { combatRig } from "../src/surf/combatRig";
test("Both Kraken weapons follow Compass through firing and holstering", () =>
  withCanvas(() => {
    const model = surfer();
    model.mapOutfit();
    batchOutfit(model.root);
    const weapon = combatRig(model.root),
      r = newRide(0, 0, 0);
    for (const id of ["gun", "trident"] as const) {
      const shots = [];
      for (let j = 0; j < 55; j++) {
        r.elapsed += 1 / 60;
        r.lean = Math.sin(r.elapsed * 4);
        const grip = weapon.update(id, true, r.elapsed, 1 / 60, j === 20);
        model.pose(
          r,
          false,
          1 / 60,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          0,
          grip.mix,
          grip.kick,
        );
        const tip = weapon.grip(model.hands[0]).clone();
        assert.ok(
          Number.isFinite(tip.length()) &&
            tip.distanceTo(model.hands[0].position) < 1.5,
        );
        shots.push(tip);
      }
      assert.ok(shots[19].distanceTo(shots[20]) > 0.05);
      assert.equal(weapon.update(id, false, r.elapsed, 1 / 60, false).mix, 0);
    }
  }));
for (const compact of [false, true])
  test("Reef reuses finite instance buffers, compact=" + compact, () => {
    const reef = diveReef(compact);
    const count = reef.root.children.length;
    for (let i = 0; i < 600; i++)
      reef.update(1 / 60, 14, i % 240 === 0, compact);
    assert.equal(reef.root.children.length, count);
    reef.root.traverse((obj) => {
      if (obj instanceof T.InstancedMesh) {
        assert.ok(obj.count <= obj.instanceMatrix.count);
        assert.ok(obj.instanceMatrix.array.every(Number.isFinite));
      }
    });
    reef.dispose();
  });
import { boardTrail } from "../src/surf/boardTrail";
test("Power and jump trails follow both rails, expire and reset on transitions", () => {
  const parent = new T.Group(),
    render = boardTrail(parent, 0.32),
    r = newRide(0, 0, 0);
  const mesh = parent.children[0] as T.Mesh;
  const pos = mesh.geometry.attributes.position,
    c = new T.Color(0x80ffff);
  r.speed = 12;
  for (let i = 0; i < 140; i++) {
    r.elapsed += 1 / 60;
    r.z += 0.2;
    r.air = i < 30 ? 1 : 0;
    render(r, r.air, undefined, false, false);
    if (i === 20) assert.ok(mesh.visible);
  }
  assert.equal(mesh.visible, false);
  for (let i = 0; i < 8; i++) {
    r.elapsed += 0.04;
    r.z += 0.48;
    render(r, -3.8, c, true, false);
  }
  assert.ok(mesh.visible);
  assert.ok(pos.array.every(Number.isFinite));
  assert.ok(pos.getZ(3) > pos.getZ(10));
  r.z += 500;
  r.elapsed += 0.03;
  render(r, -3.8, c, true, false);
  assert.equal(mesh.visible, false);
  r.elapsed += 0.03;
  render(r, 0, c, false, false);
  assert.equal(mesh.visible, false);
  r.elapsed += 0.03;
  render(r, 0, c, false, true);
  assert.equal(mesh.visible, false);
});
test("Compass keeps both soles on or above the slope during a run", () =>
  withCanvas(() => {
    const { model, part } = rig();
    model.mapOutfit();
    const ride = newRide(0, 0, 0);
    for (const forward of [0, 0.3, -0.45, 0.64]) {
      const slope = { forward, side: 0 };
      let max = 0;
      for (let i = 0; i < 72; i++) {
        model.pose(
          ride,
          false,
          1 / 60,
          0,
          0,
          0,
          1,
          (i * Math.PI) / 36,
          1.15,
          0,
          0,
          0,
          0,
          0,
          undefined,
          undefined,
          "gun",
          0,
          -1,
          0,
          0,
          0,
          slope,
        );
        for (const side of ["front", "rear"]) {
          const pt = part(side + "-foot").position;
          assert.ok(pt.y - forward * pt.z >= 0.0059);
          max = Math.max(max, part(side + "-foot:calf").scale.y);
        }
      }
      assert.ok(max <= 0.41, "calf length " + max + " on grade " + forward);
    }
  }));
test("an in-place turn lifts alternate feet without moving the root", () =>
  withCanvas(() => {
    const { model, part } = rig();
    model.mapOutfit();
    const r = newRide(0, 0, 0);
    for (const pivot of [-1, 1]) {
      for (const phase of [0, Math.PI]) {
        model.pose(
          r,
          false,
          1 / 60,
          0,
          0,
          0,
          1,
          phase,
          0,
          0,
          0,
          0,
          0,
          0,
          undefined,
          undefined,
          "gun",
          0,
          -1,
          0,
          0,
          0,
          { forward: 0, side: 0, pivot },
        );
        const h = part("front-foot").position.y - part("rear-foot").position.y;
        assert.ok(phase === 0 ? h > 0.05 : h < -0.05);
        assert.equal(model.root.position.length(), 0);
      }
    }
  }));

test("brace follows the closing wave and stays bounded on fast drops", () => {
  // At the same height, a rising face calls for earlier preparation.
  assert.ok(landingBrace(0.8, -7) > landingBrace(0.8, -3));
  assert.equal(landingBrace(0.12, 1), 0);
  assert.equal(landingBrace(0, -7), 0);
  assert.equal(landingBrace(2, -30), 0);
  for (const speed of [-0.1, -1, -3, -10, -30]) {
    let previous = 0;
    for (let i = 200; i > 0; i--) {
      const next = landingBrace(i / 100, speed);
      assert.ok(next >= previous && next <= 1);
      previous = next;
    }
  }
});

test("the headband keeps its phase when accelerating late in a ride", () =>
  withCanvas(() => {
    const { model, run, part } = rig();
    model.mapOutfit();
    run({ elapsed: 1200, speed: 5 }, false, 1);
    const tie = part("tie");
    const start = tie.quaternion.clone();
    run({ speed: 14 }, false, 1 / 120, 120);
    assert.ok(start.angleTo(tie.quaternion) < 0.09);
  }));
