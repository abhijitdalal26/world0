import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { mapIslands, random, type World } from "../layout";
import { waveCode } from "./waveShader";
import { lipStart, lipTop, swells } from "./ride";

// World-space spacing near the surfer: every snapped cell still samples the
// same wave. Beyond the wake the grid stretches smoothly into the sea haze.
const NEAR_CELL = 0.94;
function swellGrid() {
  const half = 72,
    near = 39;
  const geo = new T.PlaneGeometry(2 * half, 2 * half, 2 * half, 2 * half);
  geo.rotateX(-Math.PI / 2);
  const p = geo.getAttribute("position");
  const stretch = (v: number) => {
    const f = Math.max(0, (Math.abs(v) - near) / (half - near));
    return NEAR_CELL * v + Math.sign(v) * (245 - NEAR_CELL * half) * f * f;
  };
  for (let i = 0; i < p.count; i++)
    p.setXYZ(i, stretch(p.getX(i)), 0, stretch(p.getZ(i)));
  return geo;
}

export function sea(scene: T.Scene) {
  const [, kx, kz] = swells[0];
  const k = Math.hypot(kx, kz);
  const time = { value: 0 };
  const geometry = swellGrid();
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
    // Arithmetic lattice hash: no per-corner trigonometry in the two noise fields.
    float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){
      vec2 p=world.xz;
      // Band-limit the fine surface detail as the perspective footprint
      // grows. Long swells remain geometric; grazing waves don't shimmer.
      float footprint=max(length(dFdx(p)),length(dFdy(p)));
      float micro=1.-smoothstep(.18,.85,footprint);
      vec2 rip=vec2(sin(p.x*2.7+p.y*.7+t*2.),cos(p.y*2.1-p.x*.8-t*1.4))*.026;
      rip+=vec2(sin(dot(p,vec2(-1.9,3.7))-t*2.3),
                cos(dot(p,vec2(3.1,.9))+t*2.7))*.011;
      rip*=micro;
      vec3 n=normalize(vec3(-tilt.x-rip.x,1.,-tilt.y-rip.y));
      vec3 eye=normalize(cameraPosition-world),sun=normalize(vec3(-.4,.36,.84));
      float fres=pow(1.-max(0.,dot(n,eye)),2.);
      // Cool, deep troughs give way to transmitted teal light at the lip.
      // The reflected sky is analytic: no reflection pass or transparent sorting.
      vec3 reflection = reflect(-eye, n);
      vec3 skyReflection=mix(vec3(.64,.80,.81),vec3(.13,.40,.64),
                              smoothstep(.03,.83,reflection.y));
      vec3 c=mix(vec3(.007,.085,.145),vec3(.016,.38,.40),smoothstep(-1.7,1.5,world.y));
      c=mix(c,skyReflection,.095+fres*.49);
      // A continuous bright edge marks takeoff. Fractured foam expands
      // down the trailing face, leaving the approaching face readable.
      float wave=sin(phase), front=1.-smoothstep(-.56,.12,cos(phase));
      float crest=smoothstep(${lipStart},${lipTop},wave);
      // A raked sheen runs along the swell. In the cross-crest direction use
      // its own unwrapped phase, so broken foam travels with the actual lip
      // instead of flashing through a fixed world-space texture at speed.
      const vec2 along=vec2(${(kz / k).toFixed(7)},${(-kx / k).toFixed(7)});
      vec2 uv=vec2(dot(p,along),phase*${(1 / k).toFixed(7)});
      float grain=noise(uv*vec2(.22,.43)+vec2(t*.24,0.));
      float cells=mix(.5,noise(uv*vec2(.95,2.05)+vec2(grain*1.7+t*.13,grain)),micro);
      float margin=wave+.05*(grain-.5);
      float lip=smoothstep(.954,.990,margin);
      float lace=mix(.30,1.-smoothstep(.04,.18,abs(cells-.51)),micro);
      float remnants=smoothstep(.39,.90,margin)*(1.-front)*lace*smoothstep(.29,.67,grain);
      float breakup=mix(.56,1.,smoothstep(.22,.72,cells));
      float foam=clamp(lip*breakup+remnants*.56,0.,1.);
      float face=front*smoothstep(-.62,.88,wave);
      c*=.94+.09*grain;
      c=mix(c,vec3(.012,.32,.40),face*.27);
      float transmit=pow(max(0.,dot(-eye,sun)),2.)*face;
      c=mix(c,vec3(.045,.62,.48),crest*.39+transmit*.25);
      c=mix(c,vec3(.80,.95,.89),foam*.95);
      // Break up the sun path at board scale; a broad solid specular patch
      // would bleach out the slope in front of the rider.
      float glint=pow(max(dot(reflect(-sun,n),eye),0.),72.);
      float flake=mix(.48,.24+.69*smoothstep(.32,.71,cells),micro);
      c+=vec3(1.,.85,.59)*glint*.45*flake*(1.-foam);
      vec2 dir=vec2(sin(board.z),cos(board.z)),rel=p-board.xy;
      vec2 shadow=vec2(dot(rel,dir)/1.45,dot(rel,vec2(dir.y,-dir.x))/.48);
      c*=1.-.34*exp(-dot(shadow,shadow))/(1.+board.w*2.);
      c=mix(c,vec3(.74,.865,.88),smoothstep(85.,220.,distance(world,cameraPosition)));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  const wake = railWake(scene, time);
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = "Swell surface";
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
  return (
    x: number,
    z: number,
    t: number,
    boardHeading: number,
    air: number,
    travelHeading = boardHeading,
    speed = 8,
    lean = 0,
    recovery = 0,
  ) => {
    const cell = NEAR_CELL;
    mesh.position.set(
      Math.round(x / cell) * cell,
      0,
      Math.round(z / cell) * cell,
    );
    mat.uniforms.board.value.set(
      x,
      z,
      boardHeading,
      recovery ? air + 1.8 : air,
    );
    sky.position.set(x, 0, z);
    time.value = t;
    wake(x, z, t, travelHeading, air, speed, lean, recovery);
  };
}

