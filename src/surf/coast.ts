import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mapIslands, random, type World } from "../layout";
import { swells, sweep, lipStart, lipTop } from "./ride";

export function sea(scene: T.Scene) {
  const time = { value: 0 };
  const waveCode = swells
    .map(
      ([a, k, l, w], index) => `{
    float p=${k}*p0.x+${l}*p0.y-${w}*t;
    vec2 grad=vec2(${k},${l});
    ${
      index === 0
        ? `float bend=dot(p0,vec2(${sweep.x},${sweep.z}))-${sweep.speed}*t;
      p+=${sweep.amplitude}*sin(bend);
      grad+=${sweep.amplitude}*cos(bend)*vec2(${sweep.x},${sweep.z});
      phase=p;`
        : ""
    }
    h+=${a}*(sin(p)-0.18*cos(2.*p));
    slope+=grad*${a}*(cos(p)+0.36*sin(2.*p));
  }`,
    )
    .join("\n");
  const geometry = new T.PlaneGeometry(490, 490, 220, 220);
  geometry.rotateX(-Math.PI / 2);
  const mat = new T.ShaderMaterial({
    uniforms: { t: time, board: { value: new T.Vector4() } },
    vertexShader: `
    uniform float t; varying float phase; varying vec3 world; varying vec2 tilt;
    void main(){world=(modelMatrix*vec4(position,1.)).xyz;vec2 p0=world.xz;
    float h=0.;vec2 slope=vec2(0.);${waveCode}
    world.y=h;tilt=slope;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
  `,
    fragmentShader: `
    uniform float t; varying float phase; uniform vec4 board;varying vec3 world;varying vec2 tilt;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      vec2 p=world.xz;
      vec2 rip=vec2(sin(p.x*2.7+p.y*.7+t*2.),cos(p.y*2.1-p.x*.8-t*1.4))*.037;
      vec3 n=normalize(vec3(-tilt.x-rip.x,1.,-tilt.y-rip.y));
      vec3 eye=normalize(cameraPosition-world),sun=normalize(vec3(-.4,.36,.84));
      float fres=pow(1.-max(0.,dot(n,eye)),2.);
      vec3 c=mix(vec3(.008,.118,.187),vec3(.017,.45,.48),smoothstep(-1.7,1.5,world.y));
      c=mix(c,vec3(.39,.68,.78),fres*.65);
      // A continuous bright edge marks takeoff. Fractured foam expands
      // down the trailing face, leaving the approaching face readable.
      float crest=smoothstep(${lipStart},${lipTop},sin(phase));
      float grain=noise(p*.73+vec2(.21,-.33)*t);
      float cells=noise(p*2.3+grain*1.8-vec2(0.,.41)*t);
      float margin=sin(phase)+.055*(grain-.5);
      float lip=smoothstep(.959,.991,margin);
      float behind=smoothstep(-.13,.36,cos(phase));
      float lace=1.-smoothstep(.045,.18,abs(cells-.51));
      float remnants=smoothstep(.37,.92,margin)*behind*lace*smoothstep(.29,.63,grain);
      float breakup=mix(.70,1.,smoothstep(.23,.72,cells));
      float foam=clamp(lip*breakup+remnants*.66,0.,1.);
      float face=smoothstep(.1,.90,sin(phase))*(1.-behind);
      c=mix(c,vec3(.025,.39,.43),face*.26);
      c=mix(c,vec3(.10,.59,.56),crest*.42);
      c=mix(c,vec3(.86,.95,.90),foam*.95);
      c+=vec3(1.,.84,.53)*pow(max(dot(reflect(-sun,n),eye),0.),72.)*.48*(1.-foam);
      vec2 dir=vec2(sin(board.z),cos(board.z)),rel=p-board.xy;
      vec2 shadow=vec2(dot(rel,dir)/1.45,dot(rel,vec2(dir.y,-dir.x))/.48);
      c*=1.-.34*exp(-dot(shadow,shadow))/(1.+board.w*2.);
      c=mix(c,vec3(.74,.865,.88),smoothstep(85.,220.,distance(world,cameraPosition)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(geometry, mat);
  scene.add(mesh);
  const sky = new T.Mesh(
    new T.SphereGeometry(375, 36, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
    varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 d;void main(){vec3 v=normalize(d);float s=dot(v,normalize(vec3(-.4,.36,.84)));
    vec3 c=mix(vec3(.74,.865,.88),vec3(.16,.48,.76),smoothstep(0.,.82,v.y));
    c+=vec3(.28,.19,.07)*pow(max(s,0.),24.);
    c=mix(c,vec3(1.,.96,.79),smoothstep(.998,.9988,s));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`,
    }),
  );
  scene.add(sky);
  mesh.frustumCulled = false;
  return (x: number, z: number, t: number, heading: number, air: number) => {
    const cell = 490 / 220;
    mesh.position.set(
      Math.round(x / cell) * cell,
      0,
      Math.round(z / cell) * cell,
    );
    mat.uniforms.board.value.set(x, z, heading, air);
    sky.position.set(x, 0, z);
    time.value = t;
  };
}

