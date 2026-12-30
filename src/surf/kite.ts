import * as T from "three";
import type { Ride } from "./ride";
import { windBay } from "./oceanRegions";

const smooth = T.MathUtils.smoothstep;
const tau = Math.PI * 2;
export function kiteRide() {
  let releasedAirborne = false,
    equipped = false,
    blocked = false,
    rigged = false,
    mix = 0,
    since = 0,
    sent = false,
    takeoff = 0,
    duration = 0;
  let lastRoll = 0,
    settling = 0,
    side = 0;
  let trick = "",
    turn = 1;
  function reset() {
    releasedAirborne = equipped = blocked = rigged = sent = false;
    mix = duration = lastRoll = settling = side = 0;
    trick = "";
  }
  return {
    reset,
    get side() {
      return side;
    },
    set side(value: number) {
      side = value;
    },
    get equipped() {
      return equipped;
    },
    get releasedAirborne() {
      return releasedAirborne;
    },
    release() {
      if (!equipped) return;
      releasedAirborne = duration > 0;
      // If the player lets go upside down, finish righting the board
      // independently of the retracting canopy.
      settling = lastRoll - tau * Math.round(lastRoll / tau);
      equipped = rigged = false;
      blocked = true;
      duration = 0;
      trick = "";
    },
    get active() {
      return rigged;
    },
    get mix() {
      return mix;
    },
    get label() {
      return rigged
        ? trick || (sent ? undefined : "Kitesurf \u00b7 Hold & release Jump")
        : undefined;
    },
    tick(r: Ride, x: number, z: number, allowed: boolean, dt: number) {
      if (!r.air) {
        settling = 0;
        releasedAirborne = false;
      } else settling *= Math.exp(-dt * 10);
      const along = z - windBay.z,
        cross = Math.abs(x - windBay.x);
      const inside = cross < 2.3 && Math.abs(along) < 2.4;
      if (!inside) blocked = false;
      if (allowed && !equipped && !blocked && !r.air && inside) {
        equipped = true;
        sent = false;
        since = r.elapsed;
      }
      // Stow for walking, diving and combat. Only release removes the kite.
      rigged = equipped && allowed;
      if (!rigged || !r.air) {
        duration = 0;
        trick = "";
      }
      mix = T.MathUtils.clamp(mix + dt * (rigged ? 1.25 : -1.75), 0, 1);
    },
    launch(r: Ride, auto: boolean, steer: number, charge: number) {
      if (!rigged || mix < 1 || r.recovery) return false;
      if (!r.air && !(auto && !sent && r.elapsed - since > 2.25 && r.speed > 6))
        return false;
      sent = true;
      takeoff = r.elapsed;
      turn = steer < 0 ? -1 : 1;
      // Positive steering is left in the chase camera.
      trick =
        steer > 0
          ? charge > 0.76
            ? "Double back roll"
            : "Back roll"
          : steer < 0
            ? charge > 0.76
              ? "Kite loop back roll"
              : "Kite loop"
            : charge > 0.76
              ? "Late back roll"
              : "Heli loop";
      r.air = 0.01;
      r.spin = r.charge = 0;
      r.vertical = 6.6 + Math.min(2, r.speed * 0.15) + charge * 1.25;
      duration = (2 * r.vertical) / 6;
      return true;
    },
    motion(r: Ride) {
      const p =
        duration && r.air
          ? T.MathUtils.clamp((r.elapsed - takeoff) / duration, 0, 1)
          : 0;
      const tuck = Math.sin(Math.PI * p) ** 2;
      const roll = trick.includes("roll")
        ? (trick === "Double back roll" ? -2 : -1) *
          tau *
          smooth(p, trick === "Late back roll" ? 0.32 : 0.08, 0.82)
        : 0;
      const loop =
        trick.startsWith("Kite loop") || trick === "Heli loop"
          ? turn * tau * smooth(p, 0.12, 0.82)
          : 0;
      lastRoll = roll + settling;
      return {
        tuck,
        roll: lastRoll,
        loop,
        wide: trick.startsWith("Kite loop"),
      };
    },
  };
}