// A geometric wake follows the path actually carved (not just the current
// heading). It is one small transparent pass; the ocean has no history texture
// or per-pixel loop over the surfer's last positions.
function railWake(scene: T.Scene, time: { value: number }) {
  const count = 44,
    lifetime = 2.25;
  const positions = new Float32Array(count * 4 * 3);
  const details = new Float32Array(count * 4 * 3);
  const indices = new Uint16Array((count - 1) * 12);
  const geometry = new T.BufferGeometry();
  const pos = new T.BufferAttribute(positions, 3).setUsage(T.DynamicDrawUsage);
  const detail = new T.BufferAttribute(details, 3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("detail", detail);
  const index = new T.BufferAttribute(indices, 1).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const mesh = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { t: time },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
      uniform float t; attribute vec3 detail; varying vec3 stain;
      void main(){
        vec2 p0=position.xz; float h=0.,phase=0.; vec2 slope=vec2(0.);
        ${waveCode}
        stain = detail;
        gl_Position=projectionMatrix*viewMatrix*vec4(p0.x,h+.055,p0.y,1.);
      }`,
      fragmentShader: `
      varying vec3 stain;
      void main(){
        float bell=1.-smoothstep(.25,1.,abs(stain.y));
        float threads=.57+.24*sin(stain.x*11.+stain.y*7.)+.17*cos(stain.y*13.-stain.x*4.);
        gl_FragColor=vec4(vec3(.70,.94,.89),stain.z*bell*threads*.73);
        #include <colorspace_fragment>
      }`,
    }),
  );
  mesh.name = "Carved rail wash";
  mesh.frustumCulled = false;
  scene.add(mesh);
  const samples = Array.from({ length: count }, () => ({
    x: 0,
    z: 0,
    dx: 0,
    dz: 1,
    t: 0,
    pace: 0,
    lean: 0,
    segment: 0,
  }));
  let next = 0,
    length = 0,
    lastT = -1,
    wet = false,
    segment = 0;
  function stamp(
    x: number,
    z: number,
    dx: number,
    dz: number,
    t: number,
    pace: number,
    lean: number,
  ) {
    const p = samples[next];
    p.x = x;
    p.z = z;
    p.dx = dx;
    p.dz = dz;
    p.t = t;
    p.pace = pace;
    p.lean = lean;
    p.segment = segment;
    next = (next + 1) % count;
    length = Math.min(count - 1, length + 1);
  }
  return (
    x: number,
    z: number,
    t: number,
    heading: number,
    air: number,
    speed: number,
    lean: number,
    recovery: number,
  ) => {
    const dx = Math.sin(heading),
      dz = Math.cos(heading);
    const sx = x - dx * 0.88,
      sz = z - dz * 0.88;
    const prev = samples[(next + count - 1) % count];
    const grounded = air < 0.045 && !recovery;
    const pace = T.MathUtils.smoothstep(speed, 2.2, 15);
    if (t < lastT || (wet && Math.hypot(sx - prev.x, sz - prev.z) > 9))
      length = 0;
    // The old wash remains behind an aerial, but the new track starts a
    // separate strip at touchdown. Never draw a water bridge through the air.
    const touchdown = grounded && !wet;
    if (touchdown) segment++;
    while (length && t - samples[(next - length + count) % count].t >= lifetime)
      length--;
    if (
      grounded &&
      (!length ||
        touchdown ||
        (t - prev.t > 0.045 && Math.hypot(sx - prev.x, sz - prev.z) > 0.22))
    )
      stamp(sx, sz, dx, dz, t, pace, lean);
    lastT = t;
    wet = grounded;
    let row = 0,
      written = 0,
      previousSegment = -1;
    // Render from oldest stamp to current board so the near end stays attached.
    const tipMoved =
      grounded &&
      Math.abs(sx - samples[(next + count - 1) % count].x) +
        Math.abs(sz - samples[(next + count - 1) % count].z) >
        0.001;
    for (let j = 0; j < length + Number(tipMoved); j++) {
      const tip = j === length;
      const p = samples[(next - length + j + count) % count],
        age = tip ? 0 : t - p.t;
      if (age >= lifetime) continue;
      const section = tip ? segment : p.segment;
      const load = tip ? lean : p.lean,
        momentum = tip ? pace : p.pace;
      for (let lane = 0; lane < 4; lane++) {
        const side = lane < 2 ? -1 : 1,
          edge = lane % 2 === 0 ? -1 : 1;
        const pressure = 1 - side * load * 0.57;
        const spread = 0.22 + age * (0.28 + momentum * 0.79) * pressure;
        const width = (0.055 + age * (0.075 + momentum * 0.18)) * pressure;
        const offset = side * (spread + edge * width),
          k = row * 4 + lane;
        pos.setXYZ(
          k,
          (tip ? sx : p.x) + (tip ? dz : p.dz) * offset,
          0,
          (tip ? sz : p.z) - (tip ? dx : p.dx) * offset,
        );
        const opacity = Math.min(1, (0.21 + momentum * 0.66) * pressure);
        detail.setXYZ(
          k,
          tip ? t : p.t,
          edge,
          (1 - age / lifetime) ** 1.3 * opacity,
        );
      }
      if (row && section === previousSegment) {
        for (const lane of [0, 2]) {
          const a = (row - 1) * 4 + lane,
            b = a + 4;
          indices[written++] = a;
          indices[written++] = b;
          indices[written++] = a + 1;
          indices[written++] = a + 1;
          indices[written++] = b;
          indices[written++] = b + 1;
        }
      }
      previousSegment = section;
      row++;
    }
    pos.needsUpdate = detail.needsUpdate = index.needsUpdate = true;
    geometry.setDrawRange(0, written);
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
    // Use the map's seeded outline at every tide line rather than stacking
    // circular cylinders. Fit the highest-water outline inside the existing
    // gameplay collision circle so a rideable wave never crosses dry land.
    const outline = i.points.filter((_, n) => n % 2 === 0);
    const maxRadius = Math.max(...outline.map(([u, v]) => Math.hypot(u, v)));
    const look = rand();
    const basalt = !snow && look > 0.62;
    const bands = [
      {
        radius: 1.0,
        y: -3.3,
        color: snow ? 0x516b75 : basalt ? 0x534f4a : 0xa18863,
      },
      {
        radius: 0.99,
        y: -0.15,
        color: snow ? 0x8ca5a8 : basalt ? 0x887461 : 0xcbb787,
      },
      {
        radius: 0.93,
        y: 0.58,
        color: snow ? 0xcadbd6 : basalt ? 0xba9168 : 0xf2d298,
      },
      {
        radius: 0.85,
        y: 1.38,
        color: snow ? 0x82959a : basalt ? 0x956f54 : 0xdfc48d,
      },
      {
        radius: 0.78,
        y: 2.44,
        color: snow ? 0xeaf1e7 : basalt ? 0x819276 : 0x8fa66c,
      },
      {
        radius: 0,
        y: 2.46,
        color: snow ? 0xe8f3ed : basalt ? 0x83946e : 0x829c66,
      },
    ];
    const coords: number[] = [],
      colors: number[] = [];
    const tint = new T.Color();
    const uneven = outline.map(() => rand());
    function vertex(index: number, band: number, shade: number) {
      const [u, v] = outline[index],
        row = bands[band];
      const elevation =
        band > 0 && band < bands.length - 2 ? (uneven[index] - 0.5) * 0.54 : 0;
      coords.push(
        x + ((u * r) / maxRadius) * row.radius,
        row.y + elevation,
        z + ((v * r) / maxRadius) * row.radius,
      );
      tint.set(row.color).multiplyScalar(shade);
      colors.push(tint.r, tint.g, tint.b);
    }
    for (let j = 0; j < outline.length; j++) {
      const k = (j + 1) % outline.length;
      for (let band = 0; band < bands.length - 1; band++) {
        const shade = 0.94 + 0.08 * uneven[j];
        vertex(j, band, shade);
        vertex(j, band + 1, shade);
        vertex(k, band, shade);
        if (band < bands.length - 2) {
          vertex(j, band + 1, shade);
          vertex(k, band + 1, shade);
          vertex(k, band, shade);
        }
      }
    }
    const shore = new T.BufferGeometry();
    shore.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
    shore.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    shore.computeVertexNormals();
    shapes.push(shore);

    for (let j = 0; j < 5; j++) {
      const a = rand() * 6.28,
        dist = rand() * r * 0.45,
        h = r * (0.36 + rand() * 0.55);
      const mx = x + Math.sin(a) * dist,
        mz = z + Math.cos(a) * dist;
      shape(
        new T.ConeGeometry(1, 1, 7),
        snow ? 0x718692 : basalt ? 0x786a60 : 0x598370,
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
    // Cluster foliage with gaps for a landing beach. Each biome reads at
    // silhouette scale: glacial pines, coastal scrub, or flat-crowned trees.
    for (let j = 0; j < 19; j++) {
      const a = rand() * Math.PI * 2;
      const dist = (0.28 + rand() * 0.3) * r,
        h = 1.5 + rand() * 2.7;
      const tx = x + Math.sin(a) * dist,
        tz = z + Math.cos(a) * dist;
      if (snow || basalt) {
        const needle = snow ? 0x456967 : 0x45694f;
        shape(
          new T.ConeGeometry(1, 1, 6),
          needle,
          tx,
          2.45 + h * 0.44,
          tz,
          h * 0.33,
          h * 0.87,
          h * 0.36,
          a,
        );
        shape(
          new T.ConeGeometry(1, 1, 6),
          snow ? 0xe2eeeb : 0x668460,
          tx,
          2.45 + h * 0.78,
          tz,
          h * 0.22,
          h * 0.56,
          h * 0.24,
          a,
        );
      } else {
        shape(
          new T.CylinderGeometry(0.66, 1, 1, 5),
          0x76634c,
          tx,
          2.45 + h * 0.31,
          tz,
          0.13,
          h * 0.62,
          0.15,
          a,
        );
        shape(
          new T.IcosahedronGeometry(1, 0),
          j % 3 ? 0x447854 : 0x74975c,
          tx,
          2.45 + h * 0.67,
          tz,
          h * 0.42,
          h * 0.29,
          h * 0.46,
          a,
        );
      }
    }
    // An open-pile wooden lookout stays on the landward side of the
    // collision ring; the amber striped offshore marker remains the target.
    const dockZ = z + r + 4;
    const span = Math.min(6, r * 0.4),
      inland = z + r * 0.94 - span / 2;
    shape(new T.BoxGeometry(), 0x967856, x, 2.18, inland, 2.8, 0.26, span);
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        shape(
          new T.CylinderGeometry(0.11, 0.14, 1, 6),
          0x664e3b,
          x + side * 1.12,
          0.05,
          inland + end * span * 0.35,
          1,
          4.6,
          1,
        );
      }
    shape(
      new T.CylinderGeometry(0.48, 0.73, 1.4, 10),
      0xe56c35,
      x,
      0.43,
      dockZ,
      1,
      1,
      1,
    );
    shape(
      new T.CylinderGeometry(0.46, 0.49, 0.42, 10),
      0xffebc9,
      x,
      1.34,
      dockZ,
      1,
      1,
      1,
    );
    shape(
      new T.CylinderGeometry(0.18, 0.44, 0.88, 10),
      0xf38a36,
      x,
      1.99,
      dockZ,
      1,
      1,
      1,
    );
    shape(
      new T.CylinderGeometry(0.052, 0.075, 1.7, 6),
      0x493f39,
      x,
      3.14,
      dockZ,
      1,
      1,
      1,
    );
    shape(new T.SphereGeometry(0.19, 8, 5), 0xffedb0, x, 3.98, dockZ, 1, 1, 1);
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
