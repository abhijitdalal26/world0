import { coastFinish } from "./coastFinish";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { vault } from "./seaVault";
import { outcrop } from "./outcrop";
import { falls, sink, pier, columns, glacier, wind } from "./wildCoasts";

type Solid = { x: number; z: number; radius: number; top: number };
export function wildScene(id: string, root: T.Group, solids: Solid[]) {
  const pieces: T.BufferGeometry[] = [];
  let seed = 97;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  function put(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
  ) {
    const geo = g.index ? g.toNonIndexed() : g;
    geo.deleteAttribute("uv");
    geo.translate(x, y, z);
    const pos = geo.getAttribute("position"),
      rgb = [],
      c = new T.Color(color);
    for (let i = 0; i < pos.count; i++) {
      const l = 0.55 + 0.45 * T.MathUtils.smoothstep(pos.getY(i), -0.15, 1.1);
      rgb.push(l * c.r, l * c.g, l * c.b);
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    pieces.push(geo);
  }
  const box = (w: number, h: number, d: number) => new T.BoxGeometry(w, h, d);
  const pole = (r: number, h: number) =>
    new T.CylinderGeometry(r * 0.89, r, h, 10);
  const solid = (x: number, z: number, radius: number, top: number) =>
    solids.push({ x, z, radius, top });
  function palm(x: number, z: number, y: number) {
    const h = 1.35 + rand(),
      lean = 0.34 * (rand() - 0.5);
    put(pole(0.081, h).rotateZ(lean), 0x765031, x, y + h * 0.5, z);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      const leaf = new T.OctahedronGeometry(1)
        .scale(0.8, 0.085, 0.21)
        .rotateZ(0.4 - rand() * 0.7)
        .rotateY(a);
      put(
        leaf,
        j % 2 ? 0x428148 : 0x7baf4b,
        x - h * Math.sin(lean) + 0.55 * Math.cos(a),
        y + h,
        z - 0.55 * Math.sin(a),
      );
    }
  }
  const blades: T.Group[] = [];
  if (id === falls.id) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const z = 6 + 2.35 * i;
        const x =
          side *
          (5.2 +
            3.6 * Math.sin(Math.min(1, Math.max(0, (z - 13) / 18)) * Math.PI) +
            rand() * 0.7);
        const h = 2.1 + rand() * 2 + 5.1 * Math.exp(-((z - 13) ** 2) / 12);
        pieces.push(
          outcrop(x, z, h, 0x536253, Array.from({ length: 6 }, rand), true),
        );
        solid(x, z, 2, h);
        if (i % 2 === 0) palm(x, z, h - 0.23);
        for (let n = 0; n < 5; n++)
          put(
            new T.IcosahedronGeometry(0.44 + 0.36 * rand(), 0),
            n % 2 ? 0x346a3c : 0x598c3f,
            x + rand() * 1.7 - 0.8,
            h - 0.3,
            z + rand() * 2 - 1,
          );
      }
      for (let j = 0; j < 17; j++) {
        const x = side * (3.15 + rand() * 1.7),
          h = 0.52 + rand() * 2.4;
        put(pole(0.067, h), 0x285b3d, x, 6.87 - h / 2, 12.27 + rand() * 0.44);
      }
    }
    put(box(9, 1.16, 2.2), 0x405447, 0, 6.5, 13.7);
    for (let j = -10; j <= 10; j++) {
      put(
        new T.DodecahedronGeometry(0.66 + rand() * 0.4),
        0x4d624d,
        j * 0.43,
        6.48,
        13.5,
      );
    }
  } else if (id === sink.id) {
    // Low coral heads mark only the far margins, leaving the eye open.
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        x = (i % 2 ? 1 : -1) * (10 + rand() * 1.7),
        z = 18 + 7 * Math.sin(a);
      put(
        new T.DodecahedronGeometry(1, 1).scale(1.38, 0.79, 1.44),
        0xb5a886,
        x,
        -0.2,
        z,
      );
      solid(x, z, 1.31, 0.6);
      for (let j = 0; j < 5; j++)
        put(
          new T.IcosahedronGeometry(0.22 + rand() * 0.26),
          j % 2 ? 0xe59365 : 0xaf665c,
          x + rand() * 2 - 1,
          0.29,
          z + rand() * 2 - 1,
        );
    }
  } else if (id === wind.id) {
    const blade = new T.MeshStandardMaterial({ color: 0xe3eee9 });
    for (const [x, z] of [
      [-8, 10],
      [9, 19],
      [-10, 30],
      [7, 40],
    ]) {
      solid(x, z, 0.83, 10);
      put(pole(0.31, 11), 0xe2edec, x, 4.45, z);
      put(pole(0.67, 3.3), 0xe3a23a, x, 0.29, z);
      put(pole(0.84, 0.15), 0x343c43, x, 1.76, z);
      put(box(0.68, 0.66, 1.33), 0xd9e2e8, x, 10, z);
      const fan = new T.Group();
      fan.position.set(x, 10, z - 0.76);
      for (let k = 0; k < 3; k++) {
        const g = new T.CylinderGeometry(0.037, 0.245, 5.4, 5)
          .scale(1, 1, 0.42)
          .translate(0, 2.7, 0)
          .rotateZ((k * Math.PI * 2) / 3);
        fan.add(new T.Mesh(g, blade));
      }
      fan.add(new T.Mesh(new T.SphereGeometry(0.38, 10, 8), blade));
      root.add(fan);
      blades.push(fan);
    }
  } else if (id === pier.id) {
    for (let i = -4; i <= 4; i++) {
      const x = i * 3 + (i >= 0 ? 1.6 : -1.6);
      for (const z of [14, 17]) {
        put(pole(0.235, 6.3), 0x674331, x, 1.68, z);
        solid(x, z, 0.45, 4.85);
        for (let k = 0; k < 3; k++)
          put(pole(0.26, 0.09), 0xceb68b, x, 3.15 + k * 0.105, z);
      }
      put(box(0.31, 0.36, 4), 0x75492c, x, 3.49, 15.5);
      if (i !== 4 && i !== -1)
        for (const z of [14, 17]) {
          put(box(3.12, 0.24, 0.2), 0x805438, x + 1.5, 3.62, z);
          put(box(3.15, 0.1, 0.1), 0xb68b63, x + 1.5, 4.63, z);
          put(
            box(3.6, 0.155, 0.15).rotateZ(i % 2 ? 0.64 : -0.64),
            0x79543a,
            x + 1.5,
            2.39,
            z,
          );
        }
    }
    // Bridge the opening between the two braced sections without closing the route.
    for (const z of [14, 17])
      put(box(6.2, 0.29, 0.22), 0x714431, -1.5, 3.62, z);
    for (let j = -54; j < 55; j++) {
      if (rand() < 0.082) continue;
      put(
        box(0.227, 0.17, 4 + rand() * 0.28).rotateX(0.08 * rand()),
        j % 2 ? 0xb68256 : 0x81563b,
        j * 0.245,
        3.86,
        15.5,
      );
    }
  } else if (id === columns.id) {
    for (const side of [-1, 1])
      for (let i = 0; i < 23; i++) {
        const z = i * 1.16 + 4,
          x = side * (4.65 + 0.78 * Math.sin(0.47 * i));

        for (let j = 0; j < 4; j++) {
          const h =
            1.46 +
            0.88 * j +
            1.22 * rand() +
            0.83 * Math.cos(0.55 * i + j * 0.26);
          solid(
            x + side * j * 1.02,
            z + 0.58 * (j % 2),
            j === 0 ? 0.94 : 0.7,
            h,
          );
          put(
            basalt(h),
            [0x454c58, 0x63606a, 0x3e4955, 0x505d64][Math.floor(rand() * 4)],
            x + side * j * 1.02,
            (h - 1) * 0.5,
            z + 0.58 * (j % 2),
          );
        }
      }
  } else if (id === glacier.id) {
    for (const [i, z] of [7, 19].entries()) {
      const g = vault(z, 3.6, true, 4 + i);
      const pos = g.getAttribute("position"),
        rgb = g.getAttribute("color"),
        ice = new T.Color();
      for (let k = 0; k < pos.count; k++) {
        const w = T.MathUtils.smoothstep(
          pos.getY(k) + 0.6 * Math.sin(4 * pos.getX(k)),
          0,
          5,
        );
        ice.setRGB(0.082 + 0.87 * w, 0.51 + 0.47 * w, 0.81 + 0.19 * w);
        rgb.setXYZ(k, ice.r, ice.g, ice.b);
      }
      pieces.push(g);
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++) solid(4.19 * s, z + k * 1.2, 1.76, 5.8);
        for (let j = 0; j < 10; j++)
          put(
            new T.ConeGeometry(0.09, rand() * 0.76 + 0.32, 5).rotateX(Math.PI),
            0xb1efff,
            s * (1.2 + rand()),
            2.65,
            z + 0.14 * rand(),
          );
      }
    }
  }
  const baked = new T.Mesh(
    mergeGeometries(pieces),
    id === wind.id
      ? new T.MeshStandardMaterial({
          vertexColors: true,
          flatShading: true,
          side: T.DoubleSide,
        })
      : coastFinish(
          id === glacier.id ? "ice" : id === pier.id ? "wood" : "stone",
        ),
  );
  root.add(baked);
  const waterfall = id === falls.id ? curtain(root) : undefined;
  return (time: number, night: number, reduced: boolean) => {
    waterfall?.(time, night, reduced);
    blades.forEach((b, i) => {
      b.rotation.z = i * 0.71 + (reduced ? 0 : time * (0.43 + 0.021 * i));
    });
    if (id === glacier.id)
      baked.position.y = reduced ? 0 : 0.12 * Math.sin(0.68 * time);
  };
}

