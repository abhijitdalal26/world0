import * as T from "three";
import { riderScale as unit } from "./mapWater";
import { kickers, type Ramp } from "./polar";
import type { Ride } from "./ride";

export function airCourseName(a: Pick<Ramp, "style" | "id">) {
  if (a.style === "wreck") return;
  return a.style === "stone" || a.id === "palms" || a.id === "blue-ice"
    ? "Precision landing"
    : "Sky rings";
}

const radius = 1.08;
const targetWidth = 1.28,
  targetLength = 2.05;
type Sea = (x: number, z: number) => number;

// Fixed goals, not targets that move to follow the rider. Plot each rail
// from the ramp's nominal impulse under the same gravity as ride.step.
function layout(a: Ramp) {
  const speed = a.style === "neon" ? 14 : 11;
  const lift = a.lift + 0.48;
  const peak = lift / 10;
  const fractions = a.style === "rocket" ? [0.52, 1, 1.48] : [0.58, 1.32];
  const rings =
    airCourseName(a) === "Sky rings"
      ? fractions.map((f) => {
          const t = peak * f;
          return {
            d: t * speed * unit,
            y: a.height + (lift * t - 5 * t * t) * unit + 0.24,
          };
        })
      : [];
  const landing =
    (speed * unit * (lift + Math.sqrt(lift * lift + (20 * a.height) / unit))) /
    10;
  return { a, rings, landing };
}
const courses = kickers.filter((a) => airCourseName(a)).map(layout);
type Course = (typeof courses)[number];

function markers() {
  const group = new T.Group();
  group.name = "Ramp challenges";
  const gold = new T.MeshBasicMaterial({
    color: 0xffb330,
    toneMapped: false,
    side: T.DoubleSide,
  });
  const white = new T.MeshBasicMaterial({
    color: 0xfff8d7,
    toneMapped: false,
    side: T.DoubleSide,
  });
  const passed = new T.MeshBasicMaterial({
    color: 0x42ffd2,
    toneMapped: false,
    side: T.DoubleSide,
  });
  const rim = new T.RingGeometry(radius, radius + 0.075, 64);
  const ticks = new T.RingGeometry(
    radius + 0.1,
    radius + 0.13,
    48,
    1,
    0,
    Math.PI * 0.38,
  );
  const hoops = Array.from({ length: 3 }, () => {
    const hoop = new T.Mesh(rim, gold);
    for (let i = 0; i < 4; i++) {
      const accent = new T.Mesh(ticks, white);
      accent.rotation.z = (i * Math.PI) / 2;
      hoop.add(accent);
    }
    group.add(hoop);
    return hoop;
  });
  // The landing strip follows local chop instead of sinking into a swell.
  const segments = 32;
  const annulus = new T.RingGeometry(0.93, 1, segments);
  annulus.rotateX(-Math.PI / 2);
  annulus.scale(targetWidth, 1, targetLength);
  const positions = annulus.getAttribute("position") as T.BufferAttribute;
  positions.setUsage(T.DynamicDrawUsage);
  const target = new T.Mesh(annulus, gold);
  group.add(target);
  return {
    group,
    place(c: Course) {
      const { a, rings, landing } = c;
      group.position.set(a.x, 0, a.z);
      group.rotation.y = Math.atan2(a.dx, a.dz);
      target.visible = !rings.length;
      target.position.z = landing;
      hoops.forEach((h, i) => {
        const ring = rings[i];
        h.visible = !!ring;
        if (ring) h.position.set(0, ring.y, ring.d);
      });
    },
    paint(
      c: Course,
      time: number,
      cleared: number,
      win: boolean,
      sea: Sea,
      d: number,
    ) {
      if (target.visible) {
        target.material = win ? passed : gold;
        if (Math.abs(d - c.landing) > 15) return;
        const { a } = c;
        for (let i = 0; i <= segments; i++) {
          const u = positions.getX(i),
            v = positions.getZ(i) + c.landing;
          const y =
            sea(a.x + u * a.dz + v * a.dx, a.z - u * a.dx + v * a.dz) + 0.09;
          positions.setY(i, y);
          positions.setY(i + segments + 1, y);
        }
        positions.needsUpdate = true;
      } else {
        for (let i = 0; i < c.rings.length; i++) {
          const hoop = hoops[i];
          hoop.material = i < cleared ? passed : gold;
          hoop.rotation.z = time * (i % 2 ? -0.55 : 0.55);
        }
      }
    },
  };
}

