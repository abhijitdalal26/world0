import * as T from "three";
import { siteUnit, type Island } from "../layout";
import { mapBounds } from "../navigation";
import { boardYaw, newRide, step, surface } from "./ride";
import { surfer } from "./surfer";

// Intersect the radial shoreline used by terrain(). Its sand and grass
// bands are scaled copies of the same polygon, including concave bays.
export function shoreFraction(i: Island, x: number, z: number) {
  const dx = x - i.x,
    dz = z - i.z;
  if (dx === 0 && dz === 0) return 0;
  let fraction = Infinity;
  for (let k = 0; k < i.points.length; k++) {
    const [ax, az] = i.points[k],
      [bx, bz] = i.points[(k + 1) % i.points.length];
    const ex = bx - ax,
      ez = bz - az,
      den = dx * ez - dz * ex;
    if (Math.abs(den) < 1e-10) continue;
    const u = (ax * dz - az * dx) / den,
      t = (ax * ez - az * ex) / den;
    if (u >= 0 && u <= 1 && t > 0) fraction = Math.min(fraction, 1 / t);
  }
  return fraction;
}
export function shoreHeight(f: number) {
  const bands = [
    [0.88, 0.38],
    [0.902, 0.315],
    [0.933, 0.135],
    [0.989, 0.09],
    [1, 0.01],
  ];
  if (f <= bands[0][0]) return 0.38;
  for (let k = 1; k < bands.length; k++) {
    const [a, h] = bands[k - 1],
      [b, j] = bands[k];
    if (f <= b) return h + ((j - h) * (f - a)) / (b - a);
  }
  return 0;
}
import { ridingWater, riderScale as unit } from "./mapWater";
export function mapRider(islands: Island[], status: (name: string) => void) {
  const water = ridingWater(islands);
  const model = surfer();
  model.mapOutfit();
  model.root.scale.setScalar(unit);
  const limits = mapBounds(islands);
  let ride = newRide(0, 0, 0),
    land: Island | undefined,
    phase = 0,
    carry = 0,
    pressure = 0,
    previousRise = 0,
    pop = false;
  const keys = new Set<string>();
  function locate(x: number, z: number) {
    return islands.find(
      (i) =>
        Math.abs(x - i.x) <= i.outer &&
        Math.abs(z - i.z) <= i.outer &&
        shoreFraction(i, x, z) <= 1,
    );
  }
  function locateStart(id: string, x: number, z: number) {
    const island =
      islands.find((i) => i.company.id === id) ??
      islands.reduce((a, b) =>
        Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b,
      );
    for (let k = 0; k < island.points.length; k++) {
      const [px, pz] =
        island.points[
          (k + Math.floor(island.points.length / 4)) % island.points.length
        ];
      const d = Math.hypot(px, pz),
        sx = island.x + px * (1 + 0.95 / d),
        sz = island.z + pz * (1 + 0.95 / d);
      if (!locate(sx, sz)) {
        ride = newRide(sx / unit, sz / unit, Math.atan2(px, pz) + Math.PI / 2);
        break;
      }
    }
    land = undefined;
    phase = 0;
    pressure = previousRise = 0;
    carry = 0;
    keys.clear();
    pop = false;
    model.root.visible = true;
    status("Surfing");
    model.root.position.set(ride.x * unit, 0, ride.z * unit);
  }
  function input(code: string, down: boolean) {
    if (down) keys.add(code);
    else {
      if (code === "Space" && keys.has(code)) pop = true;
      keys.delete(code);
    }
  }
  function update(
    dt: number,
    blocked: (
      island: Island,
      x: number,
      y: number,
      z: number,
      dx: number,
      dz: number,
    ) => boolean,
  ) {
    carry += Math.min(0.09, dt);
    const drive = keys.has("KeyW") || keys.has("ArrowUp"),
      reverse = keys.has("KeyS") || keys.has("ArrowDown");
    const steer =
      Number(keys.has("KeyA") || keys.has("ArrowLeft")) -
      Number(keys.has("KeyD") || keys.has("ArrowRight"));
    const tick = 1 / 60;
    while (carry >= tick) {
      carry -= tick;
      const x = ride.x * unit,
        z = ride.z * unit;
      if (land) {
        ride.elapsed += tick;
        ride.heading += steer * tick * 2.65;
        const stride = Number(drive) - Number(reverse);
        const dx = Math.sin(ride.heading) * stride * tick * 1.55,
          dz = Math.cos(ride.heading) * stride * tick * 1.55;
        if (
          stride &&
          !blocked(
            land,
            x,
            siteUnit(land) * shoreHeight(shoreFraction(land, x, z)) + 0.14,
            z,
            dx,
            dz,
          )
        ) {
          ride.x += dx / unit;
          ride.z += dz / unit;
          phase += tick * 8 * stride;
        }
      } else step(ride, tick, drive, steer, keys.has("Space"), pop);
      pop = false;
      ride.x = T.MathUtils.clamp(
        ride.x,
        (limits.minX - 5) / unit,
        (limits.maxX + 5) / unit,
      );
      ride.z = T.MathUtils.clamp(
        ride.z,
        (limits.minZ - 5) / unit,
        (limits.maxZ + 5) / unit,
      );
      const next = locate(ride.x * unit, ride.z * unit);
      if (next !== land && (!next || ride.air < 0.08)) {
        land = next;
        ride.air = ride.spin = ride.charge = ride.compression = 0;
        ride.switchStance = false;
        ride.speed = 3.4;
        status(land ? "Walking · " + land.company.name : "Surfing");
      }
    }
    const x = ride.x * unit,
      z = ride.z * unit,
      w = surface(ride.x, ride.z, ride.elapsed);
    const depth = water.update(
      x,
      z,
      ride.elapsed,
      ride.heading,
      land ? 0 : 1 / (1 + ride.air * 3),
    );
    const height = land
      ? siteUnit(land) * shoreHeight(shoreFraction(land, x, z))
      : -0.018 + 0.145 * depth * w.height + ride.air * unit;
    model.root.position.set(x, height, z);
    model.root.rotation.order = "YXZ";
    model.root.rotation.set(
      land
        ? 0
        : -0.453 *
            depth *
            (w.dx * Math.sin(ride.heading) + w.dz * Math.cos(ride.heading)),
      land ? ride.heading : boardYaw(ride),
      land
        ? 0
        : -ride.lean * 0.34 +
            depth *
              0.453 *
              (w.dx * Math.cos(ride.heading) - w.dz * Math.sin(ride.heading)),
    );
    if (land) model.walk(phase, drive || reverse);
    else {
      // The feet follow the deck. Flex the legs as the rising water loads
      // it, then straighten progressively when the board clears the crest.
      const rise =
        depth *
        0.145 *
        (w.heightRate +
          ride.speed *
            (w.dx * Math.sin(ride.heading) + w.dz * Math.cos(ride.heading)));
      const acceleration = (rise - previousRise) / Math.max(1 / 120, dt);
      previousRise = rise;
      const target = ride.air
        ? 0
        : T.MathUtils.clamp(acceleration * 0.25, -0.1, 0.27);
      pressure = T.MathUtils.lerp(pressure, target, 1 - Math.exp(-dt * 7));
      model.pose(ride, keys.has("Space"), dt, 0, 0, pressure);
    }
    return { x, z, time: ride.elapsed, heading: ride.heading, wet: !land };
  }
  return {
    root: model.root,
    water,
    start: locateStart,
    input,
    update,
    release() {
      keys.clear();
      pop = false;
      ride.charge = 0;
    },
  };
}