export function coast(scene: T.Scene, world: World, id: string | null) {
  const all = mapIslands(world);
  const home =
    all.find((i) => i.company.id === id) ??
    all.find((i) => i.company.id === "AAPL") ??
    all[0];
  const nearby = all
    .sort(
      (a, b) =>
        Math.hypot(a.x - home.x, a.z - home.z) -
        Math.hypot(b.x - home.x, b.z - home.z),
    )
    .slice(0, 12);
  const polar = nearby
    .slice(1)
    .sort((a, b) => a.z - b.z)
    .slice(0, 3);
  const shapes: T.BufferGeometry[] = [];
  function shape(
    g: T.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    angle = 0,
  ) {
    const geo = g.index ? g.toNonIndexed() : g.clone();
    g.dispose();
    geo.deleteAttribute("uv");
    geo.scale(sx, sy, sz);
    geo.rotateY(angle);
    geo.translate(x, y, z);
    geo.computeVertexNormals();
    const col = new T.Color(color),
      rgb = new Float32Array(geo.attributes.position.count * 3);
    for (let j = 0; j < rgb.length; j += 3) col.toArray(rgb, j);
    geo.setAttribute("color", new T.BufferAttribute(rgb, 3));
    shapes.push(geo);
  }
  const destinations = nearby.map((i) => {
    const x = (i.x - home.x) * 9,
      z = (i.z - home.z) * 9,
      r = i.r * 5.8;
    const snow = polar.includes(i),
      rand = random(i.seed);
    shape(
      new T.CylinderGeometry(0.84, 1, 0.48, 23),
      snow ? 0xc5dcda : 0xe7cc96,
      x,
      -0.8,
      z,
      r,
      8,
      r,
    );
    shape(
      new T.CylinderGeometry(0.74, 0.85, 0.3, 23),
      snow ? 0xf7faf3 : 0x789c70,
      x,
      1.55,
      z,
      r,
      6,
      r,
    );
    for (let j = 0; j < 5; j++) {
      const a = rand() * 6.28,
        dist = rand() * r * 0.45,
        h = r * (0.36 + rand() * 0.55);
      const mx = x + Math.sin(a) * dist,
        mz = z + Math.cos(a) * dist;
      shape(
        new T.ConeGeometry(1, 1, 7),
        snow ? 0x708999 : 0x568372,
        mx,
        1 + h / 2,
        mz,
        r * 0.38,
        h,
        r * 0.4,
        a,
      );
      if (snow)
        shape(
          new T.ConeGeometry(1, 1, 7),
          0xf0f6f6,
          mx,
          1 + h * 0.77,
          mz,
          r * 0.18,
          h * 0.47,
          r * 0.19,
          a,
        );
    }
    for (let j = 0; j < 18; j++) {
      const a = rand() * 6.28,
        dist = (0.35 + rand() * 0.33) * r;
      const tx = x + Math.sin(a) * dist,
        tz = z + Math.cos(a) * dist,
        h = 1 + rand() * 2.1;
      shape(
        new T.ConeGeometry(0.55, 1, 5),
        snow ? 0x507573 : 0x326957,
        tx,
        2.45 + h * 0.5,
        tz,
        1,
        h,
        1,
      );
      if (snow)
        shape(
          new T.ConeGeometry(0.33, 1, 5),
          0xe4f1ec,
          tx,
          2.45 + h * 0.72,
          tz,
          1,
          h * 0.6,
          1,
        );
    }
    const dockZ = z + r + 4;
    shape(
      new T.CylinderGeometry(0.4, 0.65, 2.8, 9),
      0xfc774a,
      x,
      1.2,
      dockZ,
      1,
      1,
      1,
    );
    shape(new T.SphereGeometry(0.45, 8, 6), 0xffeac4, x, 2.8, dockZ, 1, 1, 1);
    return { x, z, r, dockZ, snow, id: i.company.id, name: i.company.name };
  });
  const merged = mergeGeometries(shapes);
  scene.add(
    new T.Mesh(
      merged,
      new T.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 1,
      }),
    ),
  );
  shapes.forEach((g) => g.dispose());
  return destinations;
}