export function airCourses(parent: T.Group) {
  const art = markers();
  parent.add(art.group);
  let current: Course | undefined;
  let attempt: Ramp | undefined;
  let cleared = 0,
    feedbackUntil = -Infinity;
  let lastD = 0,
    lastU = 0,
    lastY = 0;
  let hint: string | undefined,
    feedback = "",
    rewardFlash = false;
  function reset() {
    current = attempt = hint = undefined;
    cleared = 0;
    feedbackUntil = -Infinity;
    art.group.visible = false;
  }
  reset();
  function launch(a: Ramp) {
    if (!airCourseName(a)) return;
    attempt = a;
    feedbackUntil = -Infinity;
    cleared = 0;
  }
  function update(r: Ride, active: boolean, sea: Sea) {
    hint = undefined;
    if (!active || r.recovery) {
      reset();
      return false;
    }
    const x = r.x * unit,
      z = r.z * unit;
    // The run-outs are isolated, so only one set of meshes is needed.
    const course = courses.find(
      ({ a }) => (a.x - x) ** 2 + (a.z - z) ** 2 < 30 ** 2,
    );
    if (!course) {
      reset();
      return false;
    }
    const { a, rings, landing } = course;
    const d = (x - a.x) * a.dx + (z - a.z) * a.dz;
    const u = (x - a.x) * a.dz - (z - a.z) * a.dx;
    const y = r.air * unit + sea(x, z) + 0.24;
    if (current !== course) {
      if (attempt !== a) reset();
      current = course;
      art.place(course);
      lastD = d;
      lastU = u;
      lastY = y;
    }
    art.group.visible = true;
    let reward = false;
    if (attempt === a) {
      while (cleared < rings.length) {
        const ring = rings[cleared];
        if (lastD >= ring.d || d < ring.d) break;
        // Intersect the segment with the hoop plane, including slow frames.
        const f = (ring.d - lastD) / (d - lastD);
        const side = lastU + (u - lastU) * f,
          height = lastY + (y - lastY) * f;
        if (Math.hypot(side, height - ring.y) > radius) {
          attempt = undefined;
          feedback = "Missed ring";
          rewardFlash = false;
          feedbackUntil = r.elapsed + 1.8;
          break;
        }
        cleared++;
      }
      if (!r.air) {
        const success = rings.length
          ? cleared === rings.length
          : (u / targetWidth) ** 2 + ((d - landing) / targetLength) ** 2 <= 1;
        reward = attempt === a && success;
        attempt = undefined;
        feedbackUntil = r.elapsed + 1.8;
        rewardFlash = reward;
        feedback = reward
          ? rings.length
            ? "All rings \u00b7 Boost"
            : "On target \u00b7 Boost"
          : rings.length
            ? "Missed ring"
            : d < landing - targetLength
              ? "Short \u00b7 Try more speed"
              : d > landing + targetLength
                ? "Long \u00b7 Ease off"
                : "Off center";
        if (reward) {
          r.speed = Math.min(17, r.speed + 3.5);
        }
      }
    }
    if (r.elapsed < feedbackUntil) hint = feedback;
    else if (
      d < 0 &&
      d > -a.length - 6 &&
      Math.abs(u) < a.width / 2 &&
      !r.air &&
      Math.sin(r.heading) * a.dx + Math.cos(r.heading) * a.dz > 0.8
    ) {
      cleared = 0;
      hint = rings.length
        ? "Fly through " + rings.length + " rings"
        : "Land in the oval";
    }
    art.paint(
      course,
      r.elapsed,
      cleared,
      r.elapsed < feedbackUntil && rewardFlash,
      sea,
      d,
    );
    lastD = d;
    lastU = u;
    lastY = y;
    return reward;
  }
  return {
    launch,
    update,
    reset,
    get hint() {
      return hint;
    },
  };
}
