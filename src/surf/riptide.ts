import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
import {
  shortboard,
  deckHeight,
  gripPoint,
  railPoint,
  atlasLivery,
} from "./board";
import { findBoard, findRider } from "./loadout";
import { riderHand } from "./riderHand";
import { paddlePhase } from "./paddlePhase";
import type { Ride } from "./ride";

type Ring = [number, number, number, number?];
export function surfer() {
  const root = new T.Group();
  let boardId = findBoard("compass").id;
  let board = shortboard(boardId);
  root.add(board);
  // Cosmetics are swapped on demand: don't leave a second or third rig in
  // the scene. Dispose only resources owned exclusively by the replaced board.
  function releaseBoard(group: T.Group) {
    const materials = new Set<T.Material>(),
      textures = new Set<T.Texture>();
    const geometries = new Set<T.BufferGeometry>();
    group.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      geometries.add(obj.geometry);
      const list: T.Material[] = Array.isArray(obj.material)
        ? obj.material
        : [obj.material];
      for (const m of list) materials.add(m);
    });
    for (const mat of materials) {
      if (mat instanceof T.MeshStandardMaterial && mat.map)
        textures.add(mat.map);
      mat.dispose();
    }
    for (const tex of textures) tex.dispose();
    for (const geom of geometries) geom.dispose();
  }
  const material = (color: number, roughness = 0.78) =>
    new T.MeshStandardMaterial({ color, roughness });
  const skin = material(0xbf7049, 0.66),
    trim = material(0xffcb3c),
    hair = material(0x13192b, 0.54);
  const torso = new T.Group();
  torso.name = "rig:torso";
  root.add(torso);
  collar(torso);
  const head = new T.Group();
  head.name = "rig:head";
  torso.add(head);
  head.position.y = 0.463;
  const portraitKit = portrait(head, skin, trim, hair);
  const styles = {
    ember: new T.Group(),
    kelp: new T.Group(),
    glacier: new T.Group(),
  };
  styles.ember.name = "hair:tied";
  styles.kelp.name = "hair:curls";
  styles.glacier.name = "gear:hood";
  head.add(styles.ember, styles.kelp, styles.glacier);
  breaker(styles.kelp);
  styles.kelp.visible = styles.glacier.visible = false;
  const knot = new T.Mesh(new T.SphereGeometry(1, 16, 12), hair);
  knot.scale.set(0.071, 0.063, 0.067);
  knot.position.set(0, 0.305, -0.104);
  const band = new T.Mesh(new T.TorusGeometry(0.05, 0.01, 8, 24), trim);
  band.position.set(0, 0.278, -0.068);
  band.rotation.x = 0.62;
  styles.ember.add(knot, band);
  const hood = new T.Mesh(new T.SphereGeometry(1, 32, 20), material(0x1c304b));
  hood.position.set(0, 0.209, -0.033);
  hood.scale.set(0.114, 0.13, 0.134);
  const seam = new T.Mesh(new T.TorusGeometry(1, 0.042, 8, 36), trim);
  seam.position.set(0, 0.21, 0.043);
  seam.scale.set(0.096, 0.11, 0.1);
  styles.glacier.add(hood, seam);
  // Solve into lightweight joint markers. Only the continuous suit is drawn.
  const joint = () => {
    const marker = new T.Group();
    root.add(marker);
    return marker;
  };
  const legs = [-1, 1].map((side) => {
    const thigh = joint(),
      calf = joint();
    const foot = new T.Group();
    foot.name = `rig:${side === 1 ? "front" : "rear"}-foot`;
    thigh.name = `${foot.name}:thigh`;
    calf.name = `${foot.name}:calf`;
    root.add(foot);
    const z = side * 0.49;
    foot.position.set(side * 0.044, deckHeight(z) + 0.015, z);
    foot.rotation.y = side === 1 ? 1.08 : 1.42;
    boot(foot, side);
    return { side, thigh, calf, foot };
  });
  const arms = [-1, 1].map((side) => {
    const upper = joint(),
      fore = joint();
    const hand = new T.Group();
    hand.name = `rig:${side === 1 ? "rear" : "front"}-hand`;
    upper.name = `${hand.name}:upper`;
    fore.name = `${hand.name}:fore`;
    root.add(hand);
    const handSkin = skin.clone();
    handSkin.vertexColors = true;
    const { mesh, flex } = riderHand(side, handSkin);
    hand.add(mesh);
    return { side, upper, fore, hand, digits: mesh, flex };
  });
  const textile = printSuit();
  const shell = suit(torso, arms, legs, textile);
  root.add(shell.mesh);
  const power = powerKit(root, arms, textile, portraitKit.signal);
  let leash = footing(boardId);
  root.add(leash);
  const up = new T.Vector3(0, 1, 0),
    delta = new T.Vector3(),
    hip = new T.Vector3(),
    ankle = new T.Vector3(),
    knee = new T.Vector3(),
    shoulder = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3(),
    bend = new T.Vector3(),
    direction = new T.Vector3(),
    grabTarget = new T.Vector3(),
    palmAxes = new T.Matrix4(),
    palmUp = new T.Vector3(),
    palmAcross = new T.Vector3(),
    palmNormal = new T.Vector3();
  function segment(mesh: T.Object3D, a: T.Vector3, b: T.Vector3) {
    delta.subVectors(a, b);
    mesh.position.copy(b);
    mesh.scale.y = delta.length();
    mesh.quaternion.setFromUnitVectors(up, delta.normalize());
  }
  function solve(
    a: T.Vector3,
    b: T.Vector3,
    aim: T.Vector3,
    first: number,
    second: number,
    out: T.Vector3,
  ) {
    direction.subVectors(b, a);
    const distance = Math.max(0.001, direction.length());
    direction.divideScalar(distance);
    bend.copy(aim).addScaledVector(direction, -aim.dot(direction)).normalize();
    const along = Math.min(
      first,
      (first * first - second * second + distance * distance) / (2 * distance),
    );
    return out
      .copy(a)
      .addScaledVector(direction, along)
      .addScaledVector(
        bend,
        Math.sqrt(Math.max(0.0001, first * first - along * along)),
      );
  }
  const forwardKnee = new T.Vector3(),
    elbowAim = new T.Vector3(),
    gaze = new T.Euler(0, 0, 0, "YXZ"),
    deltaRotation = new T.Quaternion(),
    neck = new T.Quaternion(),
    wristRotation = new T.Euler(0, 0, 0, "YXZ"),
    grabRotation = new T.Quaternion().setFromEuler(
      new T.Euler(0.31, -Math.PI / 2, 0, "YXZ"),
    ),
    carryRotation = new T.Quaternion().setFromEuler(
      new T.Euler(-1.96, -Math.PI / 2, 0, "YXZ"),
    );
  let smoothTuck = 0.22,
    smoothLean = 0,
    sightline = 0,
    tubeSide = 0,
    ribbonPitch = 0,
    ribbonBank = 0,
    smoothGrab = 0,
    smoothSwitch = 0,
    twist = 0,
    previousSpin = 0,
    impact = 0,
    settle = 0,
    balancePhase = 0,
    armLoad = 0,
    spread = 1,
    lastElapsed = -1;
  let grip = gripPoint(boardId);
  const lowerRail = () => railPoint(boardId, 0, 0.351, Math.PI).x;
  let carryRail = lowerRail();
  const response = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
  let atlas = false;
  function setBoard(boardKey: string) {
    const deck = findBoard(boardKey);
    if (deck.id === boardId) return board;
    const next = shortboard(deck.id);
    if (atlas) prepareMapBoard(next);
    next.visible = board.visible;
    next.position.copy(board.position);
    next.quaternion.copy(board.quaternion);
    const casts = board.children[0].castShadow;
    next.traverse((part) => {
      if (part instanceof T.Mesh) part.castShadow = casts;
    });
    root.remove(board);
    releaseBoard(board);
    board = next;
    boardId = deck.id;
    root.remove(leash);
    const onDeck = leash.visible;
    releaseBoard(leash);
    leash = footing(boardId);
    leash.visible = onDeck;
    root.add(leash);
    grip = gripPoint(boardId);
    carryRail = lowerRail();
    root.add(board);
    return board;
  }
  function setLoadout(riderKey: string, boardKey: string) {
    const look = findRider(riderKey);
    for (const [key, style] of Object.entries(styles))
      style.visible = key === look.id;
    skin.color.setHex(look.skin);
    hair.color.setHex(look.hair);
    trim.color.setHex(look.trim);
    portraitKit.complexion.color.copy(skin.color);
    for (const a of arms)
      (a.digits.material as T.MeshStandardMaterial).color.copy(skin.color);
    setBoard(boardKey);
  }
  const fabricTails = [pennant(head, -1), pennant(head, 1)];
  const ties = fabricTails.map((t) => t.mesh);
  const deckMaterials = new Set<T.Material>();
  function prepareMapBoard(deck: typeof board) {
    atlasLivery(deck);
    deckMaterials.clear();
    deck.traverse((node) => {
      if (node instanceof T.Mesh) {
        for (const mat of [node.material].flat()) {
          mat.alphaHash = true;
          deckMaterials.add(mat);
        }
      }
    });
  }
  const { lerp, smoothstep } = T.MathUtils;
  // Called after pose(), so transitions use the moving rider's actual stance,
  // including the last carve, instead of interpolating from a fixed idle rig.
  const poseTarget = new T.Vector3(),
    poseAngles = new T.Euler(0, 0, 0, "YXZ");
  function relax(sit: number, paddle: number, time: number, strokeTime = time) {
    const mix = Math.min(1, sit + paddle);
    if (mix <= 0) return;
    const prone = paddle / (sit + paddle);
    const breath = Math.sin(time * 1.68);
    const glance = Math.sin(0.52 * time);
    const cycle = paddlePhase(strokeTime);
    const pull = Math.sin(cycle);
    // Brace over the rails midway through the pop-up. Once seated keep
    // the pelvis on the deck, with the breathing motion in the shoulders.
    const brace = 4 * mix * (1 - mix);
    const z = lerp(-0.11, -0.17, prone);
    torso.position.lerp(
      poseTarget.set(0, deckHeight(z) + lerp(0.155, 0.145, prone), z),
      mix,
    );
    torso.position.z += 0.085 * brace;
    torso.rotation.x =
      lerp(
        torso.rotation.x,
        lerp(
          0.085 + 0.023 * breath - 0.24 * root.rotation.x,
          1.37 + 0.018 * Math.cos(2 * cycle),
          prone,
        ),
        mix,
      ) +
      0.34 * brace;
    torso.rotation.y = lerp(
      torso.rotation.y,
      lerp(0.09 * glance, 0.066 * Math.cos(cycle), prone),
      mix,
    );
    torso.rotation.z = lerp(
      torso.rotation.z,
      lerp(
        -0.38 * root.rotation.z + 0.035 * Math.sin(time),
        -0.16 * pull,
        prone,
      ),
      mix,
    );
    torso.updateMatrix();

    // Keep sight of the horizon independently of alternating shoulder roll.
    gaze.set(
      lerp(0.025 + 0.045 * breath, 0.23 + 0.04 * Math.cos(2 * cycle), prone) -
        0.47 * root.rotation.x,
      lerp(
        0.45 * glance + 0.13 * Math.sin(1.28 * time),
        0.18 * smoothLean,
        prone,
      ),
      -0.5 * root.rotation.z,
    );
    neck
      .copy(torso.quaternion)
      .invert()
      .multiply(deltaRotation.setFromEuler(gaze));
    head.quaternion.slerp(neck, mix);
    for (const tie of ties)
      tie.rotation.x = lerp(
        tie.rotation.x,
        0.22 + 0.12 * prone + 0.04 * breath,
        mix,
      );
    for (const tail of fabricTails) tail.fly(time, 0.16 * prone, 0);
    // The standing ankle loop is submerged with the foot or under the shin.
    if (mix > 0.02) leash.visible = false;
    for (const l of legs) {
      const side = -l.side;
      const swing = Math.sin(1.85 * time + side);
      hip.set(0.12 * side, -0.046, 0).applyMatrix4(torso.matrix);
      ankle
        .set(0, 0.095, 0)
        .applyQuaternion(l.foot.quaternion)
        .add(l.foot.position);
      // Open each knee first, then lower the feet outside the widest rail.
      // When prone the knees rest on deck and the ankles flutter above the pad.
      poseTarget.set(
        side * lerp(0.476 + 0.018 * swing, 0.145, prone),
        lerp(-0.25, 0.248 + 0.052 * (1 + side * pull), prone),
        lerp(0.005 + 0.07 * swing, -0.998 + 0.014 * side * pull, prone),
      );
      ankle.lerp(poseTarget, mix);
      ankle.y += brace * lerp(0.17, 0.11, prone);
      ankle.x +=
        side *
        (brace * lerp(0.225, 0.125, prone) + 0.98 * prone * (1 - prone) * mix);
      ankle.y += 0.66 * prone * (1 - prone) * mix;
      delta.subVectors(ankle, hip).clampLength(0.12, 0.813);
      ankle.copy(hip).add(delta);
      forwardKnee
        .set(0.86, 0.25, 0.5 * l.side)
        .lerp(
          poseTarget.set(
            side * lerp(0.52, 0.26, prone),
            lerp(0.53, -0.28, prone),
            1,
          ),
          mix,
        );
      solve(hip, ankle, forwardKnee, 0.405, 0.409, knee);
      // The prone knee is supported by the board, rather than free to
      // fold below it when a foot kicks up.
      if (paddle > 0) {
        poseTarget.set(side * 0.126, deckHeight(-0.62) + 0.084, -0.62);
        delta.subVectors(poseTarget, hip).setLength(0.405);
        knee.lerp(poseTarget.copy(hip).add(delta), paddle);
        // Swing around the rail rather than shortening the leg while
        // bringing the knee back underneath the body.
        knee.x += side * 0.8 * paddle * (1 - paddle);
        delta.subVectors(knee, hip).setLength(0.405);
        knee.copy(hip).add(delta);
        delta.subVectors(ankle, knee).setLength(0.409);
        ankle.copy(knee).add(delta);
      }
      segment(l.thigh, hip, knee);
      segment(l.calf, knee, ankle);

      poseAngles.set(
        lerp(0.62 + 0.08 * swing, 0.21 + 0.11 * side * pull, prone),
        side * lerp(0.18, Math.PI - 0.09, prone),
        0.08 * side,
      );
      l.foot.quaternion.slerp(deltaRotation.setFromEuler(poseAngles), mix);
      l.foot.position
        .set(0, -0.095, 0)
        .applyQuaternion(l.foot.quaternion)
        .add(ankle);
    }

    for (const a of arms) {
      const side = a.side;
      const stroke = side * pull;
      const reach = side * Math.cos(cycle);
      const recovery = Math.max(0, -stroke);
      shoulder.set(side * 0.178, 0.369, 0.005).applyMatrix4(torso.matrix);
      // Each hand spears in ahead of the shoulder, sweeps towards the hip
      // under water and returns above the rail with the elbow leading.
      poseTarget.copy(shoulder);
      poseTarget.x += side * (0.205 + 0.13 * recovery + 0.03 * stroke);
      poseTarget.y -= 0.205 + 0.256 * stroke;
      poseTarget.z += 0.42 * reach + 0.044;
      const skim = smoothstep(side * glance, 0.48, 0.97);
      wrist
        .set(
          side * (0.265 + 0.15 * skim),
          0.152 - 0.06 * skim,
          -0.25 + 0.025 * breath + 0.085 * skim,
        )
        .lerp(poseTarget, prone);
      wrist.lerp(poseTarget.set(side * 0.26, 0.17, 0.24), brace * 0.68);
      wrist.lerp(a.hand.position, 1 - mix);
      delta.subVectors(wrist, shoulder).clampLength(0.15, 0.567);
      wrist.copy(shoulder).add(delta);
      elbowAim
        .set(-0.65, 0.18, -side * 0.62)
        .lerp(poseTarget.set(side, 0.1 + 0.77 * prone, -1 + 0.64 * prone), mix);
      solve(shoulder, wrist, elbowAim, 0.287, 0.287, elbow);
      segment(a.upper, shoulder, elbow);
      segment(a.fore, elbow, wrist);

      a.hand.position.copy(wrist);
      poseAngles.set(
        lerp(-1.19 + 0.55 * skim, -1.02 * reach - 0.23 * recovery, prone),
        -0.16 * side,
        side * 0.09,
      );
      a.hand.quaternion.slerp(deltaRotation.setFromEuler(poseAngles), mix);
      a.flex(0.18 + 0.19 * prone * Math.max(0, stroke));
    }
    shell.fit();
    if (mix > 0.2) power.fins.visible = false;
  }

  return {
    root,
    relax,
    hands: arms.map((arm) => arm.hand),
    setLoadout,
    setBoard,
    setPower: power.setPower,
    mapOutfit() {
      if (atlas) return;
      setLoadout("kelp", "compass");
      atlas = true;
      prepareMapBoard(board);
      skin.color.setHex(0xc17a52);
      hair.color.setHex(0x13182e);
      portraitKit.complexion.color.copy(skin.color);
      for (const a of arms)
        (a.digits.material as T.MeshStandardMaterial).color.copy(skin.color);

      torso.scale.set(1.065, 1.09, 1.09);
      head.position.y = 0.458;
      head.scale.setScalar(1.015);
      root.traverse((part) => {
        if (part instanceof T.Mesh) part.castShadow = true;
      });
    },
    pose(
      r: Ride & { switchStance?: boolean },
      hold: boolean,
      dt: number,
      cover: number,
      wallSide: number,
      waterLoad = 0,
      beach = 0,
      phase = 0,
      stride = 0,
      floater = 0,
      inversion = 0,
      carryBoard = 1,
      weaponGrip = 0,
      recoil = 0,
      rest?: { sit: number; paddle: number; strokeTime: number },
    ) {
      // Unweight the leading foot, step clear, then draw the near rail
      // under the arm. Run the same motion in reverse on re-entry.
      const stand = smoothstep(beach, 0.14, 0.94);
      const pickup = smoothstep(beach, 0.46, 1);
      // Both directions pass through the same airborne pose. Use the
      // transition phase so turning back midway cannot restart the hop.
      const hopTime = T.MathUtils.clamp((beach - 0.045) / 0.42, 0, 1);
      const hop = atlas ? 4 * hopTime * (1 - hopTime) : 0;
      const swing = Math.sin(phase) * stride;
      const support = -Math.cos(phase) * stride;
      const bounce = Math.cos(phase * 2) * stride;
      const dip = Math.sin(stand * Math.PI);
      const stoop =
        smoothstep(beach, 0.2, 0.51) * (1 - smoothstep(beach, 0.56, 0.93));
      // In a missed landing the rider slips heel-side, then catches
      // the displaced rail to climb back on. Drive the whole sequence
      // from physics recovery so a restart cannot leave a stale pose.
      const fall =
        atlas && r.recovery > 0
          ? (1 - smoothstep(r.recovery, 0.66, 0.85)) *
            smoothstep(r.recovery, 0, 0.51)
          : 0;
      // Push the torso out first, then plant the leading boot while the
      // trailing leg is still hanging below the surface.
      const pull = fall * (1 - smoothstep(r.recovery, 0.26, 0.53));
      leash.visible = true;
      if (atlas) {
        const opacity = lerp(1, carryBoard, pickup);
        board.visible = opacity > 0.001;
        for (const material of deckMaterials) material.opacity = opacity;
        leash.visible = beach < 0.025 && fall < 0.025;
        board.rotation.set(
          (-0.072 + 0.036 * swing) * pickup - 0.11 * fall,
          (0.07 + 0.045 * support) * pickup + 0.2 * fall,
          (1.84 + 0.045 * support) * pickup + 0.42 * fall - 0.16 * pull,
        );
        board.position.set(
          -0.535 * smoothstep(beach, 0.26, 0.46) +
            (0.122 - 0.028 * support) * pickup +
            0.46 * fall,
          (1.015 + 0.028 * bounce) * pickup,
          -0.06 * dip + 0.08 * fall + 0.05 * swing * pickup,
        );
      }
      // Steering is in travel space; the skeleton lives in board space. When
      // a 180 lands, the same turn must still move the rider into the carve.
      const stance = r.switchStance ? -1 : 1;
      const airborne = r.air > 0;
      const lean = r.lean * stance * (airborne ? 0.48 : 1);
      const wall = wallSide * stance;
      // Distinct phases: load the rails, extend on pop, tuck in flight, then
      // brace before contact. The last two use actual vertical motion, not an
      // arbitrary animation timer, including when a swell rises underneath.
      const launch = airborne
        ? T.MathUtils.smoothstep(r.vertical, 1.0, 3.7) *
          (1 - T.MathUtils.smoothstep(r.air, 0.18, 0.66))
        : 0;
      const brace = airborne
        ? T.MathUtils.smoothstep(-r.vertical, 0.1, 2.2) *
          (1 - T.MathUtils.smoothstep(r.air, 0.18, 0.95))
        : 0;
      const reach = airborne && hold ? 1 - brace : 0;
      // A new ride reuses the model. Clear the old stunt pose instead of
      // carrying its impact or switch stance into the dock/locker preview.
      const reset = lastElapsed < 0 || r.elapsed < lastElapsed;
      if (r.elapsed < lastElapsed) {
        smoothTuck = 0.22;
        smoothLean = lean;
        smoothGrab = reach;
        smoothSwitch = Number(stance < 0);
        impact = settle = 0;
        balancePhase = 0;
        armLoad = 0;
        spread = Number(!airborne);
        twist = 0;
        previousSpin = r.spin;
      }
      // Fade the signed pressure instead of snapping the arms across the
      // chest when the rider changes direction under the lip.
      const pressure = airborne || r.recovery ? 0 : wall * cover;
      tubeSide = reset
        ? pressure
        : lerp(tubeSide, pressure, response(pressure ? 17 : 10, dt));
      const pocket = atlas
        ? Math.abs(tubeSide) * (1 - stand) * (1 - fall) * spread
        : 0;
      const bankSide = Math.sign(tubeSide);
      lastElapsed = r.elapsed;
      // Keep the felt impact for a short moment after the physical impulse
      // fades. The rider compresses quickly under load and recovers gradually.
      impact = Math.max(r.compression, impact * Math.exp(-5.2 * dt));
      // The hips take the impulse first. Let the shoulders and hands
      // catch up as the knees extend and the board trims forward again.
      settle += (impact - settle) * response(8, dt);
      const rebound = atlas ? (settle - impact) * (1 - stand) * (1 - fall) : 0;
      smoothSwitch += (Number(stance < 0) - smoothSwitch) * response(7, dt);
      smoothLean += (lean - smoothLean) * response(5.5, dt);
      smoothGrab +=
        (reach - smoothGrab) * response(reach > smoothGrab ? 19 : 22, dt);
      // The head spots the turn, the shoulders wind, and the arms come
      // toward the chest during rotation. Don't read heading: a tight carve
      // or a switch landing isn't an aerial spin.
      const spinRate = airborne && dt > 0 ? (r.spin - previousSpin) / dt : 0;
      previousSpin = r.spin;
      const spinning =
        T.MathUtils.clamp(spinRate / 5.4, -1, 1) *
        (1 - brace) *
        (1 - smoothGrab);
      twist += (spinning - twist) * response(spinning ? 12 : 16, dt);
      const pace = T.MathUtils.smoothstep(r.speed, 3, 15);
      // Integrate the rhythm. Multiplying elapsed time by a changing speed
      // makes breathing jitter after a long ride.
      balancePhase += dt * (2.4 + pace * 2.1);
      armLoad += (r.charge - armLoad) * response(17, dt);
      spread += (Number(!airborne) - spread) * response(14, dt);
      // Up the Kraken's arms and steep wave faces the board pitches
      // nose-up. Lead with the chest and trail a hand for balance.
      const climb = atlas
        ? smoothstep(-root.rotation.x * stance, 0.18, 0.72) *
          spread *
          (1 - stand) *
          (1 - fall)
        : 0;
      const groundTuck =
        0.15 +
        waterLoad +
        0.2 * pace +
        0.61 * r.charge +
        0.22 * Math.abs(lean) +
        0.74 * impact +
        0.52 * (atlas ? pocket : cover) +
        0.4 * floater +
        0.24 * climb;
      // Pull the legs in while rotating, release them before contact.
      const coil = atlas ? Math.abs(twist) : 0;
      let airTuck = T.MathUtils.lerp(0.55 + 0.19 * coil, 0.13, launch);
      airTuck = T.MathUtils.lerp(airTuck, 0.96, smoothGrab);
      airTuck = lerp(airTuck, 1, inversion);
      airTuck = lerp(airTuck, 0.69, brace);
      const target = T.MathUtils.clamp(airborne ? airTuck : groundTuck, 0.1, 1);
      const rate = launch > 0.1 ? 24 : target > smoothTuck ? 20 : 8.5;
      smoothTuck += (target - smoothTuck) * response(rate, dt);
      const tuck = smoothTuck;
      const rhythm =
        Math.sin(balancePhase) * 0.009 * (airborne ? 0 : 1 - impact);
      const counter = T.MathUtils.clamp(lean - smoothLean, -0.8, 0.8);
      // Feet remain pinned to the deck. Vary the pelvis and shoulder position
      // relative to them for real weight transfer instead of scaling the rig.
      const weight = smoothLean * (atlas ? 0.168 : 0.137) + counter * 0.095;
      const carve = smoothstep(Math.abs(smoothLean), 0.2, 0.94) * spread;
      const travel = 1 - 2 * smoothSwitch;
      torso.position.set(
        -0.042 +
          weight +
          (atlas ? pocket * bankSide : cover * wall) * 0.085 +
          0.075 * smoothGrab,
        0.85 - 0.4 * tuck + rhythm - 0.035 * smoothGrab,
        -0.023 +
          stance * (0.025 * pace - 0.062 * r.charge + 0.075 * launch) +
          0.02 * smoothGrab,
      );
      torso.rotation.order = "YXZ";
      torso.rotation.set(
        0.14 + tuck * 0.51 + smoothGrab * 0.12 - launch * 0.07,
        1.17 +
          smoothSwitch * 0.67 -
          lean * 0.26 -
          counter * 0.3 +
          smoothGrab * 0.14 +
          twist * 0.23,
        -lean * 0.19 - (atlas ? pocket * bankSide : cover * wall) * 0.16,
      );
      if (atlas) {
        // Set the tail into the wave, then drive over the front knee as
        // the rail releases. Counter-rotate the shoulders before the hips.
        torso.position.z +=
          travel * (0.048 * pace - 0.116 * carve - 0.05 * impact) * spread;
        // On release, drive out of the bottom turn over the front foot.
        // Only use the unloading edge, so reversing rails never adds a
        // second squat when the surfer crosses the stringer.
        const release =
          Math.max(0, Math.abs(smoothLean) - Math.abs(lean)) * spread;
        torso.position.z +=
          travel * (0.19 * release + 0.075 * rebound + 0.12 * climb);
        torso.position.y += 0.095 * release - 0.065 * carve;
        torso.rotation.x += 0.18 * rebound + 0.14 * release;
        // Lean forward into the tube. Shift the hips toward the wall
        // while the leading shoulder ducks and points down the open line.
        torso.position.z += travel * (0.115 * floater + 0.117 * pocket);
        torso.position.y -= pocket * 0.053;
        torso.rotation.z -= travel * 0.26 * pocket;
        // Fold around the hips through the inverted part of a rodeo.
        // Keep the feet on the deck and the grabbing hand on the rail.
        torso.position.y -= 0.056 * inversion;
        torso.rotation.x += 0.14 * floater + 0.155 * inversion;
        torso.position.lerp(
          delta.set(
            0.025 - 0.035 * support,
            0.892 -
              0.035 * stride +
              0.032 * bounce +
              0.006 * Math.sin(balancePhase),
            0,
          ),
          stand,
        );
        torso.position.y += 0.245 * hop - 0.105 * dip - 0.155 * stoop;
        torso.rotation.x =
          lerp(
            torso.rotation.x + 0.03 + 0.51 * Math.min(lean, 0) * spread,
            0.085 + 0.093 * stride,
            stand,
          ) +
          0.23 * dip;
        torso.rotation.y = lerp(
          lerp(
            torso.rotation.y - 0.24 - 0.14 * lean + 0.16 * twist,
            Math.PI / 2 -
              0.63 * travel +
              (0.23 * lean + 0.22 * counter) * travel,
            spread,
          ),
          -0.14 * swing,
          stand,
        );
        torso.rotation.z =
          lerp(
            torso.rotation.z -
              0.12 * lean -
              travel * (0.12 * carve - 0.22 * climb),
            0.043 * support,
            stand,
          ) +
          0.12 * dip +
          0.56 * stoop;
        if (fall > 0) {
          torso.position.lerp(delta.set(-0.24, -0.155, -0.08), fall);
          torso.position.y += 0.17 * pull;
          torso.position.x += 0.115 * pull;
          torso.rotation.x = lerp(torso.rotation.x, 0.92, fall) + 0.16 * pull;
          torso.rotation.y = lerp(torso.rotation.y, 1.33, fall);
          torso.rotation.z = lerp(torso.rotation.z, -0.08, fall);
        }
      }
      torso.updateMatrix();
      head.rotation.set(
        -0.11 - tuck * 0.15 - launch * 0.12 + smoothGrab * 0.19 + brace * 0.08,
        -0.89 +
          smoothSwitch * 1.78 +
          lean * 0.32 -
          counter * 0.22 -
          smoothGrab * 0.12 +
          twist * 0.37,
        0.04 + lean * 0.18,
      );
      if (atlas) {
        head.rotation.x = lerp(head.rotation.x, -0.065, stand) + 0.22 * dip;
        head.rotation.y = lerp(head.rotation.y + 0.14 + 0.32 * lean, 0, stand);
        head.rotation.z *= 1 - stand;
        // Keep eyes on the landing in the tuck and chin above the foam.
        head.rotation.x = lerp(
          head.rotation.x - 0.29 * smoothGrab - 0.12 * coil,
          -0.72,
          fall,
        );
        head.rotation.y = lerp(head.rotation.y + 0.19 * twist, -0.26, fall);
        // Spot the exit independently of board roll. Keep a little bank
        // in the gaze while the legs absorb the changing wave slope.
        // The gaze leads the carve. Limit the angular swing on an abrupt
        // countersteer and look through the opening under a breaking crest.
        const look =
          (0.43 * lean + 0.22 * counter) * (1 - 0.64 * pocket) -
          0.22 * pocket * bankSide;
        sightline = reset ? look : lerp(sightline, look, response(23, dt));
        gaze.set(
          lerp(
            0.08 + 0.09 * tuck - 0.6 * root.rotation.x * travel - 0.17 * pocket,
            0.04,
            stand,
          ) +
            0.38 * dip,
          lerp(Math.PI / 2 - travel * (1.47 - sightline), 0, stand),
          -0.65 * root.rotation.z * travel * (1 - stand),
        );
        neck
          .copy(torso.quaternion)
          .invert()
          .multiply(deltaRotation.setFromEuler(gaze));
        head.quaternion.slerp(neck, Math.max(spread, stand) * (1 - fall));
        head.rotateX(0.29 * inversion);
        // Fabric trails the change of heading, rises in the slipstream
        // and settles against the shoulders once the rider steps ashore.
        const windPitch = lerp(
          0.81 +
            0.52 * pace -
            0.29 * Math.tanh(r.vertical * 0.5) +
            0.28 * impact +
            0.16 * pocket,
          0.29 + 0.34 * stride + 0.14 * bounce,
          stand,
        );
        const windBank =
          -0.43 * smoothLean * travel - 0.42 * twist - 0.2 * counter * travel;
        ribbonPitch = reset
          ? windPitch
          : lerp(ribbonPitch, windPitch, response(10, dt));
        ribbonBank = reset
          ? windBank
          : lerp(ribbonBank, windBank, response(8, dt));
        for (let j = 0; j < ties.length; j++) {
          fabricTails[j].fly(
            r.elapsed,
            pace * (1 - stand) * (1 - fall),
            ribbonBank,
          );
          const flutter = Math.sin(11 * r.elapsed + j * 1.7);
          ties[j].rotation.set(
            lerp(ribbonPitch, 0.34, fall) +
              flutter * (0.055 + 0.15 * pace) * (1 - fall),
            0,
            (j ? 1 : -1) * 0.29 +
              ribbonBank * (1 - fall) +
              0.095 * Math.sin(7 * r.elapsed + j),
            "ZXY",
          );
        }
      }
      for (const l of legs) {
        if (atlas) {
          const front = l.side === 1;
          const plant = front
            ? smoothstep(beach, 0.02, 0.51)
            : smoothstep(beach, 0.31, 0.91);
          const lift = Math.sin(Math.PI * plant);
          const z = l.side * 0.49;
          // During contact the boot travels back at the map's walking
          // speed (1.09 units/s, 0.32 units/m, 13 rad/s). Match the slope
          // at either end of the swing so the toe rolls off without a snap.
          const step = l.side * Math.sin(phase);
          const flight = Math.max(0, l.side * Math.cos(phase));
          const reach = 1.09 / (0.32 * 13);
          const offset =
            flight > 0
              ? step * reach * (Math.PI / 2 + flight)
              : Math.asin(step) * reach;
          l.foot.position.set(
            lerp(
              l.side * 0.044,
              -l.side * 0.107,
              front ? smoothstep(beach, 0.37, 0.51) : plant,
            ) +
              0.19 * lift,
            lerp(
              deckHeight(z) + (front ? 0.002 : 0.014),
              0.006 + flight * stride * (0.156 - 0.071 * step),
              plant,
            ) +
              0.163 * lift +
              0.255 * hop,
            lerp(z, offset * stride, plant) + 0.07 * lift,
          );
          l.foot.rotation.set(
            0.23 * lift + flight * stride * plant * (0.29 - 0.55 * step),
            lerp(front ? 1.08 : 1.42, -l.side * 0.075, plant),
            0,
            "YXZ",
          );
          const remount =
            l.side === stance ? fall - 0.38 * pull : fall + 0.23 * pull;
          l.foot.position.lerp(
            delta.set(-0.405, -0.695, l.side * 0.26),
            remount,
          );
        }
        hip.set(-l.side * 0.12, -0.046, 0).applyMatrix4(torso.matrix);
        ankle
          .set(0, 0.095, 0)
          .applyQuaternion(l.foot.quaternion)
          .add(l.foot.position);
        forwardKnee.set(0.86, 0.19 + 0.15 * tuck, l.side * (0.5 - 0.13 * tuck));
        if (atlas) {
          // The trailing knee folds towards the stringer instead of
          // mirroring the leading knee out towards the tail.
          forwardKnee.z += travel * (0.25 + 0.25 * carve) * (1 - smoothGrab);
          forwardKnee.y += 0.28 * inversion;
          forwardKnee.z +=
            travel *
            (l.side * travel < 0 ? 0.26 : -0.09) *
            impact *
            (1 - stand);
          forwardKnee.lerp(delta.set(-0.08 * l.side, 0.2, 1), stand);
        }
        solve(hip, ankle, forwardKnee, 0.405, 0.409, knee);
        segment(l.thigh, hip, knee);
        segment(l.calf, knee, ankle);
      }
      for (const a of arms) {
        shoulder.set(a.side * 0.178, 0.369, 0.005).applyMatrix4(torso.matrix);
        // Let the lead arm describe the turn and open both arms for the
        // drop onto the wave. The shoulders anticipate the rail change.
        const lead = -a.side * stance;
        wrist
          .copy(shoulder)
          .add(
            delta.set(
              0.12 +
                lean * (0.14 + lead * 0.08) +
                counter * 0.2 -
                (a.side === -1 ? 0.1 * smoothGrab : 0),
              -0.25 -
                tuck * 0.09 +
                a.side * lean * 0.13 +
                0.16 * launch +
                0.17 * brace +
                0.16 * impact +
                (a.side === -1 ? 0.14 * smoothGrab : 0),
              -a.side *
                (0.4 -
                  0.09 * tuck +
                  0.065 * Math.abs(lean) +
                  0.085 * brace +
                  0.04 * launch),
            ),
          );
        // The trailing hand reaches toward the barrel wall. A grab closes
        // over the selected board's actual toe rail, then releases in time
        // for landing. The wrist stops above the hull so fingers meet it.
        if (Math.abs(twist) > 0.002) {
          // Pull the elbows in as on a real half-turn. Lead with one
          // shoulder so opposite rotations don't read as the same trick.
          grabTarget
            .set(-a.side * 0.07, 0.27 + a.side * twist * 0.052, 0.215)
            .applyMatrix4(torso.matrix);
          wrist.lerp(grabTarget, Math.abs(twist) * 0.82);
        }
        if (!atlas && cover > 0 && a.side === stance) {
          grabTarget.set(wall * 0.62, 0.42, -stance * 0.24);
          wrist.lerp(grabTarget, T.MathUtils.clamp(cover, 0, 1) * 0.78);
        }
        if (smoothGrab > 0.003 && a.side === 1) {
          grabTarget.copy(grip).add(delta.set(-0.002, 0.105, 0.004));
          wrist.lerp(grabTarget, smoothGrab);
        }
        const inside = Math.max(0, a.side * lean);
        const skim = atlas
          ? inside * carve * (1 - stand) * (1 - fall) * (1 - armLoad)
          : 0;
        if (atlas) {
          // The free hand fans out above the leading shoulder, giving the
          // grab a distinct silhouette even directly behind the rider.
          if (a.side === -1 && smoothGrab > 0) {
            grabTarget.copy(shoulder).add(delta.set(-0.39, 0.27, 0.28));
            wrist.lerp(grabTarget, smoothGrab);
          }
          // The inside hand drops toward the foam. Let the outside arm
          // reach across the board and trail the drop for balance.
          const outside = Math.max(0, -a.side * lean) * carve;
          wrist.x += a.side * (0.42 * outside - 0.16 * rebound);
          wrist.y += 0.1 * outside - 0.23 * rebound - lead * 0.13 * climb;
          wrist.z +=
            travel *
            (0.13 * counter * a.side + 0.16 * rebound + 0.14 * lead * climb);
          wrist.x +=
            (0.235 * a.side +
              0.072 * lean +
              0.033 * Math.sin(balancePhase + a.side)) *
            spread;
          wrist.y += (0.145 - 0.31 * lean * a.side - 0.105 * armLoad) * spread;
          wrist.y += 0.26 * floater - 0.185 * inside * carve;
          wrist.z -= a.side * 0.14 * floater;
          wrist.z += 0.18 * a.side * inside * carve - 0.27 * armLoad * travel;
          // Trail the rear palm along the face. Keep the other hand
          // forward, inside the lip, rather than spreading both elbows.
          if (pocket > 0) {
            if (a.side === stance)
              grabTarget.set(bankSide * 0.62, 0.38, -stance * 0.25);
            else grabTarget.set(-bankSide * 0.16, 0.46, stance * 0.62);
            wrist.lerp(grabTarget, pocket * (1 - smoothGrab) * 0.94);
          }
          // Let the forward arm reach down the line. Keep the elbow
          // soft at cruise and yield to every contact or trick target.
          const trimReach =
            (1 - pocket) *
            (1 - stand) *
            (1 - carve) *
            (1 - armLoad) *
            (1 - smoothGrab) *
            spread;
          wrist.z += travel * trimReach * (lead > 0 ? 0.065 : -0.011);
          wrist.y -= trimReach * (lead > 0 ? 0.053 : 0.014);
          const carrying = a.side === -1;
          // Lift the near rail first and slip the palm under the hull
          // as the board turns upright under the arm.
          if (carrying && beach > 0.28) {
            const cradle = smoothstep(pickup, 0.28, 0.94);
            const curl = Math.sin(Math.PI * smoothstep(pickup, 0.065, 0.41));
            delta
              .set(
                lerp(0.3, carryRail + 0.083, cradle) + 0.09 * curl,
                0.113 - 0.197 * smoothstep(pickup, 0.11, 0.35) + 0.036 * cradle,
                0.045,
              )
              .applyQuaternion(board.quaternion)
              .add(board.position);
            wrist.lerp(delta, smoothstep(beach, 0.28, 0.54));
          } else if (!carrying && stand > 0) {
            wrist.lerp(
              delta.set(0.292, 0.765 + 0.09 * swing * swing, 0.34 * swing),
              stand,
            );
          }
          if (carrying && carryBoard < 1) {
            wrist.lerp(
              delta.set(-0.292, 0.765 + 0.09 * swing * swing, -0.34 * swing),
              stand * (1 - carryBoard),
            );
          }
          wrist.y += hop * 0.16;
          if (fall > 0) {
            // Hands straddle the board's midpoint on the dipped rail.
            grabTarget
              .set(-0.245, 0.185, -a.side * 0.315)
              .applyQuaternion(board.quaternion)
              .add(board.position);
            wrist.lerp(grabTarget, Math.min(1, fall + 0.36 * pull));
          }
        }
        const armed = a.side === -1 ? weaponGrip : 0;
        if (armed)
          wrist.lerp(
            grabTarget
              .copy(shoulder)
              .add(
                delta.set(0.41, -0.055 + 0.09 * recoil, 0.33 - 0.11 * recoil),
              ),
            armed,
          );
        delta.subVectors(wrist, shoulder).clampLength(0.15, 0.565);
        wrist.copy(shoulder).add(delta);
        elbowAim.set(-0.65, 0.18, -a.side * 0.62);
        if (atlas) {
          const trimReach =
            (1 - pocket) *
            (1 - stand) *
            (1 - carve) *
            (1 - armLoad) *
            (1 - smoothGrab) *
            spread;
          elbowAim.y -= 0.32 * trimReach;
          elbowAim.lerp(delta.set(a.side, 0.1, -1), stand);
        }
        solve(shoulder, wrist, elbowAim, 0.287, 0.287, elbow);
        segment(a.upper, shoulder, elbow);
        segment(a.fore, elbow, wrist);

        a.hand.position.copy(wrist);
        // Start with the palms facing in, then pronate over the water.
        // Wrist roll follows the shoulder even when the forearm is vertical.
        wristRotation.set(
          0.13 * (1 - stand) + 0.08 * Math.sin(balancePhase + a.side),
          torso.rotation.y - a.side * (Math.PI / 2 - 0.36 * (1 - stand)),
          a.side * (0.13 + 0.13 * carve),
        );
        a.hand.quaternion
          .copy(a.fore.quaternion)
          .multiply(deltaRotation.setFromEuler(wristRotation));
        // Turn the inside palm toward the water. Project the fingers along
        // the rail, with the fingertips trailing slightly behind the wrist.
        if (skim > 0) {
          palmNormal.set(
            -Math.sin(root.rotation.z),
            -Math.cos(root.rotation.z),
            0,
          );
          palmUp
            .set(a.side * palmNormal.y, -a.side * palmNormal.x, 0.55 * travel)
            .normalize();
          palmAcross.crossVectors(palmUp, palmNormal);
          palmAxes.makeBasis(palmAcross, palmUp, palmNormal);
          a.hand.quaternion.slerp(
            deltaRotation.setFromRotationMatrix(palmAxes),
            skim * 0.76,
          );
        }
        if (pocket > 0 && a.side === stance) {
          palmNormal.set(bankSide, 0, 0);
          palmUp.set(0, 0.47, stance).normalize();
          palmAcross.crossVectors(palmUp, palmNormal);
          palmAxes.makeBasis(palmAcross, palmUp, palmNormal);
          a.hand.quaternion.slerp(
            deltaRotation.setFromRotationMatrix(palmAxes),
            pocket,
          );
        }
        const grasp = a.side === 1 ? smoothGrab : 0;
        const carry =
          atlas && a.side === -1
            ? smoothstep(pickup, 0.27, 0.91) * carryBoard
            : 0;
        if (grasp > 0) a.hand.quaternion.slerp(grabRotation, grasp);
        if (carry > 0) {
          deltaRotation.copy(board.quaternion).multiply(carryRotation);
          a.hand.quaternion.slerp(deltaRotation, carry);
        }
        const relaxed =
          0.12 +
          0.21 * stand +
          0.23 * armLoad +
          0.24 * coil -
          0.11 * skim +
          0.085 * settle +
          0.025 * Math.sin(balancePhase + a.side) * (1 - skim);
        if (armed)
          a.hand.quaternion.slerp(
            deltaRotation.setFromEuler(
              wristRotation.set(-Math.PI / 2, 0, -0.35),
            ),
            armed,
          );
        a.flex(
          lerp(relaxed, 1, Math.max(armed, carry, smoothstep(grasp, 0.46, 1))),
        );
      }
      power.pulse(r, dt, reset, stand, fall, travel);
      // Fit the suit only once, after the final hand and boot positions are known.
      if (rest && rest.sit + rest.paddle > 0)
        relax(rest.sit, rest.paddle, r.elapsed, rest.strokeTime);
      else shell.fit();
    },
  };
}

