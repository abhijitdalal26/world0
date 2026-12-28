import { krakenAttacks } from "./krakenAttacks";
import { krakenFate } from "./krakenFate";
import * as T from "three";
import { krakenHead } from "./krakenHead";
import { krakenArms } from "./krakenArms";
import { armSample, den, krakenPath, worldPoint } from "./krakenPath";
import { riderScale as unit } from "./mapWater";
import type { Ride } from "./ride";
import type { powerRun } from "./powers";

export type BossState = {
  hp: number;
  cue: string;
  hearts: number;
  seconds: number;
  returning: boolean;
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
  const wave = new T.Mesh(
    new T.TorusGeometry(1, 0.014, compact ? 5 : 8, compact ? 80 : 128),
    new T.MeshBasicMaterial({
      color: 0xff953d,
      transparent: true,
      depthWrite: false,
    }),
  );
  wave.rotation.x = Math.PI / 2;
  const bolt = new T.Mesh(
    new T.OctahedronGeometry(0.25),
    new T.MeshBasicMaterial({ color: 0xfffaac }),
  );
  parent.add(wave, bolt);
  wave.visible = bolt.visible = false;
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
    wave,
    bolt,
    flares,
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
  const attacks = krakenAttacks();
  let lastCue = "",
    state: BossState | undefined;
  const path = krakenPath();
  const launch = new T.Vector3(),
    point = new T.Vector3(),
    ember = new T.Object3D();
  const entrance = worldPoint(0, 19);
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
    hp = 100;
    hearts = 3;
    start = end = -1;
    hit = hurt = bolt = -100;
    near = false;
    feedbackAt = -100;
    attacks.reset();
    state = undefined;
    returning = launched = false;
    path.reset();
    if (model)
      model.root.visible =
        model.wave.visible =
        model.bolt.visible =
        model.flares.visible =
          false;
  }
  function enter(r: Ride) {
    reset();
    r.x = entrance.x / unit;
    r.z = entrance.z / unit;
    r.heading = den.yaw + Math.PI;
    r.speed = 5;
  }
  function strike(time: number, damage: number, cue: string) {
    if (!hp || !hearts) return;
    hp = Math.max(0, hp - damage);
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
        returning: false,
      };
    }
  }
  function shoot(r: Ride) {
    if (start < 0 || end >= 0 || r.elapsed - bolt < 2 || r.elapsed - hit < 0.55)
      return;
    const dx = den.x - r.x * unit,
      dz = den.z - r.z * unit;
    if (
      dx * Math.sin(r.heading) + dz * Math.cos(r.heading) <
      0.42 * Math.hypot(dx, dz)
    )
      return;
    bolt = r.elapsed;
    launch.set(r.x * unit, 0.52 + r.air * unit, r.z * unit);
  }
  function update(
    r: Ride,
    powers: ReturnType<typeof powerRun>,
    drive: boolean,
  ) {
    const x = r.x * unit - den.x,
      z = r.z * unit - den.z;
    const dist = Math.hypot(x, z);
    const t = r.elapsed;
    if (dist > 26 && (hp || t - end > 7)) {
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
      if (!hp && t - end > 7) state = undefined;
      else if (!hp && state && t - end > 3.6 && state.cue === "Kraken defeated")
        state = { ...state, cue: "Keeper \u00b7 Channel clear" };
      return;
    }
    if (t - bolt >= 0.38 && t - bolt < 0.45 && hit < bolt) {
      strike(t, 14, "Power hit");
      if (!hp) return;
    }
    if (!returning && !path.mounted && drive && hp > 0 && dist > 9)
      path.catchTip(r);
    if (!path.mounted && dist < 3.18) {
      const angle = Math.atan2(x, z);
      r.x = (den.x + 3.22 * Math.sin(angle)) / unit;
      r.z = (den.z + 3.22 * Math.cos(angle)) / unit;
      r.heading += Math.atan2(
        Math.sin(angle - r.heading),
        Math.cos(angle - r.heading),
      );
      r.speed = 6;
    }
    const result = attacks.update(
      r,
      hp,
      x,
      z,
      path.mounted,
      powers.skillId === "compass",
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
    let cue = "Follow a gold tip or aim a power";
    if (!hearts) cue = compact ? "Washed out" : "Washed out · K to retry";
    else if (t - feedbackAt < 1) cue = feedback;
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
      state = { hp, cue, hearts, seconds, returning };
  }
  function render(r: Ride) {
    if (start < 0) return;
    const t = r.elapsed;
    const m = (model ??= sculpture(parent, compact));
    const { root, head, arms, wave, flares } = m;
    const death = !hp ? t - end : -1;
    const warning = attacks.warning,
      shock = attacks.radius;
    m.fate.update(t - start, death, !hp);
    if (!root.visible) {
      wave.visible = m.bolt.visible = flares.visible = false;
      return;
    }

    const flash = 1 - smooth(t - hit, 0, 0.55);
    if (head.group.visible) head.update(t, hp / 100, flash, warning, death);
    if (arms.group.visible)
      arms.update(t, warning, flash, death, attacks.at - t, attacks.kind);
    wave.visible = end < 0 && attacks.kind !== "ink" && (warning || shock > 0);
    if (wave.visible) {
      wave.position.set(den.x, 0.26, den.z);
      const radius = warning ? 3.6 + 0.16 * Math.sin(t * 16) : shock;
      wave.scale.set(radius, radius, 8);
      wave.material.opacity = warning
        ? 0.55 + 0.4 * Math.sin(t * 15)
        : clamp((25 - radius) * 0.33, 0, 1);
    }
    const u = clamp((t - bolt) / 0.38, 0, 1);
    m.bolt.visible = u < 1;
    if (u < 1) {
      m.bolt.position.lerpVectors(launch, point.set(den.x, 3, den.z), u);
      m.bolt.position.y += 1.7 * Math.sin(u * Math.PI);
    }
    flares.visible = flash > 0;
    if (flash) {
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
    reset,
    update,
    render,
    shoot,
    path,
    follow,
    rideRail(
      r: Ride,
      dt: number,
      steer: number,
      drive: boolean,
      drop: boolean,
    ) {
      const was = path.crown;
      path.rideRail(r, dt, steer, drive, drop);
      if (was && !path.mounted && end < 0) launched = true;
      if (!was && path.crown) strike(r.elapsed, 28, "Crown strike");
    },
    get warning() {
      return attacks.warning && end < 0;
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
