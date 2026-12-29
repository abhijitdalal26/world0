import { specialEffects } from "./specialEffects";
import {
  weapons,
  moves,
  heavyDelay,
  shotMode,
  type ShotMode,
  type Special,
  type Weapon,
} from "./weapons";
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
  energy?: number;
  heavy?: number;
  mode?: ShotMode;
  ward?: number;
  cast?: string;
  casting?: boolean;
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
  const trail = new T.Mesh(
    new T.ConeGeometry(0.075, 1.65, 10),
    new T.MeshBasicMaterial({
      color: 0x90faff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  trail.position.y = -1;
  trail.rotation.z = Math.PI;
  const fork = new T.Group();
  for (const side of [-1, 1]) {
    const ray = new T.Mesh(new T.ConeGeometry(0.075, 1.22, 5), glow);
    ray.position.set(0.25 * side, -0.46, 0);
    ray.rotation.z = side * 0.29;
    fork.add(ray);
  }
  spear.add(barb, trail, fork);
  spear.visible = false;
  const arc = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 6, 1, true),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
    12,
  );
  arc.visible = arc.frustumCulled = false;
  parent.add(spear, arc);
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
    new T.OctahedronGeometry(0.11),
    new T.MeshBasicMaterial({
      color: 0xffb241,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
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
    arc,
    fork,
    glow,
    thunder,
    blast,
    flares,
    special: specialEffects(parent),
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
  let energy = 0,
    ready = 0,
    wardUntil = 0,
    castAt = -Infinity,
    pending = false;
  let casting: Special = "heavy",
    castWeapon: Weapon = "gun",
    castTime = 0.52,
    mode: ShotMode = "basic";
  const origin = new T.Vector3(),
    target = new T.Vector3();
  function special(r: Ride, waterline: number, weapon: Weapon, kind: Special) {
    if (
      start < 0 ||
      end >= 0 ||
      path.mounted ||
      r.recovery ||
      pending ||
      (kind === "heavy" ? r.elapsed < ready : energy < 100)
    )
      return false;
    if (kind === "ultimate") energy = 0;
    else {
      ready = r.elapsed + heavyDelay;
      if (weapon === "trident") wardUntil = r.elapsed + 2.5;
    }
    castAt = r.elapsed;
    castWeapon = weapon;
    casting = kind;
    castTime = kind === "heavy" ? 0.54 : 0.94;
    pending = true;
    origin.set(r.x * unit, waterline + r.air * unit + 0.4, r.z * unit);
    target.set(den.x, vulnerable() ? 6.4 : 3.5, den.z);
    return true;
  }
  let firedWeapon: Weapon = "gun",
    damage = 0;
  function fire(r: Ride, waterline = 0, weapon: Weapon = "gun") {
    if (
      start < 0 ||
      end >= 0 ||
      path.mounted ||
      r.recovery ||
      r.elapsed - fired < weapons[firedWeapon].delay
    )
      return false;
    fired = r.elapsed;
    firedWeapon = weapon;
    mode = shotMode(Math.hypot(r.x * unit - den.x, r.z * unit - den.z), r.air);
    damage = moves[weapon][mode].damage;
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
    energy = ready = wardUntil = 0;
    pending = false;
    castAt = -Infinity;
    if (model) model.special.group.visible = false;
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
      model.arc.visible =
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
    if (crown) {
      hearts = Math.min(3, hearts + 1);
      energy = Math.min(100, energy + 30);
    }
    if (vulnerable()) attacks.reset();
    impactColor = harpoon
      ? firedWeapon === "trident"
        ? 0xffed72
        : 0x81faff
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
  function isWeaponHit() {
    return (
      lastCue === weapons[firedWeapon].cue ||
      lastCue === moves[firedWeapon].close.name ||
      lastCue === moves[firedWeapon].air.name
    );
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
      (r.elapsed - bolt < 2 || (!isWeaponHit() && r.elapsed - hit < 0.55))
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
      energy = Math.min(100, energy + damage * 4);
      strike(
        t,
        damage,
        mode === "basic"
          ? weapons[firedWeapon].cue
          : moves[firedWeapon][mode].name,
        false,
        true,
      );
      if (!hp) return;
    }
    if (pending && t - castAt >= castTime) {
      pending = false;
      const move = moves[castWeapon][casting];
      if (casting === "ultimate" && castWeapon === "trident")
        hearts = Math.min(3, hearts + 1);
      if (casting === "heavy") energy = Math.min(100, energy + 12);
      strike(t, move.damage, move.name, false, true);
      impactColor = castWeapon === "gun" ? 0xff872f : 0x78eaff;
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
          t < wardUntil ||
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
    let cue = "Fire your weapon or ride a gold arm";
    if (!hearts) cue = compact ? "Washed out" : "Washed out · K to retry";
    else if (dist > 58) cue = "Turn back to stay in the fight";
    else if (crownArrival) cue = "Incoming crown strike";
    else if (dist > 28) cue = "Follow the gold line to the wreck";
    else if (vulnerable())
      cue = path.mounted
        ? "Finish on the crown"
        : "Crown exposed · Fire or climb";
    else if (t - feedbackAt < 1) cue = feedback;
    else if (isWeaponHit() && attacks.cue && !path.mounted) cue = attacks.cue;
    else if (t - hit < 1.2) cue = lastCue;
    else if (t - start < 2.1) cue = "Keeper · The channel is blocked!";
    else if (path.mounted)
      cue = path.crown ? "Crown strike" : "Ride to the crown";
    else if (attacks.cue) cue = attacks.cue;
    else if (t - start < 4.2) cue = "Keeper · Ride the gold tips";
    else if (returning) cue = "Return current · Steer to exit";
    else if (dist < 6) cue = "Turn out to the gold tips";
    const heavy = Math.max(0, Math.ceil(ready - t)),
      ward = Math.max(0, Math.ceil(wardUntil - t)),
      automatic = shotMode(dist, r.air);
    const cast =
      t - castAt < castTime + 0.75
        ? moves[castWeapon][casting].name
        : undefined;
    const seconds = Math.floor((end < 0 ? t : end) - start);
    if (
      !state ||
      state.hp !== hp ||
      state.cue !== cue ||
      state.hearts !== hearts ||
      state.seconds !== seconds ||
      state.returning !== returning ||
      state.energy !== energy ||
      state.heavy !== heavy ||
      state.mode !== automatic ||
      state.ward !== ward ||
      state.casting !== pending ||
      state.cast !== cast
    )
      state = {
        hp,
        cue,
        hearts,
        seconds,
        returning,
        vulnerable: vulnerable(),
        energy,
        heavy,
        mode: automatic,
        ward,
        casting: pending,
        cast,
      };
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
      m.arc.visible =
        m.spear.visible =
        m.bolt.visible =
        m.blast.visible =
        m.thunder.visible =
        flares.visible =
          false;
      return;
    }

    m.special.update(castWeapon, casting, t - castAt, castTime, origin, target);
    m.spear.visible = flying && end < 0;
    m.arc.visible = m.spear.visible;
    if (m.spear.visible) {
      const f = clamp((t - fired) / 0.32, 0, 1);
      const bolt = firedWeapon === "trident";
      m.fork.visible = bolt || mode === "close";
      m.fork.scale.x = mode === "close" ? 1 + 4 * Math.sin(Math.PI * f) : 1;
      m.glow.color.setHex(
        bolt ? 0xffed72 : mode === "air" ? 0xff8534 : 0x81faff,
      );
      m.spear.scale.setScalar(mode === "air" ? 1.45 : 1);
      const lift = mode === "air" ? (bolt ? 26 : 13) : 4;
      point.set(den.x, crownShot ? 6.4 : 3.5, den.z);
      m.spear.position.lerpVectors(muzzle, point, f);
      m.spear.position.y += lift * f * (1 - f);
      segment.subVectors(point, muzzle);
      segment.y += lift * (1 - 2 * f);
      m.spear.quaternion.setFromUnitVectors(axis, segment.normalize());
      if (m.arc.visible) {
        // Reconstruct the same ballistic path for the luminous tail, including airborne shots.
        const begin = bolt ? 0 : Math.max(0, f - 0.38);
        arcStart.lerpVectors(muzzle, point, begin);
        arcStart.y += lift * begin * (1 - begin);
        m.arc.material.color.setHex(bolt ? 0x85eaff : 0xffbc5a);
        m.arc.material.opacity = (bolt ? 0.78 : 0.58) * (1 - 0.65 * f);
        for (let i = 1; i <= 12; i++) {
          const along = begin + ((f - begin) * i) / 12;
          arcEnd.lerpVectors(muzzle, point, along);
          arcEnd.y += lift * along * (1 - along);
          const phase = fired * 19 + i * 17 + Math.floor(f * 5);
          if (bolt && i < 12) {
            arcEnd.x += Math.sin(phase) * 0.18;
            arcEnd.y += Math.cos(phase * 1.9) * 0.28;
            arcEnd.z += Math.sin(phase * 1.4) * 0.21;
          }
          segment.subVectors(arcEnd, arcStart);
          ember.position.lerpVectors(arcStart, arcEnd, 0.5);
          const radius = (bolt ? 0.039 : 0.031) * Math.sqrt(i / 12);
          ember.scale.set(radius, segment.length() + 0.012, radius);
          ember.quaternion.setFromUnitVectors(axis, segment.normalize());
          ember.updateMatrix();
          m.arc.setMatrixAt(i - 1, ember.matrix);
          arcStart.copy(arcEnd);
        }
        m.arc.instanceMatrix.needsUpdate = true;
      }
    }
    const flash = isWeaponHit()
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
      flares.material.opacity = Math.min(1, flash * 1.25);
      for (let i = 0; i < flares.count; i++) {
        const a = i * 2.4,
          d = 2.8 + (1 - flash) * (i % 5) * 1.25;
        ember.position.set(
          den.x + d * Math.sin(a),
          3.2 + Math.sin(i * 6) * (1 - flash) * 4.5,
          den.z + d * Math.cos(a),
        );
        // Taper sparks along their outbound velocity instead of drawing floating chunks.
        segment
          .set(Math.sin(a), 0.95 * Math.sin(i * 6), Math.cos(a))
          .normalize();
        ember.quaternion.setFromUnitVectors(axis, segment);
        const width = flash * (0.55 + 0.16 * (i % 3));
        ember.scale.set(width, width * (2.7 + (i % 4)), width);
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
    special,
    setSpecialMuzzle(point: T.Vector3) {
      if (pending) origin.copy(point);
    },
    setMuzzle(point: T.Vector3) {
      if (flying) muzzle.copy(point);
    },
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