// Curved, ram-air panels with a dark leading edge and reinforced tips.
export function canopy() {
  const group = new T.Group();
  const pos: number[] = [],
    colors: number[] = [];
  function point(i: number, j: number) {
    const u = i / 12 - 1,
      v = j / 5;
    return new T.Vector3(
      0.98 * Math.sin(1.36 * u),
      -0.76 * (1 - Math.cos(1.36 * u)) -
        0.32 * v +
        0.06 * Math.sin(Math.PI * v),
      0.32 * v + 0.16 * u * u - 0.11 * Math.sin(Math.PI * v),
    );
  }
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 5; j++) {
      const k = Math.min(i, 23 - i);
      const color = new T.Color(
        j === 0 || k === 0 || k === 4
          ? 0x09243e
          : k === 2 || k === 5
            ? 0xfff5cf
            : k < 4
              ? 0x02ddcf
              : k < 8
                ? 0xffb126
                : 0xff4a27,
      );
      color.multiplyScalar(i % 2 ? 0.89 : 1);
      for (const [a, b] of [
        [0, 0],
        [0, 1],
        [1, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ]) {
        pos.push(...point(i + a, j + b).toArray());
        colors.push(...color.toArray());
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const sail = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  group.add(sail);
  return group;
}

export function kiteRig(parent: T.Group, hands: T.Object3D[]) {
  const rig = new T.Group(),
    sail = canopy();
  const bar = new T.Mesh(
    new T.CylinderGeometry(0.009, 0.009, 1, 8),
    new T.MeshBasicMaterial({ color: 0x10203e }),
  );
  const lines = new T.BufferGeometry();
  const coords = new T.BufferAttribute(new Float32Array(24), 3);
  lines.setAttribute("position", coords);
  const ropes = new T.LineSegments(
    lines,
    new T.LineBasicMaterial({
      color: 0x243748,
      transparent: true,
      opacity: 0.7,
    }),
  );
  ropes.frustumCulled = false;
  rig.add(sail, bar, ropes);
  parent.add(rig);
  const a = new T.Vector3(),
    b = a.clone(),
    axis = a.clone(),
    tip = a.clone(),
    up = new T.Vector3(0, 1, 0);
  return (r: Ride, kite: ReturnType<typeof kiteRide>) => {
    const m = smooth(kite.mix, 0, 1);
    rig.visible = m > 0;
    if (!rig.visible) return;
    hands[0].getWorldPosition(a);
    hands[1].getWorldPosition(b);
    parent.worldToLocal(a);
    parent.worldToLocal(b);
    bar.position.lerpVectors(a, b, 0.5);
    bar.scale.y = a.distanceTo(b) + 0.07;
    bar.quaternion.setFromUnitVectors(up, axis.subVectors(b, a).normalize());
    const { loop, wide, tuck } = kite.motion(r);
    const sweep = 0.24 * Math.sin(0.92 * r.elapsed) + 0.3 * r.lean;
    const angle = sweep * (1 - tuck) + (wide ? 0.97 : 0.68) * Math.sin(loop);
    kite.side = 2.7 * Math.sin(angle);
    const reach = 1.6 + (wide ? 1.6 : 0.92) * (1 - Math.cos(loop));
    sail.position
      .set(kite.side, 2.95 * Math.cos(angle) - 0.23 * reach, reach)
      .multiplyScalar(m)
      .applyAxisAngle(up, r.heading)
      .add(bar.position);
    sail.scale.setScalar(m);
    sail.rotation.set(
      -0.15 - 0.17 * tuck,
      r.heading,
      -angle - 0.34 * Math.sin(loop),
      "YXZ",
    );
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      tip
        .set(
          side * (i % 2 ? 0.92 : 0.66),
          i % 2 ? -0.81 : -0.27,
          i % 2 ? 0.39 : 0.08,
        )
        .multiplyScalar(m)
        .applyQuaternion(sail.quaternion)
        .add(sail.position);
      const hand = i < 2 ? a : b;
      coords.setXYZ(2 * i, hand.x, hand.y, hand.z);
      coords.setXYZ(2 * i + 1, tip.x, tip.y, tip.z);
    }
    coords.needsUpdate = true;
  };
}
