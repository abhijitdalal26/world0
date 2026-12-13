import { starbase } from "./starbase";
import { vehicle as buildVehicle } from "./vehicles";
import { isSpace, isPlant, cloudSide } from "./industry";
import * as T from "three";
import { Model } from "./terrain";
import type { Island } from "./layout";

const tube = new T.CylinderGeometry(0.5, 0.5, 1, 14);
const puff = new T.IcosahedronGeometry(0.5, 1);
const cone = new T.ConeGeometry(0.5, 1, 12);
export function launchPhase(elapsed: number) {
  const t = Math.max(0, elapsed - 2);
  return {
    height: t * t * (0.39 + 0.035 * t),
    fire: T.MathUtils.smoothstep(elapsed, 1.1, 2.1),
    reset: T.MathUtils.smoothstep(elapsed, 7.6, 8.3),
  };
}
function pad(parent: T.Object3D, blue: boolean) {
  const m = new Model();
  m.solid(tube, 0, 1.55, 0, 0.39, 2.72, 0.39, blue ? "#eef5ff" : "#c7d5dd");
  m.solid(tube, 0, 2.47, 0, 0.41, 0.98, 0.41, blue ? "#2153a3" : "#46505d");
  m.solid(cone, 0, 3.21, 0, 0.41, 0.53, 0.41, "#edf4fa");
  for (const side of [-1, 1]) {
    m.box(side * 0.22, 0.48, 0, 0.13, 0.42, 0.075, "#404c58");
    m.box(side * 0.21, 2.79, 0, 0.11, 0.32, 0.07, "#dae2e6");
  }
  const craft = m.mesh();
  craft.castShadow = false;
  parent.add(craft);
  const flare = new Model();
  for (const [j, c] of ["#ff8528", "#ffd75d", "#fff9db"].entries())
    flare.solid(
      cone,
      0,
      (1.25 - j * 0.33) * 0.5,
      0,
      0.24 + j * 0.045,
      1.25 - j * 0.33,
      0.24 + j * 0.045,
      c,
    );
  const jet = flare.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  jet.rotation.z = Math.PI;
  jet.castShadow = false;
  craft.add(jet);
  const smoke = new T.InstancedMesh(
    puff.clone(),
    new T.MeshLambertMaterial({ color: 0xf3f5fc }),
    48,
  );
  smoke.frustumCulled = false;
  parent.add(smoke);
  const pose = new T.Object3D();
  return (elapsed: number) => {
    const { height, fire, reset } = launchPhase(elapsed);
    craft.position.set(0.27, reset ? 0 : height, -0.73);
    craft.scale.setScalar(reset || 1);
    craft.visible = height < 16 || reset > 0;
    jet.visible = fire > 0 && !reset;
    const length = fire * (0.86 + 0.14 * Math.sin(elapsed * 32));
    jet.scale.set(1, length, 1);
    jet.position.y = 0.21;
    smoke.visible = elapsed > 1 && elapsed < 7.5;
    if (!smoke.visible) return;
    for (let j = 0; j < 48; j++) {
      const age = elapsed - 1 - j * 0.073,
        angle = j * 2.4;
      const r = Math.min(1.8, age * 0.69);
      pose.position.set(
        0.27 + r * Math.cos(angle),
        0.12 +
          0.18 * age +
          (j > 19 ? 0.4 * launchPhase(elapsed - age).height : 0),
        -0.73 + r * Math.sin(angle),
      );
      pose.scale.setScalar(
        (0.55 + 0.07 * (j % 5)) *
          T.MathUtils.smoothstep(age, 0, 0.8) *
          (1 - T.MathUtils.smoothstep(age, 1.3, 2.9)),
      );
      pose.updateMatrix();
      smoke.setMatrixAt(j, pose.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
  };
}

// Local city coordinates. Moving parts are attached to the existing city transform.
export function activity(parent: T.Mesh, i: Island, hubs: number[][]) {
  const id = i.company.id,
    phase = Math.abs(i.seed % 100) / 10;
  const jobs: ((t: number) => void)[] = [];
  const vehicle = new Model();
  vehicle.box(-0.042, 0.12, 0, 0.224, 0.141, 0.119, "#fff9ed");
  vehicle.box(0.12, 0.104, 0, 0.099, 0.11, 0.115, "#ff8a28");
  vehicle.box(0.131, 0.13, 0, 0.084, 0.045, 0.12, "#204259");
  vehicle.box(-0.045, 0.129, 0, 0.18, 0.039, 0.123, "#10adab");
  for (const x of [-0.114, 0.115])
    vehicle.box(x, 0.061, 0, 0.049, 0.047, 0.129, "#152433");
  const van = vehicle.mesh();
  van.castShadow = false;
  parent.add(van);
  // Rounded rectangular delivery loop in the outside lane.
  const road = new T.CurvePath<T.Vector3>();
  const corners = [
    [-2.34, -2.16],
    [2.34, -2.16],
    [2.34, 2.2],
    [-2.34, 2.2],
  ].map(([x, z]) => new T.Vector3(x, 0, z));
  corners.forEach((p, j) => {
    const q = corners[(j + 1) % 4],
      r = corners[(j + 2) % 4];
    const bend = q.clone().lerp(p, 0.052);
    road.add(new T.LineCurve3(p.clone().lerp(q, 0.052), bend));
    road.add(new T.QuadraticBezierCurve3(bend, q, q.clone().lerp(r, 0.052)));
  });
  jobs.push((t) => {
    const f = (t / 21 + phase) % 1;
    van.position.copy(road.getPoint(f));
    const dir = road.getTangent(f);
    van.rotation.y = -Math.atan2(dir.z, dir.x);
  });
  if (id === "TSLA") {
    const cab = new Model();
    buildVehicle(cab, "TSLA", "Cybercab", "#ccd7e0");
    const taxi = cab.mesh();
    taxi.scale.setScalar(0.19);
    taxi.castShadow = false;
    parent.add(taxi);
    jobs.push((t) => {
      const at = (t / 21 + phase + 0.46) % 1;
      taxi.position.copy(road.getPoint(at));
      taxi.position.y = 0.05;
      const d = road.getTangent(at);
      taxi.rotation.y = -Math.atan2(d.z, d.x);
    });
  }
  for (const [x, z] of hubs) {
    const blades = new Model();
    for (let j = 0; j < 3; j++) {
      const a = (2 * Math.PI * j) / 3,
        c = Math.cos(a),
        s = Math.sin(a);
      blades.triangle(
        [0.06 * c, 0.06 * s, 0],
        [-0.06 * c, -0.06 * s, 0],
        [-0.55 * s, 0.55 * c, 0],
        "#ffffff",
      );
    }
    const rotor = blades.mesh();
    rotor.position.set(x, 1.1, z + 0.066);
    rotor.castShadow = false;
    parent.add(rotor);
    jobs.push((t) => {
      rotor.rotation.z = phase + x + t * 1.2;
    });
  }
  const side = cloudSide(id);
  if (side) {
    const fans = new Model();
    for (let j = 0; j < 3; j++)
      fans.box(0, 0, 0, 0.197, 0.025, 0.028, "#c4edf6", (j * Math.PI) / 3);
    const mesh = fans.mesh();
    const group = new T.InstancedMesh(mesh.geometry, mesh.material, 10);
    group.name = side < 0 ? "cooling3" : "cooling4";
    const pose = new T.Object3D();
    parent.add(group);
    jobs.push((t) => {
      for (let j = 0; j < 10; j++) {
        pose.position.set(
          side * 1.66 + (j % 2 ? 0.21 : -0.21),
          0.99,
          -1.56 + Math.floor(j / 2) * 0.34,
        );
        pose.rotation.y = t * 3 + j;
        pose.updateMatrix();
        group.setMatrixAt(j, pose.matrix);
      }
      group.instanceMatrix.needsUpdate = true;
    });
  }
  if (isPlant(i) && !isSpace(id)) {
    const production = new T.Group();
    production.name = "production";
    parent.add(production);
    const belt = new Model();
    belt.box(0, 0.12, 1.21, 1.38, 0.14, 0.55, "#354c59");
    for (let k = 0; k < 12; k++)
      belt.box(-0.63 + k * 0.114, 0.201, 1.21, 0.065, 0.025, 0.51, "#99b9c8");
    for (const x of [-0.57, 0.57])
      belt.box(x, 0.31, 0.92, 0.11, 0.56, 0.11, "#ffad23");
    belt.box(0, 0.58, 0.92, 1.24, 0.105, 0.13, "#ffaf15");
    production.add(belt.mesh());
    const arm = new Model();
    arm.box(0, 0, 1.07, 0.14, 0.12, 0.44, "#ee7621");
    arm.box(0, -0.09, 1.21, 0.19, 0.14, 0.11, "#213d55");
    const gantry = arm.mesh();
    gantry.castShadow = false;
    production.add(gantry);
    const cargo = new Model();
    if (i.company.sector === "Mobility") {
      cargo.box(
        0,
        0.287,
        1.22,
        0.325,
        0.084,
        0.155,
        id === "BMW.DE" ? "#3385da" : "#eb4335",
      );
      cargo.box(-0.012, 0.347, 1.22, 0.174, 0.063, 0.14, "#183c53");
      cargo.box(-0.012, 0.38, 1.22, 0.15, 0.019, 0.146, "#eff9ff");
      for (const x of [-0.101, 0.101])
        cargo.box(x, 0.252, 1.22, 0.062, 0.066, 0.17, "#203143");
    } else if (["TSM", "INTC", "ASML"].includes(id)) {
      cargo.solid(tube, 0, 0.243, 1.21, 0.29, 0.056, 0.29, "#41609b");
      for (let j = -2; j <= 2; j++)
        cargo.box(j * 0.043, 0.275, 1.21, 0.009, 0.008, 0.206, "#97e8ee");
    } else {
      cargo.box(0, 0.29, 1.22, 0.26, 0.15, 0.25, "#d29655");
      cargo.box(0, 0.29, 1.22, 0.054, 0.157, 0.26, "#ffdf9d");
    }
    const crates = Array.from({ length: 3 }, () => {
      const c = cargo.mesh();
      c.castShadow = false;
      production.add(c);
      return c;
    });
    jobs.push((t) => {
      gantry.position.set(
        0.44 * Math.sin(t * 1.8),
        0.64 - 0.055 * Math.cos(t * 3.6),
        0,
      );
      crates.forEach((c, k) => {
        const f = (t / 4.8 + k / 3) % 1;
        c.position.x = 1.22 * (f - 0.5);
        c.scale.x = Math.min(1, 12 * f, 12 * (1 - f));
      });
    });
  }
  const launch =
    id === "SPCX" ? starbase(parent) : isSpace(id) ? pad(parent, true) : null;
  launch?.(0);
  return (t: number, elapsed: number) => {
    for (const job of jobs) job(t);
    launch?.(elapsed);
  };
}