// Riptide · continuous quad suit for the original World0 surf rig.
// Positions are metres in board space. UV coordinates are in atlas pixels.
type Point = T.Vector3;
const V = T.Vector3;
type UV = [number, number];
type Tile = [number, number, number, number];
const chestTile: Tile = [12, 12, 1512, 650];
const armTile = (side: number): Tile => [side > 0 ? 12 : 350, 688, 310, 830];
const legTile = (side: number): Tile => [side > 0 ? 690 : 1120, 688, 404, 830];
const res = 1536;

// Compile connectivity once. The IK solver only has to steer the small
// coarse cage. Edge points are shared even where the UV islands separate.
function tailor() {
  const cage: Point[] = [];
  const faces: number[][] = [];
  const patches: UV[][] = [];
  function ring(n: number) {
    return Array.from({ length: n }, () => cage.push(new V()) - 1);
  }
  function join(
    top: number[],
    base: number[],
    tile: Tile,
    v0: number,
    v1: number,
    side = 1,
    skip?: (k: number) => boolean,
  ) {
    const [x, y, w, h] = tile;
    const n = top.length;
    for (let k = 0; k < n; k++) {
      if (skip?.(k)) continue;
      const j = (k + 1) % n;
      const f = [top[k], base[k], base[j], top[j]];
      const a = x + (w * k) / n,
        b = x + (w * (k + 1)) / n,
        c = y + h * v0,
        d = y + h * v1;
      const uv: UV[] = [
        [a, c],
        [a, d],
        [b, d],
        [b, c],
      ];
      if (side < 0) {
        f.reverse();
        uv.reverse();
      }
      faces.push(f);
      patches.push(uv);
    }
  }
  function stitch(fabric: T.Material) {
    const count = cage.length,
      centers = count,
      borders = centers + faces.length;
    const edgeIndex = new Map<number, number>();
    const edges: { a: number; b: number; adj: number[] }[] = [];
    const incident = cage.map(() => [] as number[]);
    const neighbours = cage.map(() => [] as number[]);
    const uv: number[] = [],
      owner: number[] = [],
      indices: number[] = [];
    const reps = new Map<string, number>();
    function vertex(point: number, x: number, y: number) {
      const key = point + ":" + x.toFixed(4) + ":" + y.toFixed(4);
      const prev = reps.get(key);
      if (prev !== undefined) return prev;
      const i = owner.push(point) - 1;
      uv.push(x / res, 1 - y / res);
      reps.set(key, i);
      return i;
    }
    faces.forEach((f, i) => {
      const corners: number[] = [],
        midpoints: number[] = [];
      let u = 0,
        v = 0;
      for (let k = 0; k < 4; k++) {
        const next = (k + 1) % 4;
        const a = f[k],
          b = f[next],
          key = Math.min(a, b) * count + Math.max(a, b);
        incident[a].push(centers + i);
        let edge = edgeIndex.get(key);
        if (edge === undefined) {
          edge = edges.push({ a, b, adj: [] }) - 1;
          edgeIndex.set(key, edge);
          neighbours[a].push(b);
          neighbours[b].push(a);
        }
        edges[edge].adj.push(centers + i);
        const [x, y] = patches[i][k],
          [s, t] = patches[i][next];
        corners.push(vertex(a, x, y));
        midpoints.push(vertex(borders + edge, (x + s) / 2, (y + t) / 2));
        u += x;
        v += y;
      }
      const c = vertex(centers + i, u / 4, v / 4);
      for (let k = 0; k < 4; k++) {
        const a = corners[k],
          b = midpoints[k],
          d = midpoints[(k + 3) % 4];
        indices.push(a, b, c, a, c, d);
      }
    });
    const geom = new T.BufferGeometry();
    const pos = new T.BufferAttribute(
      new Float32Array(owner.length * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
    const normal = new T.BufferAttribute(
      new Float32Array(owner.length * 3),
      3,
    ).setUsage(T.DynamicDrawUsage);
    geom.setAttribute("position", pos);
    geom.setAttribute("normal", normal);
    geom.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geom.setIndex(indices);
    geom.boundingSphere = new T.Sphere(new V(0, 0.5, 0), 2);
    const mesh = new T.Mesh(geom, fabric);
    mesh.name = "rig:second-skin";
    const refined = Array.from(
      { length: borders + edges.length },
      () => new V(),
    );
    // Accumulate each subdivided quad's area normal once, across UV seams.
    // This also avoids a diagonal-dependent highlight when a knee bends.
    const normals = new Float32Array(3 * refined.length);
    const quads = new Uint16Array((indices.length * 2) / 3);
    for (let i = 0, j = 0; i < indices.length; i += 6) {
      quads[j++] = owner[indices[i]];
      quads[j++] = owner[indices[i + 1]];
      quads[j++] = owner[indices[i + 2]];
      quads[j++] = owner[indices[i + 5]];
    }
    const sum = new V();
    function update() {
      // One Catmull-Clark step. Keep terminal edges at cuffs fixed.
      for (let i = 0; i < faces.length; i++) {
        const [a, b, c, d] = faces[i];
        refined[centers + i]
          .addVectors(cage[a], cage[b])
          .add(cage[c])
          .add(cage[d])
          .multiplyScalar(0.25);
      }
      for (let i = 0; i < edges.length; i++) {
        const { a, b, adj } = edges[i],
          p = refined[borders + i];
        p.addVectors(cage[a], cage[b]);
        if (adj.length === 2)
          p.add(refined[adj[0]]).add(refined[adj[1]]).multiplyScalar(0.25);
        else p.multiplyScalar(0.5);
      }
      for (let i = 0; i < count; i++) {
        const n = incident[i].length,
          p = refined[i].copy(cage[i]);
        if (!n || n !== neighbours[i].length) continue;
        sum.set(0, 0, 0);
        for (let j = 0; j < n; j++)
          sum.add(refined[incident[i][j]]).add(cage[neighbours[i][j]]);
        p.multiplyScalar((n - 2) / n).addScaledVector(sum, 1 / (n * n));
      }
      normals.fill(0);
      for (let i = 0; i < quads.length; i += 4) {
        const a = refined[quads[i]],
          b = refined[quads[i + 1]],
          c = refined[quads[i + 2]],
          d = refined[quads[i + 3]];
        const ax = b.x - d.x,
          ay = b.y - d.y,
          az = b.z - d.z,
          bx = c.x - a.x,
          by = c.y - a.y,
          bz = c.z - a.z;
        const x = ay * bz - az * by,
          y = az * bx - ax * bz,
          z = ax * by - ay * bx;
        for (let j = i; j < i + 4; j++) {
          const k = quads[j] * 3;
          normals[k] += x;
          normals[k + 1] += y;
          normals[k + 2] += z;
        }
      }
      for (let i = 0; i < owner.length; i++) {
        const id = owner[i],
          p = refined[id],
          k = id * 3;
        pos.setXYZ(i, p.x, p.y, p.z);
        const x = normals[k],
          y = normals[k + 1],
          z = normals[k + 2];
        const r = 1 / Math.sqrt(x * x + y * y + z * z + 1e-28);
        normal.setXYZ(i, x * r, y * r, z * r);
      }
      pos.needsUpdate = normal.needsUpdate = true;
    }
    return { mesh, update };
  }
  return { cage, ring, join, stitch };
}

type Chain = { side: number; upper: T.Object3D; fore: T.Object3D };
type Leg = {
  side: number;
  thigh: T.Object3D;
  calf: T.Object3D;
  foot: T.Object3D;
};
function suit(torso: T.Group, arms: Chain[], legs: Leg[], fabric: T.Material) {
  const { cage, ring, join, stitch } = tailor();
  // The base row splits into two loops sharing the gusset. Each arm grows
  // from a 16-edge opening between the collarbone and the lower ribs.
  const profiles: Ring[] = [
    [0.491, 0.071, 0.071],
    [0.476, 0.092, 0.081],
    [0.442, 0.172, 0.11, -0.006],
    [0.359, 0.215, 0.147, 0.006],
    [0.275, 0.182, 0.128, 0.009],
    [0.205, 0.166, 0.115, 0.003],
    [0.145, 0.151, 0.109],
    [0.104, 0.146, 0.103],
    [0.067, 0.157, 0.113, -0.003],
    [0.023, 0.176, 0.132, -0.008],
    [-0.034, 0.189, 0.144, -0.012],
  ];
  const rows = profiles.map(() => ring(20));
  const bind: { id: number; p: Point }[] = [];
  const E = (r: number, k: number) => rows[r][(k + 20) % 20];
  const mapV = (r: number) => (profiles[0][0] - profiles[r][0]) / 0.525;
  for (let r = 0; r < profiles.length; r++) {
    const [y, w, d, z = 0] = profiles[r];
    for (let k = 0; k < 20; k++) {
      const a = (k * Math.PI) / 10,
        s = Math.sin(a),
        c = Math.cos(a);
      const yoke = r === 2 ? 0.016 * Math.abs(s) ** 3 : 0;
      const seat = r === 10 ? 0.026 * s * s : 0;
      const flatten = r >= 2 && r < 6 ? 0.89 : 1;
      bind.push({
        id: E(r, k),
        p: new V(
          w * s,
          y + yoke + seat,
          z + d * Math.sign(c) * Math.abs(c) ** flatten,
        ),
      });
    }
    if (r) {
      const loop = (j: number) =>
        Array.from({ length: 20 }, (_, i) => E(j, i - 5));
      join(
        loop(r - 1),
        loop(r),
        chestTile,
        mapV(r - 1),
        mapV(r),
        1,
        (k) => (r === 3 || r === 4) && (k < 3 || k >= 17 || (k >= 7 && k < 13)),
      );
    }
  }
  const gusset = ring(5);
  gusset.forEach((id, i) => {
    const a = ((i + 1) * Math.PI) / 6;
    bind.push({
      id,
      p: new V(0, -0.034 - 0.112 * Math.sin(a), -0.012 + 0.144 * Math.cos(a)),
    });
  });
  const down = new V(0, -1, 0);
  const origin = new V(),
    d = new V(),
    e = new V(),
    across = new V(),
    front = new V();
  const cuff = new T.Quaternion(),
    frame = new T.Quaternion(),
    q = new T.Quaternion(),
    rot = new T.Quaternion(),
    halfTurn = new T.Quaternion();
  const u = new V(),
    v = new V(),
    radial = new V(),
    tangent = new V();
  // Build the three moving frames by parallel transport. On the outside
  // of a bend the suit wraps the joint; on the inside it folds into a crease.
  function pattern(
    side: number,
    leg: boolean,
    upper: T.Object3D,
    lower: T.Object3D,
    foot?: T.Object3D,
  ) {
    const socket = leg
      ? [
          ...Array.from({ length: 11 }, (_, i) => E(10, i * side)),
          ...gusset.slice().reverse(),
        ]
      : [
          E(3, 2 * side),
          ...Array.from({ length: 7 }, (_, i) => E(2, (i + 2) * side)),
          E(3, 8 * side),
          ...Array.from({ length: 7 }, (_, i) => E(4, (8 - i) * side)),
        ];
    // distance along the chain, lateral and sagittal radii, muscular offset
    const sections: Ring[] = leg
      ? [
          [0.137, 0.106, 0.117, 0.003],
          [0.22, 0.099, 0.109, 0.008],
          [0.295, 0.087, 0.091, 0.006],
          [0.384, 0.073, 0.082],
          [0.462, 0.07, 0.075],
          [0.5, 0.073, 0.079],
          [0.538, 0.068, 0.074],
          [0.616, 0.068, 0.074, -0.005],
          [0.694, 0.068, 0.074, -0.011],
          [0.788, 0.054, 0.06, -0.008],
          [0.89, 0.043, 0.047, -0.005],
          [0.956, 0.041, 0.044],
          [1, 0.041, 0.045],
          [1.039, 0.023, 0.026],
        ]
      : [
          [0.107, 0.094, 0.095],
          [0.194, 0.077, 0.08],
          [0.267, 0.066, 0.07, 0.003],
          [0.369, 0.064, 0.066, 0.003],
          [0.46, 0.052, 0.055],
          [0.5, 0.054, 0.057],
          [0.54, 0.049, 0.053],
          [0.631, 0.055, 0.057, -0.004],
          [0.7, 0.054, 0.055, -0.003],
          [0.79, 0.044, 0.046],
          [0.865, 0.038, 0.04],
          [0.925, 0.036, 0.036],
          [0.983, 0.034, 0.033],
          [1.029, 0.026, 0.023],
        ];
    const loops = sections.map(() => ring(16));
    const coords = socket.map((_, i) => {
      const a = ((i - (leg ? 3 : 0)) * Math.PI) / 8;
      return [side * Math.sin(a), Math.cos(a)];
    });
    loops.forEach((loop, i) =>
      join(
        loops[i - 1] ?? socket,
        loop,
        leg ? legTile(side) : armTile(side),
        i ? sections[i - 1][0] / 1.04 : 0,
        sections[i][0] / 1.04,
        side,
      ),
    );
    return () => {
      const joint = upper.position,
        end = lower.position;
      origin
        .copy(upAxis)
        .applyQuaternion(upper.quaternion)
        .multiplyScalar(upper.scale.y)
        .add(joint);
      d.subVectors(joint, origin).normalize();
      e.subVectors(end, joint).normalize();
      q.setFromUnitVectors(d, e);
      halfTurn.identity().slerp(q, 0.5);
      frame
        .setFromAxisAngle(forward, side * (leg ? 0.23 : 0.98))
        .premultiply(torso.quaternion);
      tangent.copy(down).applyQuaternion(frame);
      rot.setFromUnitVectors(tangent, d).multiply(frame);
      across.set(1, 0, 0).applyQuaternion(rot);
      front.set(0, 0, 1).applyQuaternion(rot);
      const flex = Math.sqrt(Math.max(0, 1 - d.dot(e)) * 0.5);
      const span = Math.min(
        leg ? 0.156 : 0.105,
        (leg ? 0.045 : 0.032) +
          ((leg ? 0.084 : 0.055) * flex) /
            Math.max(0.42, Math.sqrt(1 - flex * flex)),
      );
      for (let i = 0; i < sections.length; i++) {
        const [s, rx, rz, offset = 0] = sections[i];
        const a = loops[i];
        if (foot && i >= 10) {
          tangent.copy(down).applyQuaternion(foot.quaternion);
          cuff.setFromUnitVectors(e, tangent);
          cuff.slerp(identity, i === 10 ? 0.9 : i === 11 ? 0.38 : 0.08);
        }
        const bend = i >= 3 && i <= 7;
        let along =
          s <= 0.5 ? (s * 2 - 1) * upper.scale.y : (s * 2 - 1) * lower.scale.y;
        if (bend) along = (i < 5 ? -1 : 1) * span;
        if (i === 2) along = Math.min(along, -span - 0.018);
        if (i === 8) along = Math.max(along, span + 0.018);
        for (let j = 0; j < 16; j++) {
          const [x, z] = coords[j];
          radial
            .copy(across)
            .multiplyScalar(rx * x)
            .addScaledVector(front, rz * z + offset);
          const p = cage[a[j]];
          if (i < 4) p.copy(joint).addScaledVector(d, along).add(radial);
          else if (i > 6)
            p.copy(joint)
              .addScaledVector(e, along)
              .add(radial.applyQuaternion(q));
          else {
            const inner = T.MathUtils.smoothstep(
              radial.dot(e) * 10,
              -0.08,
              0.35,
            );
            const ratio = inner * flex;
            u.copy(radial).addScaledVector(d, -span);
            v.copy(radial).applyQuaternion(q).addScaledVector(e, span);
            p.copy(radial).applyQuaternion(halfTurn);
            if (i === 5) {
              p.lerp(u.add(v).multiplyScalar(0.5), ratio * 0.83);
            } else {
              const incoming = i === 4;
              if (!incoming) radial.applyQuaternion(q);
              p.lerp(radial, 0.72).lerp(
                incoming ? u : v,
                0.22 * (1 - flex) + 0.08,
              );
              if (ratio > 0) {
                const w = incoming ? 0.29 : 0.71;
                p.lerp(u.lerp(v, w), Math.min(1, ratio * 1.32));
              }
            }
            p.add(joint);
          }
          if (foot && i >= 10) {
            const r = i === 10 ? 0.03 : i === 11 ? 0.23 : 0.62;
            p.sub(end).applyQuaternion(cuff).add(end);
            p.lerp(
              u.copy(end).addScaledVector(tangent, along - lower.scale.y),
              r,
            );
          }
          if (i === 0) {
            // Blend into the socket, avoiding a hard seam over a raised thigh.
            const rim = cage[socket[j]];
            const target = u
              .copy(cage[socket[(j + 15) % 16]])
              .add(cage[socket[(j + 1) % 16]])
              .multiplyScalar(0.5);
            const weight = leg ? 0.23 : 0.16;
            p.lerp(target, weight);
            if (leg && j > 0 && j < 10) rim.lerp(p, 0.24);
            if (!leg && j >= 2 && j <= 6) {
              rim.lerp(p, 0.28);
              rim.addScaledVector(tangent, -0.012);
            }
          }
        }
      }
    };
  }
  const identity = new T.Quaternion(),
    forward = new V(0, 0, 1),
    upAxis = new V(0, 1, 0);
  const curves = [
    ...arms.map((a) => pattern(a.side, false, a.upper, a.fore)),
    ...legs.map((l) => pattern(-l.side, true, l.thigh, l.calf, l.foot)),
  ];
  const surface = stitch(fabric);
  function fit() {
    for (const { id, p } of bind) cage[id].copy(p).applyMatrix4(torso.matrix);
    for (const curve of curves) curve();
    surface.update();
  }
  return { mesh: surface.mesh, fit };
}

// Silk-screened graphics share one atlas and one material. The matching
// black-and-white ink plate drives just the luminous threads on a power-up.
type Ink = CanvasRenderingContext2D;
function printSuit() {
  const atlas = document.createElement("canvas");
  const lights = document.createElement("canvas");
  // Preserve UV coordinates in design units. Bloom needs less detail than the fabric.
  const compact =
    typeof matchMedia === "function" &&
    matchMedia("(pointer: coarse), (max-width: 700px)").matches;
  atlas.width = atlas.height = compact ? 768 : 1024;
  lights.width = lights.height = atlas.width / 2;
  const ctx = atlas.getContext("2d")!,
    led = lights.getContext("2d")!;
  const suit = new T.MeshStandardMaterial({ color: 0x142337, roughness: 0.55 });
  // A DOM-free pose test may supply a canvas stub.
  if (typeof Path2D === "undefined") return suit;
  ctx.scale(atlas.width / res, atlas.height / res);
  led.scale(lights.width / res, lights.height / res);
  const dark = "#0e1729",
    navy = "#172c43",
    teal = "#21556b",
    ice = "#fdf7df",
    citrus = "#ffae26",
    fire = "#ff491e",
    cyan = "#63f5ec",
    black = "#0d1623";
  const path = (d: string, c: string, w = 0, lit = false) => {
    const shape = new Path2D(d);
    const paint = (brush: Ink, color: string) => {
      brush.fillStyle = brush.strokeStyle = color;
      if (w) {
        brush.lineWidth = w;
        brush.stroke(shape);
      } else brush.fill(shape);
    };
    paint(ctx, c);
    if (lit) paint(led, "#ffffff");
  };
  const stripe = (y: number, h: number, c: string, glow = false) =>
    path("M-28 " + y + "h1056v" + h + "H-28Z", c, 0, glow);
  function tile([x, y, w, h]: Tile, draw: () => void) {
    for (const brush of [ctx, led]) {
      brush.save();
      brush.beginPath();
      brush.rect(x - 6, y - 6, w + 12, h + 12);
      brush.clip();
      brush.translate(x, y);
      brush.scale(w / 1000, h / 1000);
      brush.lineJoin = "round";
    }
    stripe(-30, 1060, dark);
    draw();
    for (const brush of [ctx, led]) brush.restore();
  }
  function crest(x: number, y: number, scale: number, ink: string) {
    for (const brush of [ctx, led]) {
      brush.save();
      brush.translate(x, y);
      brush.scale(scale, scale * 2.16);
    }
    // Breaking wave cut through a low sun. Three tapered tips repeat
    // in the collar, visor and the heel plates.
    path(
      "M-81 14 A82 82 0 1 1 81 9 Q52 4 36 16 Q40 -10 74 -24 C32 -51 -4 -36 -25 -14 Q-49 10 -81 14",
      ink,
    );
    path(
      "M-93 35 C-22 32 -23 -45 50 -24 C20 -17 10 2 11 24 C12 47 58 34 96 15 C82 40 21 79 -12 51 Q-31 38 -21 16 C-44 37 -73 43 -93 35Z",
      ink,
      0,
      true,
    );
    path("M-62 54 Q-41 45 -36 41 Q-19 76 40 69 Q-6 98 -62 54Z", ink);
    for (const brush of [ctx, led]) brush.restore();
  }
  function gradient(y: number, h: number, a: string, b: string) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    ctx.fillStyle = g;
    ctx.fillRect(-20, y, 1040, h);
  }
  tile(chestTile, () => {
    gradient(-20, 1040, "#283d53", "#0d192c");
    for (const center of [250, 750]) {
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.translate(center, 0);
        ctx.scale(sign, 1);
        path(
          "M64 404 L220 285 L201 697 L123 802 L110 953 L72 870 L96 697Z",
          "#132339",
        );
        path("M109 520 L197 345 L180 657 L109 809 L126 678Z", teal);
        path(
          "M105 562 L127 637 L113 686 L165 530 L146 678 L101 777 L115 665Z",
          "#318193",
        );
        path("M60 523 Q65 660 38 744 L74 875", "#314e61", 4);
        path("M16 581 L67 554 L54 590 L19 609Z", "#233c54");
        path("M9 664 L56 620 L44 664 L8 690Z", "#233c54");
        ctx.restore();
      }
    }
    gradient(-25, 390, "#ff952a", "#f6371a");
    // Angular front panels and a pale, off-centre rescue stripe.
    path("M86 260 L257 245 L409 265 L368 466 L250 604 L118 480Z", "#ac261d");
    path("M96 225 L252 217 L404 232 L370 437 L250 557 L124 457Z", "#f64a1b");
    path("M145 253 L174 221 L169 352 L240 530 L120 441Z", "#da291b");
    path("M161 135 L246 394 L336 128 L326 238 L249 458Z", citrus);
    path("M159 158 L246 379 L341 148 L333 236 L246 437Z", ice);
    path("M361 264 L269 463 L360 301Z", "#9f251e");
    path("M138 -22 L185 70 L250 273 L315 70 L362 -20Z", dark);
    path("M242 140 L251 140 L251 566 L243 580Z", "#782122");
    path("M247 174 L247 554", black, 4);
    path("M242 207 L254 207 L254 269 L242 269Z", citrus);
    path("M172 313L197 339L187 372L163 345Z", navy);
    path("M168 342L182 332L190 345L178 354Z", ice, 0, true);
    // Back panel fills the chase camera. Keep the lower spine dark.
    path("M591 209 L907 209 L860 453 L750 595 L632 446Z", "#971c23");
    path("M593 230 L915 230 L862 416 L748 562 L632 403Z", fire);
    path("M581 200 L648 264 L663 380 L732 515 L631 388Z", "#de271d");
    path("M850 198 L908 139 L867 358 L764 514 L838 357Z", "#ff6c1c");
    path(
      "M545 73L649 173L685 435L623 296Z M955 73L851 173L815 435L877 296Z",
      citrus,
    );
    path(
      "M555 77L636 154L670 334L620 244Z M945 77L864 154L830 334L880 244Z",
      ice,
    );
    path("M603 -20Q750 175 897 -20Z", "#a62622");
    // Flatlock seams frame each raglan insert. Keep the graphic inside
    // the narrowest opening between the two shoulder loops.
    for (const x of [150, 350, 650, 850]) {
      const left = x === 150 || x === 650;
      path("M" + x + " 103v315", "#b72c1e", 8);
      path("M" + (x + (left ? 5 : -5)) + " 116v290", "#ff832b", 3);
    }
    crest(750, 290, 0.84, ice);
    for (const sign of [-1, 1]) {
      const x = 750 + sign * 67;
      path("M" + x + " 550 L750 639 L" + (1500 - x) + " 550", "#f4b72b", 5);
      path("M" + x + " 573 L750 661 L" + (1500 - x) + " 573", cyan, 5, true);
    }
    path("M742 690 H758 V748 H742Z", black);
    stripe(783, 19, "#415769");
    stripe(800, 18, black);
    stripe(813, 12, "#394961");
    stripe(838, 16, "#0d1424");
    stripe(897, 9, "#0b182a");
    path("M150 846 L350 846 L310 884 L190 884Z", "#31445c");
  });
  for (const side of [-1, 1]) {
    tile(armTile(side), () => {
      gradient(-25, 355, "#ff6822", fire);
      stripe(0, 14, "#bf2519");
      stripe(14, 5, "#f9902d");
      path(
        "M-20 180 L229 237 L565 117 L651 85 L1020 176 L1020 400 H-20Z",
        "#c32e20",
      );
      path(
        "M-20 192 L229 251 L565 136 L651 107 L1020 187 L1020 540 H-20Z",
        navy,
      );
      path(
        "M-20 136 L231 201 L459 130 L235 229 L-20 168Z M1020 146 L737 95 L1020 178Z",
        ice,
      );
      path(
        "M84 162 L142 70 L244 48 L183 109 L342 80 L230 156 L221 126Z",
        side === 1 ? ice : dark,
      );
      path("M190 311L483 185 L246 351 L325 442 L100 370Z", teal);
      path("M475 299 L813 217 L1019 341 L1019 496 L624 477Z", "#142036");
      path("M112 315L448 212L225 313Z", cyan, 0, true);
      for (let i = 0; i < 6; i++)
        path("M516 " + (337 + i * 13) + "l236 39 43 12-259-43Z", "#344760");
      if (side < 0) {
        gradient(344, 450, "#9c4a30", "#ce7548");
        stripe(344, 12, "#652f2b");
        stripe(322, 24, "#111f32");
        stripe(320, 7, citrus);
      } else {
        stripe(470, 240, dark);
        path("M-20 572 L311 624 L658 487 L1020 572 L1020 712 L-20 712Z", teal);
      }
      path("M-30 657 L259 561 L400 548 L674 674 L1030 657 V1030 H-30Z", dark);
      path("M-30 657 L259 561 L400 548 L674 674 L1030 657", citrus, 13);
      path("M-30 708 L320 577 L650 688 L1030 708 V847 H-30Z", "#233e55");
      path("M56 735 L312 575 L500 700 L265 659Z", side > 0 ? fire : teal);
      path("M193 758L301 681 L444 708 L385 715 L320 706Z", cyan, 0, true);
      stripe(815, 12, dark);
      stripe(838, 20, teal);
      stripe(871, 7, cyan, true);
      stripe(899, 24, "#284157");
      stripe(925, 11, side > 0 ? citrus : fire);
    });
    tile(legTile(side), () => {
      gradient(-25, 1035, "#132134", "#121a30");
      path("M287 -20 L591 -20 Q557 112 332 411 L259 360 L389 120Z", navy);
      path("M542 -20L818 13 L645 195 L393 359 L340 307Z", "#1e3e56");
      path("M537 15 Q528 133 374 301 L502 110 L454 90Z", "#307088");
      path("M833 -20L612 217 L661 313 L740 343 L800 220Z", "#0d1729");
      path(
        "M347 58L378 201L266 344 L107 391L-23 286 L-20 227L136 345L256 299Z",
        "#091626",
      );
      path("M365 118L350 222 L278 292 L326 202Z", "#314e60");
      if (side === 1) {
        path(
          "M-22 159L289 171L655 62 L1018 158 V197 L675 129L301 224L-22 198Z",
          fire,
        );
        path(
          "M-22 159L289 171L655 62 L1018 158 V168 L656 85L294 186L-22 169Z",
          citrus,
        );
        path("M365 215 L708 137L411 243Z", ice);
      } else {
        path("M322 229L475 136L417 156L631 61L444 185L460 162Z", cyan, 0, true);
      }
      path(
        "M-20 420L172 351L363 388L438 465L352 591L104 624L-20 519Z",
        "#0f1d2d",
      );
      path(
        "M35 422L176 372L345 406L380 469L312 553L169 578L15 515Z",
        "#21334a",
      );
      path("M35 422L176 372L345 406L237 407L118 409Z", "#41647b");
      for (let i = 0; i < 6; i++)
        path("M543 " + (402 + 19 * i) + "l152 16 86 -15", "#21344b", 6);
      path("M456 336L716 393L792 682L602 839L480 870L535 686Z", "#1b3b53");
      path("M416 372L548 440L567 634L807 531L644 668L476 781L525 657Z", teal);
      path("M374 556L463 461L440 639L272 762L364 619Z", "#338098");
      path(
        "M358 609 L435 555 L366 674 L267 732Z",
        side === 1 ? cyan : citrus,
        0,
        side === 1,
      );
      path("M260 751L655 575L298 792Z", navy);
      path("M482 698L778 587L579 690Z", ice);
      stripe(864, 12, "#204158");
      stripe(909, 23, side > 0 ? fire : teal);
    });
  }
  function texture(canvas: HTMLCanvasElement) {
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  suit.color.set(0xffffff);
  suit.map = texture(atlas);
  suit.emissiveMap = texture(lights);
  suit.emissive.setHex(0x19f9fa);
  suit.emissiveIntensity = 0.08;
  return suit;
}
// Small sculpted parts use a common regular grid. Join the last column to
// the first on closed profiles, so lacquer highlights reach across the seam.
type Sample = (
  u: number,
  row: number,
  i: number,
) => [number, number, number, number?];
function sculpt(
  mat: T.Material,
  rows: number,
  columns: number,
  closed: boolean,
  sample: Sample,
) {
  const vertices: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const color = new T.Color();
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < columns; i++) {
      const [x, y, z, hex] = sample(i / (closed ? columns : columns - 1), r, i);
      vertices.push(x, y, z);
      if (hex !== undefined) {
        color.setHex(hex);
        colors.push(color.r, color.g, color.b);
      }
      if (r > 0 && (closed || i < columns - 1)) {
        const a = r * columns + i,
          b = r * columns + ((i + 1) % columns);
        indices.push(a - columns, b - columns, a, a, b - columns, b);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  if (colors.length)
    geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry, mat);
}
function boot(foot: T.Group, side: number) {
  const rubber = 0x0b1424,
    navy = 0x18283b,
    slate = 0x28516a,
    coral = 0xff441b,
    cream = 0xffdfa6,
    accent = side < 0 ? coral : 0x37dbc9;
  // Rows narrow from the full footprint to a low neoprene gaiter. A raised
  // toe, hollow arch and a cambered heel keep the contact patch on the deck.
  const rows = [
    [2, 1, 2, 29, rubber],
    [2, 52, 114, 38, rubber],
    [5, 59, 126, 39, rubber],
    [13, 62, 129, 39, 0x142337],
    [15, 62, 129, 39, 0x132132],
    [16, 62, 129, 39, cream],
    [21, 62, 128, 39, cream],
    [22, 61, 128, 39, navy],
    [29, 60, 125, 38, navy],
    [36, 60, 121, 37, navy],
    [44, 59, 115, 34, slate],
    [51, 58, 101, 26, navy],
    [61, 57, 91, 17, navy],
    [78, 56, 79, 8, navy],
    [94, 54, 68, 0, 0x0d1a2a],
    [104, 53, 60, -3, 0x0d1726],
    [114, 51, 54, -5, 0x16314b],
    [117, 51, 54, -5, accent],
    [125, 51, 54, -5, accent],
    [126, 50, 53, -5, rubber],
    [129, 47, 50, -5, rubber],
    [111, 36, 38, -2, rubber],
    [98, 3, 3, 0, rubber],
  ];
  const base = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.59,
  });
  const sample = (u: number, j: number, relief = 0): ReturnType<Sample> => {
    const low = Math.floor(j),
      high = Math.ceil(j);
    const [y, w, d, c, hex] = rows[low].map((v, k) =>
      T.MathUtils.lerp(v, rows[high][k], j - low),
    );
    const a = u * 2 * Math.PI,
      s = Math.sin(a),
      f = Math.cos(a),
      z = f * d + c;
    const ball = Math.exp(-((z - 100) ** 2) / 2600);
    const sole = 1 - T.MathUtils.smoothstep(j, 5, 14);
    const arch = 5 * Math.max(0, side * s) * Math.exp(-((z - 9) ** 2) / 950);
    const rocker =
      14 * Math.max(0, (z - 107) / 63) ** 2 +
      6 * Math.max(0, (-z - 64) / 29) ** 2;
    const width =
      w * (1 + sole * (0.09 * ball - 0.14 * Math.exp(-((z - 5) ** 2) / 1360)));
    const rise =
      sole * (arch + rocker) -
      (j >= 9 && j <= 15 ? Math.max(0, f) * 0.1 * y : 0);
    const x = width * Math.sign(s) * Math.abs(s) ** 0.79 + side * 5 * ball;
    return [
      (x + s * relief) * 0.001,
      (y + rise + relief * 0.45 - 3.2) * 0.001,
      (z + f * relief) * 0.001,
      hex,
    ];
  };
  const shoe = sculpt(base, rows.length, 28, true, (t, j) => sample(t, j));
  shoe.name = "rig:reef-boot";
  foot.add(shoe);
  const bevel = new T.MeshStandardMaterial({ color: slate, roughness: 0.48 });
  const tape = new T.MeshStandardMaterial({ color: accent, roughness: 0.48 });
  const black = new T.MeshStandardMaterial({ color: rubber, roughness: 0.48 });
  // Trace the heel cup and straps directly on the upper to prevent
  // independent pieces drifting when the toe box profile changes.
  function wrap(
    m: T.MeshStandardMaterial,
    path: (t: number, v: number) => [number, number],
  ) {
    const part = sculpt(m, 4, 29, false, (t, j) => {
      const [u, row] = path(t, j / 3);
      const [x, y, z] = sample(u, row, [0.4, 2.6, 2.6, 0.4][j]);
      return [x, y, z];
    });
    foot.add(part);
  }
  wrap(bevel, (t, v) => [
    0.07 + 0.86 * t,
    8.4 + (1 - Math.cos(t * Math.PI * 2)) * 2.5 + v * 1.75,
  ]);
  for (let i = 0; i < 3; i++)
    wrap(i === 1 ? tape : black, (t, v) => [
      (t - 0.5) * 0.516,
      10.7 +
        i * 1.4 +
        0.79 * v +
        side * (t - 0.5) * 1.45 -
        2.8 * (2 * t - 1) ** 2,
    ]);
  const loop = sculpt(tape, 6, 10, true, (t, j) => {
    const a = 2 * Math.PI * t;
    const [y, z] = [
      [90, -64],
      [133, -77],
      [149, -73],
      [152, -63],
      [146, -55],
      [120, -53],
    ][j];
    return [0.015 * Math.sin(a), y * 0.001, z * 0.001 + 0.003 * Math.cos(a)];
  });
  foot.add(loop);
}

