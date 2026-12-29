import { slamSplash } from "./slamSplash";
import { krakenAttacks } from "./krakenAttacks";
import { krakenFate } from "./krakenFate";
import * as T from "three";
import { krakenHead } from "./krakenHead";
import { krakenArms } from "./krakenArms";
import {
  advanceDen,
  crownHeight,
  armSample,
  den,
  krakenPath,
  worldPoint,
} from "./krakenPath";
import { riderScale as unit } from "./mapWater";
import type { Ride } from "./ride";
import type { Power, powerRun } from "./powers";

export type BossState = {
  hp: number;
  cue: string;
  hearts: number;
  seconds: number;
  returning: boolean;
  vulnerable?: boolean;
};
const clamp = T.MathUtils.clamp;
const smooth = T.MathUtils.smoothstep;
function sculpture(parent: T.Group, compact: boolean) {
  const root = new T.Group();
  parent.add(root);
  root.position.set(den.x, 0, den.z);
  root.rotation.y = den.yaw;
  const head = krakenHead(compact),
    arms = krakenArms(armSample, compact);
  root.add(head.group, arms.group);
  root.traverse((child) => {
    if (child instanceof T.Mesh) child.material.fog = false;
  });
  const bolt = new T.Mesh(
    new T.OctahedronGeometry(0.25),
    new T.MeshBasicMaterial({ color: 0xfffaac }),
  );
  const spear = new T.Group();
  const glow = new T.MeshBasicMaterial({ color: 0x81faff, fog: false });
  const barb = new T.Mesh(new T.ConeGeometry(0.16, 0.52, 5), glow);
  const trail = new T.Mesh(new T.ConeGeometry(0.065, 1.65, 6), glow);
  trail.position.y = -1;
  trail.rotation.z = Math.PI;
  spear.add(barb, trail);
  spear.visible = false;
  parent.add(spear);
  const thunder = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 5, 1, true),
    new T.MeshBasicMaterial({ color: 0xd6fcff, fog: false }),
    24,
  );
  thunder.frustumCulled = false;
  thunder.visible = false;
  const blast = new T.Mesh(
    new T.TorusGeometry(1, 0.042, 5, 64),
    new T.MeshBasicMaterial({
      color: 0xffb14d,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  blast.visible = false;
  parent.add(bolt, thunder, blast);
  bolt.visible = false;
  const flares = new T.InstancedMesh(
    new T.OctahedronGeometry(0.08),
    new T.MeshBasicMaterial({ color: 0xffb241 }),
    44,
  );
  flares.frustumCulled = false;
  parent.add(flares);
  return {
    root,
    head,
    arms,
    bolt,
    spear,
    thunder,
    blast,
    flares,
    splash: slamSplash(root, compact),
    fate: krakenFate(root, head.group, arms.group, compact),
  };
}
export function kraken(
  parent: T.Group,
  compact = typeof matchMedia !== "undefined" &&
    matchMedia("(pointer: coarse)").matches,
) {
  let model: ReturnType<typeof sculpture> | undefined;
  let hp = 100,
    hearts = 3,
    start = -1,
    end = -1,
    hit = -100,
    hurt = -100,
    bolt = -100,
    near = false,
    feedbackAt = -100,
    feedback = "";
  let crownArrival = 0;
  // The wreck has a fixed takeoff point but the rider can use the whole
  // width of the deck. Solve the flight to the head from the actual lip.
  function launchCrown(r: Ride, sea: number) {
    if (start < 0 || end >= 0 || !r.air || r.recovery || path.mounted) return;
    const dx = den.x - r.x * unit,
      dz = den.z - r.z * unit;
    const distance = Math.hypot(dx, dz);
    const heading = Math.atan2(dx, dz);
    if (distance > 18 || distance < 14 || Math.cos(heading - r.heading) < 0.78)
      return;
    const duration = 3.2;
    r.heading = heading;
    r.speed = distance / (unit * duration);
    r.vertical =
      (crownHeight - sea - r.air * unit) / (unit * duration) + 5 * duration;
    crownArrival = r.elapsed + duration;
    return duration;
  }
  let shot: Power | undefined;
  let queued: Power | undefined;
  let inFlight = false;
  let fired = -Infinity,
    flying = false,
    crownShot = false;
  const muzzle = new T.Vector3();
  function fire(r: Ride, waterline = 0) {
    if (
      start < 0 ||
      end >= 0 ||
      path.mounted ||
      r.recovery ||
      r.elapsed - fired < 0.62
    )
      return false;
    fired = r.elapsed;
    flying = true;
    crownShot = vulnerable();
    muzzle.set(r.x * unit, waterline + r.air * unit + 0.1, r.z * unit);
    return true;
  }
  let impactColor = 0xffb241;
  const vulnerable = () => hp > 0 && hp <= 12 && hearts > 0;
  const attacks = krakenAttacks();
  let lastCue = "",
    state: BossState | undefined;
  const path = krakenPath();
  const launch = new T.Vector3(),
    point = new T.Vector3(),
    ember = new T.Object3D(),
    arcStart = new T.Vector3(),
    arcEnd = new T.Vector3(),
    axis = new T.Vector3(0, 1, 0),
    segment = new T.Vector3();
  // A current sweeps around the back, under the raised left arm and back
  // to the mouth of the central ramp. Steering releases it at any point.
  const loop = new T.CatmullRomCurve3(
    [
      [0, -13.1],
      [-2, -15.6],
      [-8, -14],
      [-11, -7],
      [-9, -0.6],
      [-7.1, 5.7],
      [-6.2, 13],
      [-4.5, 18],
      [-1.9, 19.5],
      [0, 18],
      [0, 16],
    ].map(([x, z]) => new T.Vector3(x, 0, z)),
  );
  let returning = false,
    launched = false,
    progress = 0;
  const current = new T.Vector3(),
    ahead = new T.Vector3();
  function follow(r: Ride, steer: number, dt: number) {
    if (launched && !r.air) {
      launched = false;
      returning = true;
      progress = 0;
    }
    if (!returning) return;
    if (steer || end >= 0) {
      returning = false;
      return;
    }
    progress = Math.min(1, progress + dt / 11);
    loop.getPointAt(progress, current);
    loop.getTangentAt(progress, ahead);
    // Let the assisted route bow inward during the pull. Steering still
    // releases the current and hands full control back to the rider.
    const pull =
      attacks.kind === "undertow"
        ? 0.16 *
          smooth(r.elapsed - attacks.at, -2.3, 0) *
          (1 - smooth(r.elapsed - attacks.at, 0, 1.2))
        : 0;
    const goal = worldPoint(current.x * (1 - pull), current.z * (1 - pull));
    const heading = den.yaw + Math.atan2(ahead.x, ahead.z) - r.heading;
    r.heading +=
      Math.atan2(Math.sin(heading), Math.cos(heading)) * Math.min(1, dt * 8);
    r.x = T.MathUtils.lerp(r.x, goal.x / unit, 0.45);
    r.z = T.MathUtils.lerp(r.z, goal.z / unit, 0.45);
    r.speed = 13;
    r.lean = clamp(heading * 1.8, -0.95, 0.95);
    if (progress >= 1) returning = false;
  }
  function reset() {
    if (!hp) {
      advanceDen();
      model?.root.position.set(den.x, 0, den.z);
    }
    crownArrival = 0;
    hp = 100;
    hearts = 3;
    start = end = -1;
    hit = hurt = bolt = -100;
    fired = -Infinity;
    flying = false;
    shot = queued = undefined;
    inFlight = false;
    near = false;
    feedbackAt = -100;
    attacks.reset();
    state = undefined;
    returning = launched = false;
    path.reset();
    if (model)
      model.spear.visible =
        model.root.visible =
        model.thunder.visible =
        model.blast.visible =
        model.bolt.visible =
        model.flares.visible =
          false;
  }
  function enter(r: Ride) {
    reset();
    const entrance = worldPoint(0, 19);
    r.x = entrance.x / unit;
    r.z = entrance.z / unit;
    r.heading = den.yaw + Math.PI;
    r.speed = 5;
  }
  function strike(
    time: number,
    damage: number,
    cue: string,
    crown = false,
    harpoon = false,
  ) {
    if (!hp || !hearts) return;
    // The repeating weapon can finish the exposed crown from the water.
    if (harpoon && vulnerable()) hp = Math.max(0, hp - damage);
    else if (crown && vulnerable()) hp = 0;
    else hp = Math.max(1, hp - damage);
    if (crown) hearts = Math.min(3, hearts + 1);
    if (vulnerable()) attacks.reset();
    impactColor = harpoon
      ? 0x81faff
      : !crown && shot === "Lightning"
        ? 0x63e5ff
        : 0xffb241;
    hit = time;
    lastCue = cue;
    if (!hp) {
      end = time;
      attacks.reset();
      state = {
        hp,
        hearts,
        seconds: Math.floor(time - start),
        cue: "Kraken defeated",
        vulnerable: false,
        returning: false,
      };
    }
  }
  function shoot(r: Ride, power?: Power) {
    if (power === "Aegis" || vulnerable()) return;
    const area = power === "Lightning" || power === "Blast";
    if (start < 0 || end >= 0) return;
    // Don't overwrite a board shot that's still travelling to the head.
    if (area && r.elapsed - bolt < 0.4) {
      queued = power;
      return;
    }
    if (
      !area &&
      (r.elapsed - bolt < 2 ||
        (lastCue !== "Harpoon hit" && r.elapsed - hit < 0.55))
    )
      return;
    const dx = den.x - r.x * unit,
      dz = den.z - r.z * unit;
    if (
      !area &&
      dx * Math.sin(r.heading) + dz * Math.cos(r.heading) <
        0.42 * Math.hypot(dx, dz)
    )
      return;
    inFlight = true;
    shot = power;
    bolt = r.elapsed;
    launch.set(r.x * unit, 0.52 + r.air * unit, r.z * unit);
  }
  function update(
    r: Ride,
    powers: ReturnType<typeof powerRun>,
    drive: boolean,
    waterline = 0,
  ) {
    const x = r.x * unit - den.x,
      z = r.z * unit - den.z;
    const dist = Math.hypot(x, z);
    const t = r.elapsed;
    if (!hp && t - end > 7) return reset();
    // Keep the original aggro radius. Allow a full turn beyond the
    // 56-unit wreck run-up before ending an established encounter.
    if (dist > 68 && hp) {
      if (near || start >= 0) reset();
      return;
    }
    near = dist < 21;
    if (!near && start < 0) return;
    if (start < 0) {
      start = t;
      attacks.reset(t);
    }
    if (end >= 0) {
      if (!hp && state && t - end > 3.6 && state.cue === "Kraken defeated")
        state = { ...state, cue: "Keeper \u00b7 Channel clear" };
      return;
    }
    if (flying && t - fired >= 0.32) {
      flying = false;
      strike(t, 2, "Harpoon hit", false, true);
      if (!hp) return;
    }
    if (inFlight && t - bolt >= 0.38 && !vulnerable()) {
      inFlight = false;
      if (shot === "Lightning") strike(t, 22, "Lightning strike");
      else if (shot === "Blast") strike(t, 18, "Blast hit");
      else strike(t, 14, "Power hit");
      if (!hp) return;
    }
    if (queued && t - bolt >= 0.4) {
      const power = queued;
      queued = undefined;
      shoot(r, power);
    }
    if (crownArrival && (!r.air || t > crownArrival + 0.35)) crownArrival = 0;
    const deck = waterline + r.air * unit;
    if (
      !path.mounted &&
      r.air &&
      r.vertical < 0 &&
      dist < 1.45 &&
      deck <= crownHeight + 0.08 &&
      deck >= crownHeight - 0.38
    ) {
      crownArrival = 0;
      path.landCrown(r);
      strike(t, 28, "Crown strike", true);
      if (!hp) return;
    }
    if (
      powers.active !== "Dive" &&
      !returning &&
      !launched &&
      !path.mounted &&
      dist < 17 &&
      dist > 3.2
    )
      path.catchTip(r, waterline, drive);
    if (!path.mounted && dist < 3.18 && deck < crownHeight - 0.38) {
      const angle = Math.atan2(x, z);
      r.x = (den.x + 3.22 * Math.sin(angle)) / unit;
      r.z = (den.z + 3.22 * Math.cos(angle)) / unit;
      r.heading += Math.atan2(
        Math.sin(angle - r.heading),
        Math.cos(angle - r.heading),
      );
      r.speed = 6;
    }
    const result = vulnerable()
      ? undefined
      : attacks.update(
          r,
          hp,
          x,
          z,
          path.mounted,
          powers.dive(t) > 0.4 ||
            powers.skillId === "compass" ||
            powers.skillId === "abyss" ||
            powers.active === "Aegis",
        );
    if (result) {
      feedback = result;
      feedbackAt = t;
      if (result === "Wave hit" && t - hurt >= 1.8) {
        hurt = t;
        r.speed *= 0.52;
        r.recovery = 0.55;
        hearts--;
        if (hearts === 0) {
          end = t;
          attacks.reset();
        }
      }
    }
    let cue = "Fire harpoons or ride a gold arm";
    if (!hearts) cue = compact ? "Washed out" : "Washed out · K to retry";
    else if (dist > 58) cue = "Turn back to stay in the fight";
    else if (crownArrival) cue = "Incoming crown strike";
    else if (dist > 28) cue = "Follow the gold line to the wreck";
    else if (vulnerable())
      cue = path.mounted
        ? "Finish on the crown"
        : "Crown exposed · Fire or climb";
    else if (t - feedbackAt < 1) cue = feedback;
    else if (lastCue === "Harpoon hit" && attacks.cue && !path.mounted)
      cue = attacks.cue;
    else if (t - hit < 1.2) cue = lastCue;
    else if (t - start < 2.1) cue = "Keeper · The channel is blocked!";
    else if (path.mounted)
      cue = path.crown ? "Crown strike" : "Ride to the crown";
    else if (attacks.cue) cue = attacks.cue;
    else if (t - start < 4.2) cue = "Keeper · Ride the gold tips";
    else if (returning) cue = "Return current · Steer to exit";
    else if (dist < 6) cue = "Turn out to the gold tips";
    const seconds = Math.floor((end < 0 ? t : end) - start);
    if (
      !state ||
      state.hp !== hp ||
      state.cue !== cue ||
      state.hearts !== hearts ||
      state.seconds !== seconds ||
      state.returning !== returning
    )
      state = { hp, cue, hearts, seconds, returning, vulnerable: vulnerable() };
  }
  function render(r: Ride) {
    if (start < 0) return;
    const t = r.elapsed;
    const m = (model ??= sculpture(parent, compact));
    const { root, head, arms, flares } = m;
    const death = !hp ? t - end : -1;
    const warning = attacks.warning;
    m.fate.update(t - start, death, !hp);
    m.splash(attacks.kind === "slam" && end < 0 ? t - attacks.at : -1);
    if (!root.visible) {
      m.bolt.visible =
        m.blast.visible =
        m.thunder.visible =
        flares.visible =
          false;
      return;
    }

    m.spear.visible = flying && end < 0;
    if (m.spear.visible) {
      const f = clamp((t - fired) / 0.32, 0, 1);
      point.set(den.x, crownShot ? 6.4 : 3.5, den.z);
      m.spear.position.lerpVectors(muzzle, point, f);
      m.spear.position.y += 4 * f * (1 - f);
      segment.subVectors(point, muzzle);
      segment.y += 4 - 8 * f;
      m.spear.quaternion.setFromUnitVectors(axis, segment.normalize());
    }
    const flash =
      lastCue === "Harpoon hit"
        ? 0.48 * (1 - smooth(t - hit, 0, 0.22))
        : 1 - smooth(t - hit, 0, 0.55);
    if (head.group.visible)
      head.update(t, hp / 100, flash, warning, death, vulnerable());
    if (arms.group.visible)
      arms.update(
        t,
        warning,
        flash,
        death,
        attacks.at - t,
        attacks.kind,
        hp / 100,
        vulnerable(),
      );
    const u = clamp((t - bolt) / 0.38, 0, 1);
    m.thunder.visible = shot === "Lightning" && t - bolt < 0.58;
    if (m.thunder.visible) {
      // Three branching channels converge at the crown. Freeze the bends
      // for each discharge so the silhouette is legible on slower displays.
      const width = 0.09 * (1 - smooth(t - bolt, 0.38, 0.58));
      for (let branch = 0; branch < 3; branch++) {
        arcStart.set(den.x, 6.58, den.z);
        for (let i = 1; i <= 8; i++) {
          const seed = bolt + branch * 22 + i * 87;
          arcEnd.set(
            den.x + (branch - 1) * i * 0.47 + Math.sin(seed) * 0.68,
            6.58 + i * 1.32,
            den.z + Math.cos(seed * 2.3) * 0.74,
          );
          segment.subVectors(arcEnd, arcStart);
          ember.position.lerpVectors(arcStart, arcEnd, 0.5);
          const radius = branch === 1 ? width : width * 0.54;
          ember.scale.set(radius, segment.length() + radius, radius);
          ember.quaternion.setFromUnitVectors(axis, segment.normalize());
          ember.updateMatrix();
          m.thunder.setMatrixAt(branch * 8 + i - 1, ember.matrix);
          arcStart.copy(arcEnd);
        }
      }
      m.thunder.instanceMatrix.needsUpdate = true;
    }
    m.blast.visible = shot === "Blast" && t - bolt < 0.65;
    if (m.blast.visible) {
      point.set(den.x, 3, den.z);
      m.blast.position.lerpVectors(launch, point, u);
      m.blast.lookAt(u < 1 ? point : launch);
      m.blast.scale.setScalar(0.25 + 6.5 * (t - bolt));
      m.blast.material.opacity = 1 - smooth(t - bolt, 0.38, 0.65);
    }
    m.bolt.visible = u < 1 && !m.thunder.visible;
    if (m.bolt.visible) {
      m.bolt.position.lerpVectors(launch, point.set(den.x, 3, den.z), u);
      m.bolt.position.y += 1.7 * Math.sin(u * Math.PI);
    }
    flares.visible = flash > 0;
    if (flash) {
      flares.material.color.set(impactColor);
      for (let i = 0; i < flares.count; i++) {
        const a = i * 2.4,
          d = 3 + (1 - flash) * (i % 5);
        ember.position.set(
          den.x + d * Math.sin(a),
          3 + Math.sin(i * 6) * (1 - flash) * 4,
          den.z + d * Math.cos(a),
        );
        ember.scale.setScalar(flash * 1.6);
        ember.updateMatrix();
        flares.setMatrixAt(i, ember.matrix);
      }
      flares.instanceMatrix.needsUpdate = true;
    }
  }
  return {
    enter,
    launchCrown,
    reset,
    update,
    render,
    shoot,
    fire,
    path,
    follow,
    rideRail(
      r: Ride,
      dt: number,
      steer: number,
      drive: boolean,
      drop: boolean,
    ) {
      const was = path.crown,
        crossing = path.across;
      path.rideRail(r, dt, steer, drive, drop);
      if (was && !crossing && !path.mounted && end < 0) launched = true;
      if (!was && path.crown) strike(r.elapsed, 28, "Crown strike", true);
    },
    get warning() {
      return attacks.warning && end < 0;
    },
    get launchWindow() {
      return attacks.launchWindow;
    },
    water: attacks.water,
    finale(time: number) {
      return !hp && state ? time - end : -1;
    },
    get state() {
      return state;
    },
    get near() {
      return start >= 0 && end < 0;
    },
  };
}
