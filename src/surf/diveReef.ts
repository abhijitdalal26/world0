import { reefLife } from "./seaLife";
import * as T from "three";

// Local coordinates follow the dive camera, +Z down the channel.
// Three sliding sections recycle behind the rider, out of sight.
export function diveReef(compact: boolean) {
  const root = new T.Group(),
    span = 3.6;
  const clock = { value: 0 };
  const reef = new T.ShaderMaterial({
    uniforms: { clock },
    vertexShader: `uniform float clock;varying float distanceToEye; varying vec3 tint;varying vec3 at;
 void main(){
 vec4 v=instanceMatrix*vec4(position,1.);
 vec3 n=normalize(mat3(instanceMatrix)*normal);
 tint=vec3(1.)*(.48+.52*max(0.,dot(n,normalize(vec3(-.36,1.,-.18)))));
 #ifdef USE_INSTANCING_COLOR
 tint*=instanceColor;
 #endif
 at=v.xyz;distanceToEye=length((modelViewMatrix*v).xyz);
 gl_Position=projectionMatrix*modelViewMatrix*v;
 }`,
    fragmentShader: `varying float distanceToEye; varying vec3 tint; varying vec3 at; uniform float clock;
 void main(){
 vec2 uv=at.xz*4.+at.y*.58;
 uv+=.5*sin(uv.yx*1.24+clock);
 float caustic=pow(max(0.,1.-abs(sin(uv.x+clock)+cos(uv.y-.6*clock))),6.);
 float grain=.06*sin(97.*at.x+39.*at.z)*cos(151.*at.y)+.07*sin(17.*at.y+sin(21.*at.x));vec3 c=tint*(.76+grain+.84*caustic)+vec3(.005,.044,.086);
 float d=distanceToEye;
 gl_FragColor=vec4(mix(c,vec3(.004,.111,.175),smoothstep(1.45,6.4,d)),1.);
 #include <colorspace_fragment>
 }`,
  });

  const stone = new T.IcosahedronGeometry(1, 1),
    rod = new T.CylinderGeometry(0.46, 1, 1, 6);
  const temp = new T.Object3D(),
    tint = new T.Color();
  let seed = 157;
  function rand() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const parts: T.InstancedMesh[] = [];
  const sections = Array.from({ length: 3 }, (_, i) => {
    const group = new T.Group();
    root.add(group);
    const rock = new T.InstancedMesh(stone, reef, 280),
      branch = new T.InstancedMesh(rod, reef, 440);
    for (const batch of [rock, branch]) {
      batch.count = 0;
      batch.frustumCulled = false;
      parts.push(batch);
      group.add(batch);
    }
    function shape(
      batch: T.InstancedMesh,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      angle = 0,
    ) {
      temp.position.set(x, y, z);
      temp.scale.set(w, h, d);
      temp.rotation.set(0, 0, angle);
      temp.updateMatrix();
      batch.setMatrixAt(batch.count, temp.matrix);
      batch.setColorAt(batch.count++, tint.setHex(color));
    }
    for (const s of [-1, 1]) {
      for (let k = 0; k < (compact ? 4 : 6); k++) {
        const x = s * (1.32 + rand() * 0.93),
          z = span * rand(),
          h = 0.26 + rand() * 0.71,
          y = -1.22 + h;
        shape(
          rock,
          x,
          -1.25,
          z,
          0.51 + rand() * 0.34,
          h + 0.08,
          0.68,
          rand() < 0.5 ? 0x36778a : 0x225573,
        );
        shape(rock, x + s * 0.85, -1.05, z, 0.86, h + 0.4, 0.75, 0x24576b);
        for (let m = 0; m < 8; m++) {
          const radius = 0.05 + 0.1 * rand();
          shape(
            rock,
            x - s * (0.4 + rand() * 0.29),
            -1.17,
            z + 0.31 * Math.cos(m),
            radius,
            radius * 1.3,
            radius * 0.86,
            m % 3 === 0 ? 0x479491 : 0x217485,
          );
        }
        const c = [0xff6645, 0xffb636, 0xf54987, 0x69ffc7, 0xa971ff][
          (i + k + Number(s > 0)) % 5
        ];
        if (k % 3 === 0) {
          for (let j = 0; j < 5; j++)
            shape(
              rock,
              x - s * (0.18 + 0.07 * j),
              y - 0.19 + j * 0.064,
              z + 0.09 * Math.sin(j * 3),
              0.29 - 0.02 * j,
              0.038,
              0.205,
              c,
              0.12 * Math.sin(j),
            );
        } else {
          for (let j = -2; j <= 2; j++) {
            const a = j * 0.39 + 0.12 * Math.sin(k * 2 + j),
              h = 0.15 + rand() * 0.29;
            const cx = x - 0.22 * s,
              cz = z + rand() * 0.13;
            const ex = cx + Math.sin(a) * h,
              ey = y + Math.cos(a) * h;
            shape(
              branch,
              (cx + ex) / 2,
              (y + ey) / 2,
              cz,
              0.04,
              h + 0.03,
              0.04,
              c,
              -a,
            );
            for (const sign of [-1, 1]) {
              const b = a + 0.53 * sign;
              shape(
                branch,
                ex + 0.073 * Math.sin(b),
                ey + 0.073 * Math.cos(b),
                cz,
                0.022,
                0.174,
                0.024,
                c,
                -b,
              );
              shape(
                rock,
                ex + 0.151 * Math.sin(b),
                ey + 0.151 * Math.cos(b),
                cz,
                0.014,
                0.025,
                0.02,
                0xffe4a1,
              );
            }
          }
        }
        for (let j = 0; j < 6; j++)
          shape(
            branch,
            x - 0.37 * s + rand() * 0.17,
            y - 0.15,
            z + 0.23,
            0.035,
            0.25 + rand() * 0.57,
            0.022,
            j % 2 ? 0x15c6a0 : 0x118778,
            rand() - 0.5,
          );
      }
    }
    return group;
  });
  const bed = new T.Mesh(
    new T.PlaneGeometry(13, 12),
    new T.ShaderMaterial({
      uniforms: { clock, travel: { value: 0 } },
      vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform float clock,travel;varying vec3 pos;
 void main(){vec2 p=pos.xy;p.y-=travel;
 float sand=.5+.5*sin(26.*p.y+sin(5.*p.x)+3.*sin(2.*p.x));
 vec2 q=p*5.;q+=.7*sin(q.yx+clock*.8);
 float caustic=pow(max(0.,1.-abs(sin(q.x+clock)+cos(q.y-.6*clock))),5.);
 vec3 c=vec3(.085,.42,.395)*(.72+.13*sand+.56*caustic)*(.43+.57*exp(-1.4*p.x*p.x));
 gl_FragColor=vec4(mix(c,vec3(.004,.11,.17),smoothstep(1.,6.,length(pos.xy-vec2(0.,3.)))),1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  bed.rotation.x = -Math.PI / 2;
  bed.position.set(0, -1.23, 3);
  root.add(bed);
  // Broad pectoral fins flex along the span. The ray crosses above the open lane.
  const xyz: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  for (let j = 0; j <= 8; j++)
    for (let k = 0; k <= 32; k++) {
      const u = (k - 16) / 16,
        a = Math.abs(u),
        v = j / 8;
      xyz.push(
        0.38 -
          0.44 * a +
          0.12 * Math.exp(-((a - 0.14) ** 2) * 190) -
          v * (0.72 * (1 - a) ** 1.8 + 0.018),
        0.15 * Math.sin(Math.PI * v) * (1 - a),
        u,
      );
      const light =
        j === 0 || a > 0.94
          ? 0.54
          : 0.038 + 0.12 * (1 - a) + 0.09 * Math.sin(v * 3.14);
      colors.push(light * 0.14, light * 0.58, light);
      const b = j * 33 + k;
      if (k && j) indices.push(b - 34, b - 33, b, b - 34, b, b - 1);
    }
  const wing = new T.BufferGeometry();
  wing.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  wing.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  wing.setIndex(indices);
  const manta = new T.Group(),
    wingMat = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      fog: false,
    });
  const tail = new T.Mesh(
    new T.CylinderGeometry(0.006, 0.025, 1.04, 6),
    new T.MeshBasicMaterial({ color: 0x184267 }),
  );
  tail.rotation.z = Math.PI / 2;
  tail.position.x = -0.75;
  manta.add(new T.Mesh(wing, wingMat), tail);
  root.add(manta);
  const life = reefLife(root, compact);
  let travel = 0,
    age = 0;
  return {
    root,
    update(dt: number, speed: number, enter: boolean, reduced: boolean) {
      if (enter) age = 0;
      age += dt;
      life.update(age, enter, reduced);
      clock.value += dt;
      travel = (travel + dt * speed * (reduced ? 0.045 : 0.115)) % (span * 3);
      bed.material.uniforms.travel.value = travel;
      sections.forEach(
        (g, i) =>
          (g.position.z = ((i * span - travel + span * 4) % (span * 3)) - span),
      );
      manta.position.set(
        -2.8 + age * 1.45,
        0.77 + 0.08 * Math.sin(age * 2),
        3.88 - 0.19 * age,
      );
      manta.rotation.set(0.49, 0.26, 0.08);
      const pos = wing.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const a = Math.abs(pos.getZ(i));
        pos.setY(
          i,
          xyz[3 * i + 1] + a * a * 0.34 * Math.sin(age * 3.25 - a * 1.4),
        );
      }
      pos.needsUpdate = true;
    },
    dispose() {
      life.dispose();
      for (const mesh of parts) mesh.dispose();
      for (const item of [
        stone,
        rod,
        reef,
        bed.geometry,
        bed.material,
        wing,
        wingMat,
        tail.geometry,
        tail.material,
      ])
        item.dispose();
    },
  };
}