function collar(torso: T.Group) {
  const ink = 0x0e233a,
    ember = 0xd72916,
    sun = 0xffad20;
  const profiles = [
    [0.402, 0.12, 0.096, ink],
    [0.433, 0.154, 0.106, ink],
    [0.454, 0.164, 0.109, 0x183954],
    [0.46, 0.168, 0.116, ink],
    [0.467, 0.15, 0.111, ink],
    [0.474, 0.151, 0.116, ember],
    [0.485, 0.151, 0.116, 0xff481e],
    [0.489, 0.146, 0.114, 0xff601d],
    [0.504, 0.137, 0.112, 0xea3118],
    [0.532, 0.134, 0.11, 0xff531c],
    [0.54, 0.131, 0.106, sun],
    [0.541, 0.124, 0.101, sun],
    [0.536, 0.119, 0.096, 0x661e22],
    [0.515, 0.108, 0.092, ink],
    [0.468, 0.072, 0.069, ink],
    [0.447, 0.052, 0.054, ink],
  ];
  const neck = sculpt(
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }),
    profiles.length,
    40,
    true,
    (t, i) => {
      const a = 2 * Math.PI * t + 0.32;
      const [y, w, d, c] = profiles[i];
      const s = Math.sin(a),
        f = Math.cos(a);
      const notch = 0.067 * Math.pow(Math.max(0, f), 5);
      const lift = 0.027 * Math.max(-f, 0);
      const fold = 0.004 * Math.cos(a * 5 + i * 0.7);
      const h = T.MathUtils.smoothstep(i, 0, 8);
      return [
        (w + fold) * s,
        y + (lift - notch) * h - 0.009 * s + 0.004 * Math.sin(a * 3 + i * 0.2),
        -0.012 + (d + fold) * f,
        c,
      ];
    },
  );
  neck.name = "rig:storm-collar";
  torso.add(neck);
}

