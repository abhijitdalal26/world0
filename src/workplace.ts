import { siteUnit } from "./layout";
import * as T from "three";
import { Model, ground } from "./terrain";
import { type Island, random } from "./layout";

// A cutaway workplace, anchored to its company. The activity is symbolic.
export function workplace(i: Island, part: number) {
  const g = new T.Group(),
    m = new Model();
  const b = m.box.bind(m),
    rand = random(i.seed + part * 316);
  const industrial =
    (i.company.id === "AAPL" && part !== 2) ||
    ["SPCX", "BLUEORIGIN"].includes(i.company.id) ||
    ["TSM", "ASML", "INTC", "005930.KS"].includes(i.company.id) ||
    ["Industry", "Energy", "Mobility", "Electronics", "Materials"].includes(
      i.company.sector,
    );
  const lab = i.company.sector === "Health";
  const server =
    (["MSFT", "GOOG", "CRWV", "ORCL"].includes(i.company.id) && part === 0) ||
    (["AMZN", "BABA"].includes(i.company.id) && part === 1);
  const accent = ["#008d8c", "#2a7aba", "#885bbc"][part];
  const white = "#f5faf8",
    navy = "#24415a";
  const d = 0.1;
  // Floor, inset tiles, outer walls and picture windows.
  b(0, -0.13, 0, 6.4, 0.23, 4.56, navy);
  for (let x = 0; x < 12; x++)
    for (let z = 0; z < 9; z++)
      b(
        (x - 5.5) * 0.53,
        -0.014,
        (z - 4) * 0.5,
        0.522,
        0.033,
        0.492,
        (x + z) % 2 ? "#cedbd9" : "#dbe5dd",
      );
  b(0, 0.68, -2.18, 6.36, 1.42, 0.13, white);
  b(-3.11, 0.68, 0, 0.13, 1.42, 4.5, white);
  b(0, 1.44, -2.18, 6.4, 0.11, 0.18, accent);
  b(-3.11, 1.44, 0, 0.18, 0.11, 4.5, accent);
  for (let k = -3; k <= 3; k++) {
    const x = k * 0.83;
    b(x, 0.86, -2.095, 0.75, 0.87, 0.049, "#62b7d2");
    b(x, 0.89, -2.056, 0.024, 0.9, 0.022, white);
    b(x, 0.38, -2.07, 0.82, 0.07, 0.125, white);
  }
  for (let k = -2; k <= 2; k++)
    b(-3.025, 0.84, k * 0.79, 0.05, 0.83, 0.71, "#80bfd2");
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    leaves = new T.DodecahedronGeometry(0.5);
  function plant(x: number, z: number) {
    m.solid(cylinder, x, 0.15, z, 0.32, 0.31, 0.32, white);
    for (let j = 0; j < 6; j++)
      m.solid(
        leaves,
        x + 0.12 * Math.sin(j),
        0.39 + rand() * 0.21,
        z + 0.12 * Math.cos(j),
        0.2,
        0.51,
        0.18,
        j % 2 ? "#26986e" : "#60b557",
        j,
      );
  }
  plant(2.76, 1.83);
  plant(-2.71, -1.7);
  plant(-2.68, 1.88);
  if (industrial || server) {
    for (let k = 0; k < 6; k++) {
      const x = -1.98 + 0.78 * k;
      b(x, 0.594, -1.72, 0.691, 1.19, 0.57, server ? navy : accent);
      for (let j = 0; j < 7; j++) {
        b(x, 0.12 + j * 0.15, -1.416, 0.583, 0.114, 0.055, "#182c44");
        b(
          x - 0.2,
          0.125 + j * 0.15,
          -1.38,
          0.055,
          0.027,
          0.035,
          j % 2 ? "#63ffb4" : "#ffcf45",
        );
        b(x + 0.05, 0.125 + j * 0.15, -1.38, 0.29, 0.027, 0.035, "#76979e");
      }
    }
  }
  const people: T.Group[] = [];
  const hands: T.Mesh[] = [];
  const skin = ["#f5b77c", "#a75b37", "#e49365", "#74452e", "#f9c499"];
  const hair = ["#422521", "#201e27", "#8e4a32", "#3f3029", "#e9b444"];
  function person(x: number, z: number, index: number) {
    const a = new Model(),
      box = a.box.bind(a);
    const top = lab
      ? white
      : industrial
        ? "#fa9a2c"
        : [accent, "#fea336", "#e46f51", "#3665a0", "#eeeefc", "#8d64b5"][
            index % 6
          ];
    const face = skin[Math.floor(rand() * 5)],
      cap = hair[Math.floor(rand() * 5)];
    for (const side of [-1, 1]) {
      box(side * 0.055, 0.151, 0, 0.081, 0.291, 0.102, navy);
      box(side * 0.055, 0.032, -0.029, 0.093, 0.065, 0.16, "#162a3a");
    }
    box(0, 0.402, 0, 0.228, 0.266, 0.151, top);
    box(0, 0.558, 0, 0.096, 0.056, 0.09, face);
    box(0, 0.667, 0, 0.193, 0.198, 0.182, face);
    box(0, 0.763, 0.008, 0.21, 0.072, 0.201, cap);
    box(0, 0.686, 0.063, 0.21, 0.128, 0.097, cap);
    box(-0.087, 0.713, -0.036, 0.042, 0.054, 0.106, cap);
    if (index % 3 === 0) box(0, 0.596, 0.112, 0.19, 0.253, 0.066, cap);
    if (industrial || lab) {
      a.solid(
        cylinder,
        0,
        0.812,
        0,
        0.282,
        0.1,
        0.282,
        lab ? white : "#ffcf4a",
      );
      box(0, 0.77, -0.044, 0.241, 0.028, 0.243, lab ? white : "#ffc133");
    }
    const employee = new T.Group();
    employee.add(a.mesh());
    for (const side of [-1, 1]) {
      const arm = new Model();
      arm.box(0, -0.05, -0.024, 0.074, 0.185, 0.086, top);
      arm.box(0, -0.127, -0.125, 0.069, 0.079, 0.214, face);
      const joint = arm.mesh();
      joint.position.set(side * 0.139, 0.49, 0);
      employee.add(joint);
      hands.push(joint);
    }
    employee.position.set(x, 0, z);
    g.add(employee);
    people.push(employee);
  }
  const parcels: T.Mesh[] = [];
  for (const z of [-0.76, 0.87]) {
    if (industrial) {
      b(0, 0.28, z, 5.42, 0.21, 0.57, navy);
      for (let k = -17; k <= 17; k++)
        b(k * 0.155, 0.399, z, 0.129, 0.048, 0.55, "#7995a8");
      for (let k = 0; k < 6; k++) {
        const pkg = new Model();
        pkg.box(0, 0, 0, 0.353, 0.29, 0.32, "#d09a52");
        pkg.box(0, 0.003, 0, 0.07, 0.297, 0.33, "#ffdf9b");
        pkg.box(0.09, 0.06, 0.162, 0.099, 0.09, 0.012, white);
        const mesh = pkg.mesh();
        mesh.position.set(k * 0.82, 0.583, z);
        parcels.push(mesh);
        g.add(mesh);
      }
    }
    for (let j = 0; j < 4; j++) {
      const x = (j - 1.5) * 1.32;
      if (!industrial) {
        b(x, 0.373, z, 1.24, 0.075, 0.548, lab ? white : "#dab587");
        for (const s of [-1, 1])
          b(x + s * 0.516, 0.194, z, 0.058, 0.383, 0.451, white);
        b(x, 0.576, z - 0.104, 0.056, 0.3, 0.052, navy);
        b(x, 0.738, z - 0.104, 0.58, 0.357, 0.058, navy);
        b(x, 0.738, z - 0.068, 0.53, 0.306, 0.022, "#164166");
        for (let line = 0; line < 5; line++)
          b(
            x - 0.09,
            0.644 + line * 0.043,
            z - 0.053,
            0.09 + rand() * 0.2,
            0.014,
            0.018,
            line % 3 ? "#78e3d2" : "#f9b564",
          );
        b(x, 0.426, z + 0.141, 0.36, 0.035, 0.149, navy);
        m.solid(cylinder, x + 0.44, 0.478, z + 0.109, d, 0.143, d, accent);
      }
      person(x, z + 0.411, j + (z < 0 ? 0 : 4));
    }
  }
  const indicators = server
    ? new T.InstancedMesh(
        new T.BoxGeometry(0.09, 0.033, 0.019),
        new T.MeshBasicMaterial({ color: 0x61ffda }),
        42,
      )
    : null;
  const pose = new T.Object3D();
  if (indicators) {
    indicators.frustumCulled = false;
    g.add(indicators);
  }
  const floor = m.mesh();
  g.add(floor);
  g.position.set(i.x, ground * siteUnit(i), i.z);
  g.scale.setScalar(siteUnit(i));
  g.rotation.y = [-0.47, 0.38, -0.23][part];
  return {
    g,
    update(t: number) {
      if (indicators) {
        for (let k = 0; k < 42; k++) {
          pose.position.set(
            -2.09 + Math.floor(k / 7) * 0.78,
            0.125 + (k % 7) * 0.15,
            -1.37,
          );
          pose.scale.x = Math.sin(k * 13 + t * (3 + (k % 7))) > 0.2 ? 1 : 0.08;
          pose.updateMatrix();
          indicators.setMatrixAt(k, pose.matrix);
        }
        indicators.instanceMatrix.needsUpdate = true;
      }
      hands.forEach(
        (arm, k) =>
          (arm.rotation.x = Math.sin(t * (4 + (k % 3)) + k) * 0.14 + 0.07),
      );
      people.forEach((a, k) => {
        a.rotation.y = 0.125 * Math.sin(t * 1.66 + k);
        a.position.y = 0.009 * Math.sin(t * 2 + k);
      });
      parcels.forEach(
        (a, k) =>
          (a.position.x =
            (((t * 0.33 + (k % 6) * 0.9) % 5.4) - 2.7) * (k < 6 ? -1 : 1)),
      );
    },
  };
}
