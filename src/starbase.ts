import * as T from "three";
import { Model } from "./terrain";
import { mission } from "./mission";

const steel = "#c2d2dc",
  light = "#f0f6fa",
  black = "#192534",
  charcoal = "#394a55",
  amber = "#ff9626";
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 24);
const nose = new T.LatheGeometry(
  [
    [0.19, 0],
    [0.186, 0.115],
    [0.17, 0.18],
    [0.135, 0.25],
    [0.08, 0.33],
    [0.035, 0.375],
    [0, 0.395],
  ].map(([r, y]) => new T.Vector2(r, y)),
  24,
);
const plume = new T.ConeGeometry(0.5, 1, 16).rotateZ(Math.PI);
const tile = new T.CylinderGeometry(0.5, 0.5, 1, 16, 1, true, -1.1, 1.46);
const orb = new T.IcosahedronGeometry(0.5, 1);
const beam = new T.BoxGeometry(1, 1, 1);
function strut(m: Model, a: number[], b: number[], r: number, c: string) {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b),
    dir = end.clone().sub(start),
    mid = end.lerp(start, 0.5);

  const bar = beam
    .clone()
    .scale(r, dir.length(), r)
    .applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        dir.normalize(),
      ),
    );
  m.solid(bar, mid.x, mid.y, mid.z, 1, 1, 1, c);
  bar.dispose();
}
function stage(ship: boolean) {
  const m = new Model(),
    h = ship ? 1.13 : 1.92;
  m.solid(tube, 0, h / 2, 0, 0.38, h, 0.38, steel);
  for (let j = 0; j < h * 12; j++)
    m.solid(
      tube,
      0,
      j / 12 + 0.022,
      0,
      0.383,
      0.009,
      0.383,
      j % 4 ? "#8598a4" : light,
    );
  if (ship) {
    m.solid(nose, 0, h, 0, 1, 1, 1, steel);
    m.solid(tile, 0, 0.566, 0, 0.389, 1.13, 0.389, black);
    for (const sign of [-1, 1]) {
      for (const [base, size] of [
        [0.03, 0.45],
        [0.97, 0.26],
      ]) {
        const x = sign * 0.183;
        const outer = x + sign * size * 0.317;
        for (const z of [-0.024, 0.024]) {
          const a = [x, base, z],
            b = [outer, base - 0.022, z],
            c = [outer, base + size * 0.38, z],
            d = [x, base + size, z];
          m.triangle(a, b, c, black);
          m.triangle(a, c, d, charcoal);
        }
        strut(
          m,
          [x, base + size, 0],
          [outer, base + size * 0.38, 0],
          0.035,
          light,
        );
      }
    }
    for (let j = 0; j < 3; j++)
      m.box(0.103, 0.91 + j * 0.058, 0.16, 0.085, 0.028, 0.013, black, 0.55);
  } else {
    m.solid(tube, 0, 1.861, 0, 0.392, 0.104, 0.392, black);
    for (let j = 0; j < 16; j++) {
      const a = (j * Math.PI) / 8;
      m.box(
        0.193 * Math.sin(a),
        1.865,
        0.193 * Math.cos(a),
        0.018,
        0.099,
        0.012,
        light,
        a,
      );
    }
    for (const k of [-1, 1]) {
      m.box(k * 0.195, 0.88, 0, 0.024, 1.49, 0.038, light);
      for (let j = 0; j < 6; j++)
        m.box(k * (0.205 + j * 0.028), 1.724, 0, 0.014, 0.061, 0.154, black);
      m.box(k * 0.28, 1.72, 0, 0.19, 0.024, 0.17, charcoal);
    }
    m.solid(tube, 0, 0.088, 0, 0.395, 0.14, 0.395, charcoal);
  }
  const object = m.mesh();
  object.name = ship ? "Starship" : "Super Heavy";
  const f = new Model();
  for (const [length, w, color] of [
    [1, 0.25, "#fa7227"],
    [0.72, 0.27, "#ffbf43"],
    [0.47, 0.28, "#fffbdc"],
  ] as const)
    f.solid(plume, 0, -length * 0.5, 0, w, length, w, color);
  const fire = f.mesh(new T.MeshBasicMaterial({ vertexColors: true }));
  fire.castShadow = false;
  object.add(fire);
  return { object, fire };
}
export function starbase(parent: T.Object3D) {
  const tower = new Model();
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      const y = 0.2 + j * 0.277,
        x = -0.4 + sign * 0.18;
      strut(
        tower,
        [x, y, -0.52],
        [-0.4 - sign * 0.18, y + 0.277, -0.52],
        0.026,
        steel,
      );
      strut(tower, [x, y, -0.92], [x, y + 0.277, -0.54], 0.024, steel);
    }
    tower.box(-0.4 + sign * 0.16, 1.77, -0.483, 0.028, 3.26, 0.036, light);
    tower.box(-0.4 + sign * 0.16, 3.327, -0.48, 0.049, 0.063, 0.055, "#ff4512");
    const x = sign * 0.19 - 0.35;
    tower.solid(tube, x, 0.46, -1.53, 0.297, 0.71, 0.297, light);
    tower.solid(orb, x, 0.8, -1.53, 0.296, 0.19, 0.296, steel);
    tower.solid(tube, x, 0.62, -1.53, 0.304, 0.08, 0.304, "#1a8f97");
  }
  tower.box(-0.4, 3.23, -0.73, 0.51, 0.117, 0.52, charcoal);
  tower.solid(tube, 0.27, 0.229, -0.73, 0.593, 0.11, 0.593, black);
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4;
    tower.box(
      0.27 + 0.272 * Math.cos(a),
      0.229,
      -0.73 + 0.272 * Math.sin(a),
      0.056,
      0.1,
      0.054,
      amber,
      a,
    );
  }
  parent.add(tower.mesh());
  const lift = new T.Group();
  parent.add(lift);
  const carriage = new Model();
  carriage.box(-0.4, 0, 0, 0.57, 0.25, 0.6, black);
  carriage.box(-0.4, 0.043, 0.31, 0.53, 0.048, 0.022, amber);
  lift.add(carriage.mesh());
  const arms = [-1, 1].map((k) => {
    const m = new Model();
    m.box(0.159, 0, 0, 1.125, 0.06, 0.076, charcoal);
    m.box(0.159, 0.035, 0, 1.13, 0.032, 0.077, amber);
    m.box(0.675, 0.015, 0, 0.11, 0.109, 0.087, light);
    strut(m, [-0.35, -0.18, 0], [0.358, -0.03, 0], 0.052, steel);
    m.box(-0.36, -0.039, -k * 0.13, 0.157, 0.19, 0.33, black);
    const arm = m.mesh();
    arm.name = "Catch arm " + k;
    lift.add(arm);
    return arm;
  });
  const booster = stage(false),
    ship = stage(true);
  parent.add(booster.object, ship.object);
  const trail = new T.Mesh(
    new T.PlaneGeometry(2.7, 1.48),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { amount: { value: 0 }, clock: { value: 0 } },
      vertexShader:
        "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 v;uniform float clock,amount;
    void main(){
      float x=v.x;
      float edge=abs(v.y-.5);
      float wave=.025*sin(24.*x+clock);
      float arc=.38-.31*x+wave;
      float ribbon=exp(-55.*abs(edge-arc));
      float glow=exp(-5.*edge)*.63+ribbon;
      gl_FragColor=vec4(mix(vec3(1.,.19,.015),vec3(1.,.84,.37),ribbon),amount*glow*smoothstep(0.,.68,x)*(1.-smoothstep(.82,1.,x)));
    }`,
    }),
  );
  parent.add(trail);
  const cloud = new T.InstancedMesh(
    orb.clone(),
    new T.MeshLambertMaterial({
      color: 0xeef6ff,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    }),
    64,
  );
  cloud.frustumCulled = false;
  parent.add(cloud);
  // A translucent sky behind the two stages. The coastline stays visible below.
  const sky = new T.Mesh(
    new T.PlaneGeometry(128, 48),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { strength: { value: 0 } },
      vertexShader:
        "varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `
      varying vec2 v; uniform float strength;
      float hash(vec2 p){return fract(sin(dot(p,vec2(47.73,89.13)))*14578.31);}
      void main(){
        float h=v.y+.5*(v.x-.5)*(v.x-.5);
        vec3 sky=mix(vec3(.32,.83,.96),vec3(.065,.22,.46),smoothstep(.03,.17,h));
        sky=mix(sky,vec3(.014,.028,.106),smoothstep(.13,.35,h));
        vec2 p=v*vec2(420.,100.);
        float star=hash(floor(p));
        float point=1.-smoothstep(.015,.089,length(fract(p)-.5));
        sky+=smoothstep(.11,.22,h)*point*step(.75,star)*star;
        gl_FragColor=vec4(sky,strength*smoothstep(0.,.086,h));
      }`,
    }),
  );
  sky.position.set(0, 26.35, -2.45);
  sky.name = "Starbase sky";
  sky.renderOrder = 3;
  parent.add(sky);
  const pose = new T.Object3D();
  return (t: number) => {
    const p = mission(t);
    sky.visible = p.view > 0;
    sky.material.uniforms.strength.value = Math.min(1, p.view * 1.7);
    lift.position.set(0, p.carriage, -0.73);
    arms.forEach((arm, j) => (arm.position.z = (j ? 1 : -1) * p.jaw));
    ship.object.visible = p.visible;
    ship.object.position.set(p.shipX, p.shipY, -0.73);
    booster.object.position.set(p.boosterX, p.boosterY, -0.73);
    ship.object.rotation.z = p.shipAngle;
    trail.visible = t > 36 && t < 44;
    if (trail.visible) {
      trail.position.set(p.shipX + 0.57, p.shipY + 0.51, -0.8);
      trail.rotation.z = 0.98;
      trail.material.uniforms.clock.value = t * 16;
      trail.material.uniforms.amount.value =
        T.MathUtils.smoothstep(t, 36, 37.5) *
        (1 - T.MathUtils.smoothstep(t, 40, 44));
    }
    booster.object.rotation.z = p.boosterAngle;
    for (const [body, f] of [
      [booster, p.boostFire],
      [ship, p.shipFire],
    ] as const) {
      body.fire.visible = f > 0;
      body.fire.scale.y = Math.min(
        body.object.position.y - 0.16,
        f * (0.79 + 0.091 * Math.sin(36 * t)),
      );
    }
    cloud.visible = (t > 0 && t < 14) || (t > 25 && t < 31);
    if (!cloud.visible) return;
    for (let j = 0; j < 64; j++) {
      const a = j * 2.4,
        age = (t * 0.64 + j * 0.073) % 1,
        vent = t < 7;
      const intensity = vent
        ? p.vapor
        : t < 14
          ? T.MathUtils.smoothstep(t, 7, 8) *
            (1 - T.MathUtils.smoothstep(t, 10, 14))
          : T.MathUtils.smoothstep(t, 25, 28) *
            (1 - T.MathUtils.smoothstep(t, 28, 31));
      const r = vent ? 0.16 + age * 0.54 : 0.26 + age * 1.43;
      pose.position.set(
        0.27 + r * Math.cos(a),
        vent ? 1.82 - age * 0.74 : 0.16 + age * age * 0.62,
        -0.73 + r * Math.sin(a),
      );
      pose.scale.setScalar(
        Math.sin(Math.PI * age) *
          intensity *
          (vent ? 0.14 : 0.57) *
          (0.85 + 0.1 * (j % 4)),
      );
      pose.updateMatrix();
      cloud.setMatrixAt(j, pose.matrix);
    }
    cloud.instanceMatrix.needsUpdate = true;
  };
}