// A fixed-length centreline keeps the split tails from stretching as gusts
// travel down the cloth. The root orientation still comes from the ride.
function pennant(head: T.Group, side: number) {
  const length = side < 0 ? 0.362 : 0.248;
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 0.66,
  });
  const n = 24,
    cols = 7;
  const base = side < 0 ? 0xffb21c : 0xff481e;
  const mesh = sculpt(mat, n + 1, cols, false, (_, j, k) => {
    const c =
      j < 2
        ? 0xda3118
        : j === n - 5 || j === n - 3
          ? 0xfff5cc
          : j > n - 5
            ? 0xff6a18
            : k < 1 || k > 5
              ? 0xd94b19
              : k === 1
                ? 0xffe875
                : base;
    return [0, 0, 0, c];
  });
  mesh.position.set(0.01 * side, 0.211, -0.13);
  mesh.name = "rig:tie";
  head.add(mesh);
  mesh.geometry.boundingSphere = new T.Sphere(new V(), length + 0.04);
  const p = mesh.geometry.attributes.position as T.BufferAttribute;
  p.setUsage(T.DynamicDrawUsage);
  const c = new V(),
    along = new V(),
    right = new V(),
    normal = new V();
  function fly(t: number, speed: number, lean: number) {
    c.set(0, 0, 0);
    for (let j = 0; j <= n; j++) {
      const s = j / n;
      const phase = t * 9.8 - s * 8.3 + 1.74 * side;
      const bow =
        0.16 * Math.sin(phase * 0.72) * s + 0.26 * side * s + 0.43 * s * lean;
      const roll = side * 0.43 + Math.sin(phase * 0.6) * 0.67 + 0.48 * s * lean;
      const billow =
        -(0.49 - 0.47 * speed) * Math.exp(-s * 5) +
        0.19 * s +
        (0.085 + 0.2 * speed) * Math.sin(phase);
      along.set(bow, -1, billow).normalize();
      if (j) c.addScaledVector(along, length / n);
      right.set(Math.cos(roll), 0, Math.sin(roll));
      normal.crossVectors(along, right).normalize();
      right.crossVectors(normal, along);
      const w =
        (0.014 + 0.011 * Math.sin(s * Math.PI) ** 0.6 - 0.004 * s) *
        (side > 0 ? 0.86 : 1);
      for (let i = 0; i < cols; i++) {
        const x = i / 3 - 1;
        const a = x * w,
          b = 0.004 * (1 - x * x),
          cut = j === n ? 0.026 * (1 - Math.abs(x)) + 0.01 * x : 0;
        p.setXYZ(
          j * cols + i,
          c.x + right.x * a + normal.x * b - along.x * cut,
          c.y + right.y * a + normal.y * b - along.y * cut,
          c.z + right.z * a + normal.z * b - along.z * cut,
        );
      }
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }
  return { mesh, fly };
}

