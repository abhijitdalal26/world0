import { canopy, foilPoint } from "./kiteWing";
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
  let glide = 0,
    bank = 0,
    extended = false;
  let lastRoll = 0,
    settling = 0,
    side = 0;
  let trick = "",
    turn = 1;
  function reset() {
    releasedAirborne = equipped = blocked = rigged = sent = false;
    extended = false;
    bank = glide = 0;
    mix = duration = lastRoll = settling = side = 0;
    trick = "";
  }
  return {
    reset,
    deploy(r: Ride) {
      equipped = rigged = sent = true;
      since = takeoff = r.elapsed;
      duration = 0;
      trick = "";
      blocked = false;
    },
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
    get landing() {
      return duration && rigged
        ? extended
          ? "One-foot glide"
          : trick
        : undefined;
    },
    get bank() {
      return bank;
    },
    // Only new input after takeoff sheets in. Ease the pressure on and off
    // and keep a minimum descent rate so holding Jump never hovers forever.
    fly(r: Ride, dt: number, steer: number, hold: boolean) {
      if (!rigged || !r.air || !duration) {
        bank = glide = 0;
        return;
      }
      const t = (r.elapsed - takeoff) / duration;
      const catchWind = smooth(t, 0.32, 0.59);
      glide += (Number(hold) * catchWind - glide) * (1 - Math.exp(-6 * dt));
      bank += (steer - bank) * (1 - Math.exp(-4 * dt));
      const loopPull = trick.startsWith("Kite loop")
        ? turn * Math.sin(tau * smooth(t, 0.12, 0.82))
        : 0;
      r.heading += dt * (bank * 0.68 + 0.31 * loopPull);
      if (r.vertical < 0) {
        if (glide > 0.5 && t > 0.68 && r.air > 2.8) extended = true;
        const brake = Math.max(0, -r.vertical - 1.3);
        r.vertical +=
          dt *
          (Math.min(6.6, brake * 6) * glide +
            (1 - glide) * catchWind * Math.min(7.4, brake * 1.26));
      }
    },
    get label() {
      if (rigged && extended && glide > 0.52) return "One-foot glide";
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
        extended = false;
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
      extended = false;
      bank = glide = 0;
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
      r.vertical = 7.45 + Math.min(2, r.speed * 0.15) + charge * 1.25;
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
        kick: glide * smooth(r.air, 1.6, 4) * smooth(p, 0.61, 0.84),
        roll: lastRoll,
        loop,
        wide: trick.startsWith("Kite loop"),
      };
    },
  };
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
    // Sweep a loop in a vertical plane, keeping the lines on a sphere
    // around the bar. The wide loop dives lower before the overhead catch.
    const radius = wide ? 1.46 : 0.94;
    const bank =
      0.16 * Math.sin(0.92 * r.elapsed) + 0.39 * kite.bank + 0.18 * r.lean;
    const side = 2.9 * Math.sin(bank) * (1 - tuck) + radius * Math.sin(loop);
    const height =
      2.79 -
      0.4 * bank * bank -
      radius * (1 - Math.cos(loop)) +
      0.22 * r.charge;
    const reach = Math.sqrt(
      Math.max(0.25, 3.39 ** 2 - height ** 2 - side ** 2),
    );
    kite.side = side;
    sail.position
      .set(side, height, reach)
      .multiplyScalar(m)
      .applyAxisAngle(up, r.heading)
      .add(bar.position);
    sail.scale.set(m * (1 + 0.025 * Math.sin(r.elapsed * 1.86)), m, m);
    sail.rotation.set(
      -0.15 - 0.14 * tuck + 0.06 * Math.sin(r.elapsed * 1.4),
      r.heading - 0.23 * kite.bank,
      -bank * (1 - tuck) - loop,
      "YXZ",
    );
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? -1 : 1;
      foilPoint(side * (i % 2 ? 1 : 2 / 3), i % 2 ? 0.86 : 0, tip)
        .multiply(sail.scale)
        .applyQuaternion(sail.quaternion)
        .add(sail.position);
      const hand = i < 2 ? a : b;
      coords.setXYZ(2 * i, hand.x, hand.y, hand.z);
      coords.setXYZ(2 * i + 1, tip.x, tip.y, tip.z);
    }
    coords.needsUpdate = true;
  };
}
