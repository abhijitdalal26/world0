import { rideHistory } from "./stuntMotion";
import * as T from "three";
import type { StuntRun } from "./stuntRuns";
const { sin, cos, PI } = Math;
const smooth = T.MathUtils.smoothstep;

// One dynamic strip records the actual flight, including player steering.
// A second sheet folds light along the night horizon.
function sheet(aurora: boolean) {
  const n = aurora ? 128 : 42,
    geo = new T.PlaneGeometry(1, 1, n, 1);
  const mat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock: { value: 0 }, fade: { value: 0 }, hot: { value: 0 } },
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock,fade,hot;
   void main(){
    float u=v.x;
    vec3 col=mix(vec3(.02,1.,.78),vec3(.72,.12,1.),.5+.5*sin(u*18.-clock*1.7));
    float a;
    ${
      aurora
        ? `float offset=.034*sin(u*32.+clock)+.017*sin(u*53.-clock*.5);
      float rays=.7+.18*sin(385.*(u+offset*.07)+clock)+.11*cos(692.*u-clock);
      col+=vec3(.07,.23,.18)*exp(-16.*abs(v.y-.16+offset));
      a=rays*smoothstep(.0,.12,v.y)*pow(1.-v.y,2.)*sin(3.14159*u);`
        : `col=hot<0.?vec3(.44,.88,1.):mix(col,vec3(1.,.28,.035),hot);
     float d=abs(v.y-.5)*2.;
     a=(1.-u)*(1.-d*d);
     col+=vec3(.76)*exp(-d*18.);`
    }
    gl_FragColor=vec4(col,fade*a);
   }`,
  });
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  return { mesh, pos: geo.attributes.position, n, mat };
}
export function stuntFX(parent: T.Group) {
  const lights = sheet(true),
    wake = sheet(false);
  const cloud = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { density: { value: 0 } },
      vertexShader: `varying vec2 v;varying float d;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix[3];d=-p.z;
        p.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
        gl_Position=projectionMatrix*p;v=position.xy;
      }`,
      fragmentShader: `uniform float density;varying vec2 v;varying float d;
      void main(){
        float w=dot(v,v)+.05*sin(12.*v.x)*cos(11.*v.y);
        float a=(1.-smoothstep(.04,1.,w))*smoothstep(1.7,4.5,d);
        gl_FragColor=vec4(mix(vec3(.72,.87,.96),vec3(1.),v.y*.5+.6),a*density);
      }`,
    }),
    96,
  );
  const spray = new T.InstancedMesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 uvDrop;varying vec3 tint;varying float fade;
        void main(){
          vec4 p=modelViewMatrix*instanceMatrix[3];
          fade=smoothstep(.84,2.2,-p.z);
          uvDrop=position.xy;
          tint=instanceColor;
          p.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `varying vec2 uvDrop;varying vec3 tint;varying float fade;
        void main(){
          float a=1.-smoothstep(.0,1.,dot(uvDrop,uvDrop));
          gl_FragColor=vec4(tint,a*.78*fade);
          #include <colorspace_fragment>
        }`,
    }),
    280,
  );
  const stone = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 1),
    new T.MeshStandardMaterial({
      color: 0x492531,
      emissive: 0x681c08,
      flatShading: true,
    }),
    12,
  );
  const skin = new T.PlaneGeometry(1, 1, 16, 64);
  const flesh = skin.attributes.position;
  const pigment = new T.BufferAttribute(new Float32Array(flesh.count * 3), 3);
  const baseColor = new T.Color(0x4d102b),
    red = new T.Color(0xbc3b38),
    tone = new T.Color();
  for (let i = 0; i < flesh.count; i++) {
    const a = ((i % 17) * PI) / 8;
    tone
      .copy(baseColor)
      .lerp(red, 0.46 + 0.3 * cos(a) + 0.13 * sin(5 * a + 0.08 * i));
    pigment.setXYZ(i, tone.r, tone.g, tone.b);
  }
  skin.setAttribute("color", pigment);
  const limb = new T.Mesh(
    skin,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.25,
      side: T.DoubleSide,
    }),
  );
  const cups = new T.InstancedMesh(
    new T.TorusGeometry(1, 0.38, 6, 10),
    new T.MeshStandardMaterial({ color: 0xff966e, roughness: 0.31 }),
    64,
  );
  const objects = [limb, cups, cloud, spray, stone, lights.mesh, wake.mesh];
  for (const o of objects) {
    o.visible = false;
    o.frustumCulled = false;
    parent.add(o);
  }
  // Avoid locking the polar angle to particle age. Correlated golden
  // angles otherwise draw a spiral of dots instead of an impact plume.
  const seeds = Float32Array.from({ length: 280 }, (_, i) => {
    const h = sin(i * 128.143 + 37.9) * 42719.983;
    return h - Math.floor(h);
  });
  const point = new T.Object3D(),
    color = new T.Color();
  const history = rideHistory(wake.n, 0.64);
  const origin = new T.Vector3();
  let last = -1,
    previous = "",
    impact = -1;
  return (run: StuntRun, x: number, y: number, z: number, base: number) => {
    for (const o of objects) o.visible = false;
    const site = run.site;
    if (!site) {
      last = -1;
      return;
    }
    const k = site.kind === "crater" ? "lava" : site.kind,
      t = run.time,
      f = run.flight,
      v = run.variant,
      hit = run.impact;
    if (t < last || last < 0 || previous !== k) {
      history.sample(t, x, y, z, true);
      impact = -1;
    }
    previous = k;
    if (hit >= 0 && impact < 0) origin.set(x, base, z);
    impact = hit;
    point.rotation.set(0, 0, 0);
    if (k === "neon") {
      const { mesh, mat, n, pos } = lights;
      mesh.visible = true;
      mat.uniforms.clock.value = t;
      mat.uniforms.fade.value = run.mix * 1.35;
      for (let i = 0; i <= n; i++) {
        const a = (i / n - 0.5) * 4.7,
          h = 3.4 + 1.8 * sin(4 * a + t * 0.55) + 0.52 * sin(9 * a - t);
        for (let j = 0; j < 2; j++)
          pos.setXYZ(
            i + j * (n + 1),
            site.x + 32 * sin(a),
            h + (1 - j) * (13 + 5 * cos(a * 6 + t)),
            site.z + 11 + 32 * cos(a),
          );
      }
      pos.needsUpdate = true;
    }
    if (
      k === "neon" ||
      k === "fire" ||
      k === "lava" ||
      k === "plane" ||
      k === "double"
    ) {
      const { mesh, pos, mat, n } = wake;
      const loop = k === "double";
      mesh.visible = f >= 0 && hit < 0.55 && (!loop || run.inverted > 0);
      mat.uniforms.hot.value = loop ? -1 : Number(k === "lava" || k === "fire");
      mat.uniforms.clock.value = t;
      mat.uniforms.fade.value = run.mix * (1 - smooth(hit, 0, 0.55));
      if (loop) mat.uniforms.fade.value *= 0.65 * smooth(run.inverted, 0, 0.17);
      history.sample(t, x, y + 0.042, z, f < 0);
      for (let i = 0; i <= n; i++) {
        const p = history.at(i),
          a = 0.52 * sin(i * 0.16 - t * 3) + 0.48 * cos(i * 0.26),
          span = (0.11 + (0.13 * i) / n) * (1 - i / n);
        for (let j = 0; j < 2; j++) {
          const w = span * (2 * j - 1);
          pos.setXYZ(i + j * (n + 1), p.x + w * cos(a), p.y + w * sin(a), p.z);
        }
      }
      pos.needsUpdate = true;
    }
    last = t;
    if (k === "monster" || k === "heli" || k === "lava") {
      cloud.visible = true;
      cloud.material.uniforms.density.value =
        run.mix * (k === "lava" ? 0.13 : 0.48);
      for (let i = 0; i < cloud.count; i++) {
        const a = i * 2.4,
          u = (i * 0.618 + t * 0.41) % 1;
        if (k === "lava") {
          point.position.set(
            site.x + cos(a) * u * 1.9,
            (site.kind === "crater" ? 5.5 : base) + u * 4,
            (site.kind === "crater" ? site.z + 20 : site.z + 13) +
              sin(a) * u * 1.9,
          );
          point.scale.setScalar((0.12 + u * 0.45) * sin(u * PI));
        } else {
          const d = 3.8 + (6 * (i % 11)) / 10;
          point.position.set(
            site.x + cos(a) * d,
            (k === "heli" ? 8 : 6.8) + 0.54 * sin(7 * a + t * 0.45),
            site.z + (k === "heli" ? 9 : 15) + sin(a) * d,
          );
          point.scale.set(1.8 + 0.7 * cos(a), 0.36 + 0.18 * sin(a), 1.53);
        }
        point.updateMatrix();
        cloud.setMatrixAt(i, point.matrix);
      }
      cloud.instanceMatrix.needsUpdate = true;
    }
    // Keep the cue rock and its spray on the same path as the hazard.
    const impactX = -1.85 + 0.32 * v;
    const ventX = site.kind === "crater" ? site.x : site.x + 7.1,
      ventZ = site.kind === "crater" ? site.z + 20 : site.z + 16;
    const rockPhase = (id: number) =>
      id === 0 ? smooth(run.along, 1, 8.5) : (id * 0.618 + t * 0.37) % 1;
    function rockAt(target: T.Vector3, id: number, u: number) {
      return target.set(
        ventX - (id === 0 ? 7.1 - impactX : 9 + sin(id) * 1.42) * u,
        5.8 + 6 * u - 12 * u * u,
        ventZ + (id === 0 ? -7 : 7 * cos(id)) * u,
      );
    }
    if (k === "lava") {
      stone.visible = true;
      for (let i = 0; i < stone.count; i++) {
        const u = rockPhase(i);
        point.rotation.set(7 * u, 4 * u, i);
        rockAt(point.position, i, u);
        const rockSize =
          (i === 0 ? 0.33 : 0.08 + 0.065 * (i % 3)) *
          run.mix *
          (1 - smooth(u, 0.965, 1));
        point.scale.set(
          rockSize * (1 + 0.23 * sin(i * 5)),
          rockSize * 0.83,
          rockSize * 1.16,
        );
        point.updateMatrix();
        stone.setMatrixAt(i, point.matrix);
      }
      stone.instanceMatrix.needsUpdate = true;
    }
    if (k === "escape") {
      limb.visible = cups.visible = true;
      const emerge =
        smooth(run.along, 0.8, 3.8) * (1 - smooth(run.along, 10, 14));
      // A continuous skin from the tip under the rider down into the
      // Kraken's submerged shoulder. The last section curls after the pop.
      for (let i = 0; i <= 64; i++) {
        const distance = (i * 10.8) / 64,
          q = distance / 5.4,
          root = smooth(q, 1, 1.83);
        const r =
          (0.065 + 0.31 * q) *
          (1 + 0.052 * sin(9 * q - 3 * t)) *
          smooth(q, -0.04, 0.18);
        const top =
          0.65 * smooth(q, 0.12, 0.94) +
          base * (1 - root) -
          1.55 * (1 - emerge) -
          0.5 * (1 - smooth(q, 0, 0.21)) -
          1.5 * root +
          0.25 * sin(4 * q - t * 2) * root;
        const cx =
          site.x + 0.065 * sin(q * 6 + t) + 0.65 * root * sin(q * 3 + t);
        const cz = site.z + 4 + distance;
        for (let j = 0; j <= 16; j++) {
          const a = (j * PI) / 8;
          flesh.setXYZ(i * 17 + j, cx + r * sin(a), top - r + r * cos(a), cz);
        }
        if (i % 2 === 0 || i === 63) continue;
        for (let j = 0; j < 2; j++) {
          const a = (j ? 1 : -1) * 1.02;
          point.position.set(cx + r * sin(a), top - r + r * cos(a), cz);
          point.rotation.set(-PI / 2, -0.08, a, "ZXY");
          point.scale.setScalar(Math.min(0.115, r * 0.29));
          point.updateMatrix();
          cups.setMatrixAt(i - 1 + j, point.matrix);
        }
      }
      cups.count = 62;
      cups.instanceMatrix.needsUpdate = true;
      flesh.needsUpdate = true;
      skin.computeVertexNormals();
    }
    let count = 0;
    for (let i = 0; i < 280; i++) {
      const a = i * 2.4,
        u = (seeds[i] + t * (0.84 + 0.19 * sin(i * 4.54))) % 1;
      let px = x,
        py = base,
        pz = z,
        h = 0.05,
        w = 0.024,
        c = 0xdbfaff;
      if (k === "lava" && i < 144 && hit < 0) {
        const rock = i % stone.count;
        const phase = rockPhase(rock);
        const q = Math.min(
          1,
          Math.max(0, phase - 0.012 * Math.floor(i / stone.count)),
        );
        const ash = rockAt(point.position, rock, q);
        px = ash.x;
        py = ash.y;
        pz = ash.z;
        w = 0.17 * (1 - i / 144) * (1 - smooth(phase, 0.96, 1));
        h = w;
        c = i % 2 ? 0xffab24 : 0xff4c0e;
      } else if (hit >= 0 && hit < 0.83) {
        // Fan spray off the rails, retaining forward momentum. Scatter
        // lifetimes per droplet so the whole crown never falls in unison.
        const seed = seeds[i];
        const q = Math.min(1, hit / (0.39 + 0.44 * seed));
        const strength = 0.57 + 0.51 * run.strike;
        const side = i % 2 ? -1 : 1;
        const d = (0.12 + q * (0.75 + 0.6 * sin(i * 7.3) + seed)) * strength;
        px = origin.x + side * d;
        pz = origin.z + q * (1.8 * cos(a) + 1.35);
        py = origin.y + strength * q * (1 - q) * (1.1 + 3.9 * seed);
        h = (0.045 + 0.095 * seed) * (1 - q);
        w = 0.055 * (1 - q);
        c = i % 3 ? 0xeeffff : 0x54dfff;
      } else if (k === "monster") {
        // Spindrift bends off either shoulder of the crest.
        const side = i % 2 ? 1 : -1;
        const across = side * (0.91 + 4.3 * ((i * 0.3827) % 1));
        const b = (0.5 * sin(0.93 * t) - 1.96 - 0.14 * across) / 0.32;
        const crest =
          7.05 * Math.max(0, 1 - (across * across) / 121 - (b * b) / 484) ** 2;
        px = site.x + across + side * 0.55 * u;
        pz = site.z + 10 + b + u * 1.65;
        py = crest + 0.22 * cos(a) + u * (2.25 + 0.84 * sin(i)) - u * u * 4.85;
        h = 0.095 + 0.11 * u;
        w = 0.069 + 0.08 * u;
      } else if (k === "fire" && f < 1) {
        const d =
          0.86 + u * 0.66 + Math.max(f, 0) * 2 + 0.12 * sin(5 * a + t * 7);
        px = site.x + d * cos(a);
        py = 1.06 + d * sin(a) + 0.6 * u * u;
        pz = site.z + 17 + 0.56 * u;
        c = i % 4 ? 0xff6112 : 0xffdc52;
        h = 0.22 * (1 - u);
        w = 0.05;
      } else if (k === "double") {
        if (!run.inverted) break;
        const path = history.at(Math.floor(wake.n * u));
        const r = (0.055 + 0.25 * u) * sin(a * 4.3);
        px = path.x + r * cos(a);
        py = path.y + r * sin(a) - 0.48 * u * u;
        pz = path.z - 0.11;
        w = 0.028 * (1 - u);
        h = 0.065 * (1 - u);
        c = i % 2 ? 0xc4ffff : 0x49e9fa;
      } else if (k === "plane" && run.grinding) {
        px = x + 0.25 * cos(a) * u;
        py = y + 0.27 * sin(a) * u;
        pz = z - 2 * u;
        c = i % 2 ? 0xffc121 : 0xfff8c1;
        h = 0.045 * (1 - u);
        w = 0.012;
      } else if (k === "escape" || k === "lava") {
        px =
          site.x +
          (k === "escape" ? (i % 2 ? 1 : -1) * 2 : -1.85 + 0.32 * v) +
          u * cos(a);
        pz = site.z + (k === "escape" ? 13 : 9) + sin(a) * u;
        const slam =
          k === "lava"
            ? sin(PI * smooth(run.along, 7, 11))
            : sin(PI * smooth(run.along, 2, 8));
        py = base + (0.82 + 4 * slam + 1.8 * seeds[i]) * u * (1 - u);
        h *= 1 + 0.85 * slam;
        w *= 1 + 0.68 * slam;
      } else break;
      point.position.set(px, py, pz);
      point.rotation.set(0, 0, 0);
      point.scale.set(w, h, w).multiplyScalar(run.mix);
      point.updateMatrix();
      spray.setMatrixAt(count, point.matrix);
      spray.setColorAt(count++, color.set(c));
    }
    spray.visible = count > 0;
    spray.count = count;
    spray.instanceMatrix.needsUpdate = true;
    if (spray.instanceColor) spray.instanceColor.needsUpdate = true;
  };
}