// A shallow contact patch hugs the cambered deck and the raised traction pad.
// Keep this on the rider so swapping boards never modifies a board material.
function footing(id: ReturnType<typeof findBoard>["id"]) {
  const vertices: number[] = [],
    rgba: number[] = [],
    faces: number[] = [];
  const n = 24;
  for (const side of [-1, 1]) {
    const angle = side === 1 ? 1.08 : 1.42;
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < n; i++) {
        const r = [0.02, 0.62, 0.91, 1.19][j];
        const u = (i * Math.PI * 2) / n;
        const localX = r * 0.082 * Math.sin(u),
          localZ = 0.034 + r * 0.157 * Math.cos(u);
        const x =
          0.044 * side + localX * Math.cos(angle) + localZ * Math.sin(angle);
        const z =
          0.49 * side + localZ * Math.cos(angle) - localX * Math.sin(angle);
        const width = 0.32 - 0.08 * (z - 0.49);
        const span = railPoint(id, z, width, 0).x;
        const y =
          deckHeight(z) -
          0.018 * (x / span) ** 2 +
          (side < 0 ? 0.013 : 0) +
          0.0019;
        const p = vertices.length / 3;
        vertices.push(x, y, z);
        rgba.push(0.003, 0.008, 0.013, [0.72, 0.59, 0.2, 0][j]);
        if (j) {
          const b = p + (i === n - 1 ? 1 - n : 1);
          faces.push(p - n, b - n, p, b - n, b, p);
        }
      }
    }
  }
  const patch = new T.BufferGeometry();
  patch.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  patch.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
  patch.setIndex(faces);
  const shade = new T.Mesh(
    patch,
    new T.MeshBasicMaterial({
      transparent: true,
      vertexColors: true,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  const plug = railPoint(id, -1.12, 0.24, Math.acos(-0.33));
  const anchor = new V(plug.x, deckHeight(-1.12) - 0.002, plug.z);
  const heel = new V(0, 0.125, -0.068).applyAxisAngle(new V(0, 1, 0), 1.42);
  heel.add(new V(-0.044, deckHeight(-0.49) + 0.014, -0.49));
  const cable = new T.CatmullRomCurve3([
    heel,
    new V(-0.18, 0.246, -0.565),
    new V(-0.254, 0.201, -0.74),
    new V(-0.241, 0.154, -0.93),
    new V(-0.161, 0.197, plug.z + 0.017),
    anchor,
  ]);
  const tether = new T.Mesh(
    new T.TubeGeometry(cable, 32, 0.006, 6, false),
    new T.MeshStandardMaterial({ color: 0x182336 }),
  );
  const stud = new T.Mesh(
    new T.CylinderGeometry(0.019, 0.022, 0.016, 12),
    new T.MeshStandardMaterial({ color: 0xffac22, metalness: 0.35 }),
  );
  stud.position.copy(anchor);
  const group = new T.Group();
  group.name = "rig:contact";
  group.add(shade, tether, stud);
  return group;
}
// Riptide's head is modelled in millimetres in the neck frame. Sculpt the
// bridge, cheek plane, philtrum and chin into the same continuous surface.
function portrait(
  head: T.Group,
  skin: T.MeshStandardMaterial,
  trim: T.MeshStandardMaterial,
  hair: T.MeshStandardMaterial,
) {
  const tinted = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.73,
  });
  const ink = new T.MeshStandardMaterial({ color: 0x10172b, roughness: 0.5 });
  const rust = new T.MeshStandardMaterial({ color: 0x7e3329, roughness: 0.6 });
  const warm = new T.MeshStandardMaterial({ color: 0xff4b19, roughness: 0.5 });
  const signal = new T.MeshStandardMaterial({
    color: 0x77fafa,
    emissive: 0x00b5d3,
    roughness: 0.29,
  });
  const copper = new T.MeshStandardMaterial({
    color: 0xffaf31,
    roughness: 0.5,
  });
  function part(
    m: T.Material,
    rows: number,
    cols: number,
    closed: boolean,
    sample: Sample,
    name = "",
  ) {
    const mesh = sculpt(m, rows, cols, closed, sample);
    mesh.scale.setScalar(0.001);
    mesh.name = name;
    head.add(mesh);
    return mesh;
  }
  function detail(m: T.Material, points: number[][], radius: number) {
    const spline = new T.CatmullRomCurve3(points.map((p) => new V(...p)));
    const mesh = new T.Mesh(
      new T.TubeGeometry(
        spline,
        Math.max(5, points.length * 3),
        radius,
        6,
        false,
      ),
      m,
    );
    mesh.scale.setScalar(0.001);
    head.add(mesh);
    return mesh;
  }
  function pad(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const p = new T.Mesh(new T.SphereGeometry(1, 14, 10), m);
    p.position.set(x, y, z).multiplyScalar(0.001);
    p.scale.set(w, h, d).multiplyScalar(0.001);
    head.add(p);
    return p;
  }
  const complexion = tinted.clone();
  complexion.color.copy(skin.color);
  // y, temple radius, front, occiput, nose extension, wing radius
  const planes = [
    [63, 8, 75, 55, 0, 10],
    [67, 29, 85, 22, 0, 11],
    [74, 46, 91, -15, 0, 11],
    [81, 60, 94, -39, 0, 12],
    [89, 69, 92, -56, 0, 11],
    [98, 76, 89, -66, 0, 11],
    [105, 79, 94, -74, 0, 12],
    [112, 82, 96, -83, 0, 12],
    [119, 85, 94, -86, 0, 11],
    [126, 87, 93, -93, 1, 16],
    [131, 89, 92, -97, 7, 16],
    [134, 90, 92, -98, 18, 16],
    [138, 91, 91, -98, 27, 16],
    [143, 93, 91, -99, 30, 13],
    [150, 95, 90, -99, 24, 12],
    [159, 96, 88, -99, 17, 12],
    [169, 95, 84, -100, 17, 11],
    [182, 96, 85, -102, 12, 11],
    [194, 98, 94, -103, 6, 14],
    [205, 98, 97, -104, 1, 13],
    [229, 97, 95, -99, 0, 13],
    [262, 84, 79, -92, 0, 13],
    [293, 52, 48, -57, 0, 13],
    [308, 1, 1, -3, 0, 13],
  ];
  const face = part(
    complexion,
    planes.length,
    56,
    true,
    (t, i) => {
      // Concentrate sampling around the centre of the face.
      const a = 2 * Math.PI * t - 0.46 * Math.sin(2 * Math.PI * t);
      const f = Math.cos(a),
        s = Math.sin(a),
        front = Math.max(0, f);
      const [y, w, nape, back, nose, width] = planes[i];
      const x = w * s;
      const cheek =
        Math.exp(-(((Math.abs(x) - 49) / 29) ** 2 + ((y - 145) / 17) ** 2)) *
        front;
      const nostril =
        Math.exp(-(((Math.abs(x) - 13) / 5) ** 2 + ((y - 137) / 5) ** 2)) *
        front;
      const mouth =
        Math.exp(-(((Math.abs(x) - 22) / 12) ** 2 + ((y - 112) / 12) ** 2)) *
        front;
      const brow =
        Math.exp(-(((Math.abs(x) - 44) / 20) ** 2 + ((y - 196) / 8) ** 2)) *
        front;
      const shade =
        0.68 + 0.32 * front + 0.11 * cheek - 0.22 * nostril - 0.06 * mouth;
      const chin = T.MathUtils.smoothstep(y, 68, 110);
      const tint = new T.Color(1, 0.92, 0.86).multiplyScalar(
        shade * (0.65 + 0.35 * chin),
      );
      if (y < 144 && y > 128)
        tint.g *= 1 - 0.12 * Math.exp(-((x / 18) ** 2)) * front;
      const z =
        (f > 0 ? nape * f ** 0.74 : -back * f) +
        nose * Math.exp(-((x / width) ** 2)) * front +
        7 * cheek +
        8 * nostril +
        1.3 * mouth +
        6 * brow;
      return [x, y + Math.max(0, 1 - f) * 13 * (1 - chin), z, tint.getHex()];
    },
    "rig:face",
  );
  face.userData.complexion = true;
  const stem = part(
    complexion,
    5,
    24,
    true,
    (u, i) => {
      const [y, w, d, c] = [
        [-34, 68, 58, 0],
        [12, 62, 58, -1],
        [48, 56, 56, -6],
        [81, 61, 63, -10],
        [121, 73, 69, -7],
      ][i];
      const a = u * 2 * Math.PI;
      return [
        Math.sin(a) * w,
        y,
        Math.cos(a) * d + c,
        [0x73535a, 0xb18572, 0xdbbda5, 0x956d65, 0x9f7876][i],
      ];
    },
    "rig:throat",
  );
  // A small asymmetric smile. The lip surface tapers flush at the corners.
  const lips = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    side: T.DoubleSide,
  });
  part(
    lips,
    6,
    23,
    false,
    (t, j) => {
      const f = t * 2 - 1,
        full = 1 - f * f;
      const height =
        110 + 4 * f * f - 2.4 * f + Math.exp(-(((f + 0.87) * 6) ** 2)) * 1.3;
      return [
        f * 29,
        height + [-7, -4, -0.85, 0.65, 3.3, 4.4][j] * full,
        95.6 - 3.6 * f * f + [0, 2.9, 1.8, 2, 1.6, 0][j] * full,
        [0xb26549, 0xc97759, 0x541b20, 0x321420, 0x803628, 0xab5038][j],
      ];
    },
    "rig:smile",
  );
  for (const s of [-1, 1]) {
    const ear = pad(skin, s * 95, 151, -13, 13, 25, 17);
    ear.rotation.x = -0.38;
    pad(rust, 105 * s, 152, -12, 4, 15, 10).rotation.x = -0.34;
    detail(
      skin,
      [
        [105 * s, 143, -12],
        [107 * s, 152, -17],
        [106 * s, 165, -15],
        [102 * s, 166, -7],
      ],
      2.7,
    );
    pad(ink, 104 * s, 145, -6, 6.3, 11, 9);
    pad(copper, 109 * s, 145, -6, 3, 8, 7);
    pad(signal, 111 * s, 145, -6, 1.7, 4, 4);
    pad(rust, 10 * s, 135, 108, 3.2, 1.55, 2.4).rotation.y = 0.45 * s;
    // Threaded hinge running above the ear.
    detail(
      ink,
      [
        [s * 95, 184, 65],
        [s * 103, 188, 44],
        [s * 105, 184, 13],
        [s * 102, 174, -16],
        [s * 95, 154, -33],
      ],
      5.6,
    );
    detail(
      copper,
      [
        [s * 99, 190, 62],
        [s * 105, 192, 43],
        [s * 107, 188, 21],
      ],
      2.4,
    );
    detail(
      signal,
      [
        [s * 106, 183, 46],
        [s * 109, 181, 30],
      ],
      1.9,
    );
  }
  // Polarised shield. The lower cutout follows the nose. A painted
  // reflection keeps the lens readable in the atlas without an HDR cubemap.
  const mirror = new T.MeshStandardMaterial({
    roughness: 0.19,
    metalness: 0.24,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const bands = [
    0, 0.044, 0.075, 0.12, 0.22, 0.36, 0.46, 0.5, 0.55, 0.58, 0.64, 0.77, 0.88,
    0.91, 0.97, 1,
  ];
  const swatch = [
    0x091321, 0x0d1f33, 0x113954, 0x144162, 0x1a5070, 0x2098aa, 0x29cbd1,
    0xf2fff6, 0x90ffdd, 0x209fbd, 0x126191, 0x162856, 0x0d172e, 0x080f20,
    0x1f2b43, 0x070f1e,
  ];
  function lens(t: number, h: number, offset = 0) {
    const x = t * 2 - 1,
      a = x * (1.2 + 0.098 * h);
    const edge = Math.abs(x),
      middle = Math.exp(-((x / 0.21) ** 2));
    const bottom = 151 + 15 * middle + 23 * edge ** 3;
    const top = 197 + 7 * edge ** 2 - 6 * middle;
    const v = bottom + (top - bottom) * h;
    const bulge = 3.1 * Math.sin(h * Math.PI) + offset;
    return [(110 + bulge) * Math.sin(a), v, (112 + bulge) * Math.cos(a) + 5];
  }
  part(
    mirror,
    bands.length,
    61,
    false,
    (t, i) => {
      const x = t * 2 - 1,
        uv = bands[i];
      const f = 0.84 + Math.cos(x * 10 - 2) * 0.13;
      const h =
        uv +
        Math.sin(uv * Math.PI) *
          (0.055 * Math.cos(5 * x) + 0.028 * Math.sin(12 * x));
      const color = new T.Color(swatch[i]).multiplyScalar(
        f * (i > 4 && i < 10 ? 1.46 : 1.04),
      );
      const [a, b, c] = lens(t, h);
      if (Math.abs(x) > 0.96) color.setHex(0x10273e);
      return [a, b, c, color.getHex()];
    },
    "rig:visor",
  );
  const lacquer = new T.MeshStandardMaterial({
    color: 0x0c1729,
    roughness: 0.32,
  });
  detail(
    lacquer,
    Array.from({ length: 19 }, (_, i) => lens(i / 18, 1)),
    3.5,
  );
  detail(
    ink,
    Array.from({ length: 25 }, (_, i) => lens(i / 24, 0)),
    1.65,
  );
  for (const k of [0.195, 0.233, 0.73]) {
    detail(
      signal,
      [lens(k, 0.65, 0.86), lens(k + 0.055, 0.84, 1.1)],
      k === 0.195 ? 1.2 : 0.66,
    );
  }
  // Close-trimmed sides with a taper behind the ear and a swept top.
  const scalp = part(hair, 9, 32, true, (t, i) => {
    const [y, w, d, c] = [
      [113, 36, 40, -47],
      [136, 72, 57, -38],
      [160, 93, 71, -31],
      [186, 102, 88, -18],
      [211, 104, 108, -7],
      [245, 104, 110, -7],
      [279, 93, 96, -11],
      [310, 66, 67, -10],
      [328, 1, 1, -11],
    ][i];
    const a = 2 * Math.PI * t,
      f = Math.cos(a);
    return [
      Math.sin(a) * w,
      y + Math.max(0, 1 - i * 0.25) * 63 * (1 + f),
      d * f + c,
    ];
  });
  scalp.name = "rig:undercut";
  const wrap = part(
    tinted,
    7,
    48,
    true,
    (t, i) => {
      const a = 2 * Math.PI * t;
      const [y, w, d, c] = [
        [204, 102, 108, 0x651e1f],
        [207, 108, 113, 0xc63915],
        [211, 109, 114, 0xff6718],
        [213, 109, 114, 0xffad24],
        [229, 111, 115, 0xffcb3b],
        [235, 109, 113, 0xf5851b],
        [237, 102, 109, 0x773139],
      ][i];
      return [
        Math.sin(a) * w,
        y + 6 * Math.sin(a) - 4 * Math.cos(2 * a) + 1.5 * Math.sin(a * 4 + i),
        Math.cos(a) * d - 7,
        c,
      ];
    },
    "rig:wrap",
  );
  // Three raised dashes opposite a dark break in the wrap.
  for (let i = 0; i < 3; i++) {
    detail(
      i ? ink : warm,
      [
        [42 + i * 10, 216, 99 - i * 5],
        [52 + i * 10, 231, 94 - i * 6],
      ],
      2.3,
    );
  }
  pad(warm, 0, 210, -123, 24, 17, 18);
  pad(copper, 0, 214, -129, 14, 16, 16);
  return { complexion, signal };
}

// Sculpt broad, tapered locks along a wave-shaped crown. Each lock has
// a ridge and a shaded underside. The tips drift toward the trailing arm.
function breaker(head: T.Group) {
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.48,
  });
  const pieces: T.BufferGeometry[] = [];
  type Strand = [number, number, number][];
  function lock(
    path: Strand,
    w: number,
    depth: number,
    roll: number,
    color: number,
    tip: number,
  ) {
    const guide = new T.CatmullRomCurve3(path.map((x) => new V(...x)));
    const frames = guide.computeFrenetFrames(10, false);
    const point = new V(),
      axis = new V(),
      normal = new V();
    const shade = new T.Color(),
      end = new T.Color(tip);
    const shape = sculpt(material, 11, 9, true, (t, j) => {
      const s = j / 10;
      const tangent = frames.tangents[j];
      axis.copy(frames.normals[j]).applyAxisAngle(tangent, roll);
      normal.crossVectors(axis, tangent).normalize();
      const a = 2 * Math.PI * t,
        h = Math.cos(a),
        k = Math.sin(a);
      const volume =
        (0.12 + 0.88 * Math.sin(Math.PI * (0.14 + 0.86 * s)) ** 0.72) *
        (1 - 0.34 * s);
      const thick = s === 1 ? 0.018 : volume;
      guide.getPoint(s, point);
      point
        .addScaledVector(axis, k * w * thick)
        .addScaledVector(normal, depth * thick * (h + 0.19 * Math.cos(a * 2)));
      const value =
        0.54 +
        0.52 * Math.max(0, h) +
        0.33 * Math.max(0, -k) +
        0.25 * Math.cos(a * 3 + 0.3);
      shade
        .setHex(color)
        .lerp(end, s ** 2.8)
        .multiplyScalar(value);
      return [point.x, point.y, point.z, shade.getHex()];
    });
    pieces.push(shape.geometry);
  }
  const blue = 0x141e36,
    slate = 0x2d4961,
    deep = 0x111328;
  // The short locks establish a tapered nape underneath the long crest.
  for (const s of [-1, 1]) {
    lock(
      [
        [s * 61, 237, 68],
        [s * 90, 255, 24],
        [s * 97, 248, -54],
        [s * 73, 213, -123],
      ],
      33,
      24,
      0.4,
      deep,
      slate,
    );
    lock(
      [
        [s * 62, 250, 43],
        [s * 87, 282, 2],
        [s * 88, 273, -66],
        [s * 64, 241, -143],
      ],
      33,
      27,
      0.58,
      blue,
      slate,
    );
    lock(
      [
        [s * 67, 248, 15],
        [s * 74, 271, -49],
        [s * 66, 255, -110],
        [s * 35, 211, -148],
      ],
      34,
      23,
      0.1,
      deep,
      slate,
    );
    lock(
      [
        [s * 54, 257, 39],
        [s * 79, 300, 14],
        [s * 67, 316, -70],
        [s * 17, 271, -159],
      ],
      35,
      32,
      0.15,
      blue,
      0x3b7282,
    );
  }
  lock(
    [
      [-57, 238, 67],
      [-38, 304, 60],
      [11, 334, -14],
      [55, 321, -97],
      [67, 288, -158],
    ],
    49,
    36,
    0.22,
    blue,
    slate,
  );
  lock(
    [
      [10, 237, 76],
      [55, 297, 59],
      [74, 309, 10],
      [111, 310, -81],
      [117, 320, -102],
    ],
    32,
    28,
    0.12,
    blue,
    0x286a7d,
  );
  lock(
    [
      [3, 234, 65],
      [12, 292, 80],
      [39, 335, 26],
      [92, 341, -65],
    ],
    40,
    31,
    0.13,
    0x1d2d46,
    0x3e91a0,
  );
  lock(
    [
      [-64, 244, 60],
      [-38, 319, 64],
      [8, 357, 7],
      [55, 362, -72],
      [64, 350, -116],
    ],
    35,
    24,
    0.33,
    0x1e314a,
    0x39989e,
  );
  lock(
    [
      [-76, 244, 41],
      [-61, 290, 57],
      [-17, 339, 42],
      [64, 375, -12],
    ],
    21,
    13,
    0.16,
    0x167985,
    0x66e6cd,
  );
  lock(
    [
      [-40, 235, 85],
      [-12, 294, 103],
      [48, 316, 75],
      [91, 305, 17],
    ],
    32,
    23,
    0.12,
    blue,
    slate,
  );
  lock(
    [
      [-12, 226, 94],
      [34, 260, 102],
      [72, 252, 78],
      [89, 201, 72],
    ],
    18,
    15,
    0.31,
    0x172237,
    0x31939c,
  );
  lock(
    [
      [-76, 228, 41],
      [-85, 273, 64],
      [-73, 317, 29],
      [-53, 325, -36],
    ],
    21,
    16,
    0.68,
    blue,
    0x378692,
  );
  lock(
    [
      [28, 229, 67],
      [75, 257, 61],
      [105, 262, 14],
      [128, 251, -47],
    ],
    22,
    17,
    0.19,
    deep,
    slate,
  );
  lock(
    [
      [-55, 258, -26],
      [-41, 304, -68],
      [-32, 293, -116],
      [-10, 241, -161],
    ],
    34,
    22,
    0.2,
    0x172339,
    0x21506a,
  );
  lock(
    [
      [28, 268, -20],
      [32, 316, -63],
      [16, 312, -123],
      [-34, 259, -166],
    ],
    34,
    25,
    0.44,
    0x1d3045,
    0x287a83,
  );
  lock(
    [
      [14, 281, -46],
      [8, 310, -85],
      [-9, 301, -115],
      [-49, 276, -153],
    ],
    21,
    10,
    0.24,
    0x185668,
    0x41cfbb,
  );
  lock(
    [
      [-94, 262, 5],
      [-102, 275, -41],
      [-72, 266, -92],
      [-57, 230, -125],
    ],
    12,
    8,
    0.38,
    0x205668,
    0x2eaea5,
  );
  const crest = new T.Mesh(mergeGeometries(pieces)!, material);
  crest.name = "rig:breaker";
  crest.scale.setScalar(0.001);
  head.add(crest);
}