// Bevel the lip and tilt the crown without narrowing the channel.
function basalt(h: number) {
  const g = new T.CylinderGeometry(0.68, 0.69, h + 1, 6, 2);
  const pos = g.getAttribute("position");
  const tilt = Math.sin(18 * h) * 0.13;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i);
    if (y === 0) pos.setY(i, (h + 1) * 0.5 - 0.14 + x * tilt);
    if (y > 0) pos.setXYZ(i, x * 0.86, y + x * tilt, z * 0.86);
  }
  return g;
}
function curtain(root: T.Group) {
  const uniforms = { time: { value: 0 }, night: { value: 0 } };
  const water = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader: `uniform float time;varying vec2 sheet;
 void main(){
   sheet=uv;vec3 p=position;
   float drop=sqrt(max(0.,1.-uv.y));
   p.z-=.98*drop+.13*drop*sin(position.x*6.+time*2.-uv.y*13.);
   p.x+=drop*(.09*sin(position.x*3.+time)+.048*sin(position.x*11.+time*2.));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
    fragmentShader: `uniform float time,night;varying vec2 sheet;
 float hash(vec2 v){return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453);}
 float mist(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 float x=sheet.x,y=1.-sqrt(max(0.,1.-sheet.y));
 float flow=mist(vec2(12.*x,time*.36));
 x+=.018*(flow-.5)+.009*sin(7.*y+time*1.3+9.*x);
 float a=mist(vec2(x*16.,y*2.4+time*2.8));
 float b=mist(vec2(x*71.+a*1.3,y*8.+time*8.4));
 float c=mist(vec2(x*312.+a*2.,y*14.+time*15.));
 float streak=.29*a+.28*b+.21*c+.22*flow;
 float edge=smoothstep(.0,.105,min(x,1.-x)+.09*(b-.55));
 float lace=smoothstep(.28,.72,streak+.23*(1.-smoothstep(.04,.22,y)));
 float open=1.-smoothstep(.01,.18,abs(x-.48+.043*sin(y*6.+time)+.12*(flow-.5)));
 vec3 col=mix(vec3(.026,.29,.35),vec3(.89,.99,1.),lace);
 float fade=smoothstep(.25,1.8,abs(cameraPosition.z-(${falls.z + 13}.0)));
 gl_FragColor=vec4(col*(1.-.76*night),edge*(.49+.5*lace)*(1.-.39*open)*(.17+.83*fade));
 #include <colorspace_fragment>
 }`,
  });
  const sheet = new T.Mesh(new T.PlaneGeometry(7.7, 8.25, 46, 15), water);
  sheet.position.set(0, 3.08, 12.85);
  sheet.renderOrder = 2;
  root.add(sheet);
  const seeds = new Float32Array(480 * 3);
  for (let i = 0; i < seeds.length; i++)
    seeds[i] = (i * 0.61803399 + i * i * 0.00487) % 1;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const clouds = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `uniform float time;varying float opacity;
 void main(){float u=fract(position.y+time*(.43+.29*position.z));
 vec3 p=vec3((position.x-.5)*7.7,.12+u*(.72+position.z),12.+(position.z-.5)*(1.+u*4.));
 vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;
 gl_PointSize=clamp((84.+u*174.)/max(.4,-v.z),1.,68.);
 opacity=.32*(1.-u)*smoothstep(.3,2.,-v.z);}`,
      fragmentShader: `uniform float night;varying float opacity;void main(){vec2 p=gl_PointCoord-.5;
 gl_FragColor=vec4(vec3(.79,.99,1.)*(1.-.72*night),opacity*max(0.,1.-4.*dot(p,p)));
 #include <colorspace_fragment>
 }`,
    }),
  );
  clouds.frustumCulled = false;
  clouds.renderOrder = 3;
  root.add(clouds);
  return (t: number, n: number, reduced: boolean) => {
    uniforms.time.value = reduced ? 0 : t;
    uniforms.night.value = n;
  };
}