// The gameplay code owns cooldowns and effects. This optional input only
// colours the equipment and opens a short, swept pair of water fins.
const powerTint = {
  Lightning: 0x86bbff,
  Aegis: 0x59ffd2,
  Blast: 0xff8950,
  "High jump": 0xffb745,
  Glide: 0x70eeff,
  Dive: 0x6094ff,
  Surge: 0xbeff68,
  compass: 0x59f8ff,
  manta: 0x43e8bf,
  aurora: 0xc995ff,
  daybreak: 0xffb643,
  vector: 0xd5f642,
  abyss: 0xffc867,
};
export type RiderPower = keyof typeof powerTint;
export function powerKit(
  root: T.Group,
  arms: Chain[],
  textile: T.MeshStandardMaterial,
  signal: T.MeshStandardMaterial,
) {
  const ink = new T.Color(0x58fffc),
    rest = new T.Color(0x28e5ed),
    warm = new T.Color(0xff9e27);
  let selected: RiderPower | undefined,
    mix = 0;
  function setPower(kind?: RiderPower) {
    selected = kind;
    if (kind) ink.setHex(powerTint[kind]);
  }
  // Fixed lengths in forearm space. 'fore' scales Y to the measured length.
  // The narrow white line is recessed between two strips of dark rubber.
  const band = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0.32,
  });
  const rubber = 0x0a1729,
    alloy = 0x376078;
  const rings = [
    [0.064, 0.034, rubber],
    [0.066, 0.038, rubber],
    [0.074, 0.039, alloy],
    [0.093, 0.039, alloy],
    [0.102, 0.039, rubber],
    [0.124, 0.04, rubber],
    [0.148, 0.041, alloy],
    [0.163, 0.042, rubber],
    [0.182, 0.043, rubber],
    [0.196, 0.044, alloy],
    [0.201, 0.039, rubber],
  ];
  const emitter = sculpt(band, rings.length, 20, true, (u, j) => {
    const [y, r, c] = rings[j],
      a = u * 2 * Math.PI;
    return [r * Math.sin(a), y + 0.012 * Math.sin(a), r * Math.cos(a), c];
  });
  const strip = sculpt(signal, 2, 20, true, (u, j) => {
    const a = u * 2 * Math.PI,
      r = 0.041 + j * 0.001;
    return [
      r * Math.sin(a),
      0.109 + j * 0.024 + 0.012 * Math.sin(a),
      r * Math.cos(a),
    ];
  });
  strip.name = "rig:charge";
  emitter.name = "rig:emitter";
  for (const arm of arms) arm.fore.add(emitter.clone(), strip.clone());
  const light = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    transparent: true,
    vertexColors: true,
    depthWrite: false,
    toneMapped: false,
  });
  const vertices: number[] = [],
    indices: number[] = [],
    rgba: number[] = [];
  const span = 21,
    steps = [0, 0.18, 0.69, 0.86, 1];
  for (let fin = 0; fin < 4; fin++) {
    for (let i = 0; i < span; i++) {
      const s = i / (span - 1);
      for (let j = 0; j < steps.length; j++) {
        const id = vertices.length / 3;
        const bright = [0.27, 0.4, 0.88, 1, 0.52][j];
        vertices.push(0, 0, 0);
        rgba.push(
          bright,
          bright,
          bright,
          [0, 0.27, 0.78, 1, 0][j] * (1 - s ** 4),
        );
        if (i && j) indices.push(id - 6, id - 1, id, id - 6, id, id - 5);
      }
    }
  }
  const geo = new T.BufferGeometry();
  const points = new T.Float32BufferAttribute(vertices, 3).setUsage(
    T.DynamicDrawUsage,
  );
  geo.setAttribute("position", points);
  geo.setAttribute("color", new T.Float32BufferAttribute(rgba, 4));
  geo.setIndex(indices);
  geo.boundingSphere = new T.Sphere(new V(0, 0.7, 0), 2.5);
  const fins = new T.Mesh(geo, light);
  fins.name = "rig:power-fins";
  fins.visible = false;
  root.add(fins);
  const start = new V(),
    base = new V(),
    axis = new V(),
    cross = new V();
  function pulse(
    r: Ride,
    dt: number,
    reset: boolean,
    stand: number,
    fall: number,
    travel: number,
  ) {
    const target = selected ? (1 - stand) * (1 - fall) : 0;
    mix = reset
      ? target
      : T.MathUtils.lerp(mix, target, 1 - Math.exp(-dt * 10));
    const boost = Math.max(mix, r.charge * 0.78);
    const intensity = boost * (1 + 0.095 * Math.sin(r.elapsed * 8));
    textile.emissive.copy(rest).lerp(warm, r.charge).lerp(ink, mix);
    textile.emissiveIntensity = 0.105 + intensity * 1.84;
    signal.emissive.copy(textile.emissive);
    signal.emissiveIntensity = 0.45 + intensity * 1.3;
    fins.visible = mix > 0.012;
    if (!fins.visible) return;
    light.color.copy(ink).multiplyScalar(1.48);
    light.opacity = mix;
    let id = 0;
    for (const arm of arms) {
      const side = arm.side;
      start.copy(arm.fore.position).lerp(arm.upper.position, 0.14);
      axis.subVectors(arm.upper.position, arm.fore.position).normalize();
      cross.set(side, 0.5, -travel * 0.15);
      cross.addScaledVector(axis, -axis.dot(cross)).normalize();
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < span; i++) {
          const s = i / (span - 1),
            arch = Math.sin(s * Math.PI),
            p = s * mix;
          const l = j ? 0.68 : 1;
          base.copy(start).addScaledVector(cross, 0.035);
          base.x += side * l * p * (0.13 + 0.14 * arch - 0.09 * r.lean);
          base.y +=
            l *
            p *
            (0.25 -
              j * 0.14 +
              arch * 0.18 +
              0.055 * Math.sin(5 * r.elapsed - 6 * s + side));
          base.z -=
            travel * p * (0.74 + 0.035 * Math.sin(7 * s + 4 * r.elapsed)) * l;
          const breadth = arch ** 0.86 * (0.085 - j * 0.032) * mix;
          for (const h of steps) {
            points.setXYZ(
              id++,
              base.x + side * breadth * h * 0.53,
              base.y + breadth * h,
              base.z + travel * breadth * h * 0.25,
            );
          }
        }
      }
    }
    points.needsUpdate = true;
  }
  return { setPower, pulse, fins };
}
