import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
const { sin, cos, PI } = Math;
const tau = 2 * PI;

// Bake the static airframe into a draw per finish. The moving blades,
// windows and navigation lights keep their own materials.
export function airframe(group: T.Group) {
  const parts = new Map<T.Material, T.BufferGeometry[]>();
  for (const mesh of [...group.children]) {
    if (
      !(mesh instanceof T.Mesh) ||
      !(mesh.material instanceof T.MeshStandardMaterial)
    )
      continue;
    mesh.updateMatrix();
    const g = mesh.geometry.index
      ? mesh.geometry.toNonIndexed()
      : mesh.geometry;
    if (g !== mesh.geometry) mesh.geometry.dispose();
    g.applyMatrix4(mesh.matrix);
    g.deleteAttribute("uv");
    if (!parts.has(mesh.material)) parts.set(mesh.material, []);
    parts.get(mesh.material)!.push(g);
    group.remove(mesh);
  }
  for (const [mat, list] of parts) {
    const geom = mergeGeometries(list);
    group.add(new T.Mesh(geom, mat));
    for (const g of list) g.dispose();
  }
}

// Shape an elliptical wing with a thick leading edge and tapered tips.
// Colour bands wrap continuously around the airfoil.
export function airfoil() {
  const pos: number[] = [],
    rgb: number[] = [],
    indices: number[] = [];
  const color = new T.Color();
  const span = [
    -1.92, -1.89, -1.8, -1.61, -1.54, -1.46, -1.34, -1.24, -1.17, -0.42, -0.34,
    0, 0.34, 0.42, 1.17, 1.24, 1.34, 1.46, 1.54, 1.61, 1.8, 1.89, 1.92,
  ];
  for (let i = 0; i < span.length - 1; i++) {
    const d = Math.abs((span[i] + span[i + 1]) / 2);
    color.set(
      d > 1.61
        ? 0xe9321b
        : d > 1.54
          ? 0xffbc32
          : d > 1.46 || d < 0.42
            ? 0x11233c
            : d > 1.34 || (d > 1.17 && d < 1.24)
              ? 0xe53923
              : 0xfff5d8,
    );
    const first = pos.length / 3;
    for (const x of span.slice(i, i + 2)) {
      const u = Math.abs(x) / 1.92,
        w = (1 - 0.26 * u) * Math.sqrt(Math.max(0.001, 1 - u ** 16));
      for (let j = 0; j < 16; j++) {
        const a = (j * tau) / 16;
        pos.push(
          x,
          0.047 * w * sin(a) * (1 + 0.32 * cos(a)) + 0.025 * u * u,
          0.215 - 0.11 * u * u + 0.4 * w * cos(a),
        );
        rgb.push(color.r, color.g, color.b);
      }
    }
    for (let j = 0; j < 16; j++) {
      const v = first + j,
        k = first + ((j + 1) % 16);
      indices.push(v, v + 16, k, k, v + 16, k + 16);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.35,
      side: T.DoubleSide,
    }),
  );
}

export function rotorBlur(parent: T.Group, radius: number) {
  const disc = new T.Mesh(
    new T.RingGeometry(0.13 * radius, radius, 64),
    new T.MeshBasicMaterial({
      color: 0x344159,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    }),
  );
  const tips = new T.Mesh(
    new T.RingGeometry(0.955 * radius, radius, 64),
    new T.MeshBasicMaterial({
      color: 0xffcf69,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.17,
      depthWrite: false,
    }),
  );
  parent.add(disc, tips);
  return [disc, tips];
}

// Share the exact same irregular ridge field between rock and lava.
// The streams can then follow the crags without floating off the surface.
export function volcanicPeak() {
  const geo = new T.PlaneGeometry(1, 1, 144, 56),
    p = geo.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(3 * p.count), 3);
  const color = new T.Color(),
    sunlit = new T.Color(0x796061);
  function ridge(a: number, u: number) {
    return (
      0.56 * sin(11 * a + 1.3 * u) +
      0.26 * sin(27 * a - 2 * u) +
      0.18 * sin(43 * a + 7 * u) +
      0.095 * sin(51 * a + u * 24)
    );
  }
  function point(a: number, u: number, offset: number) {
    const detail = ridge(a, u);
    const d =
      0.91 + 3.95 * u + 0.37 * u * u + (0.12 + 0.54 * u) * detail + offset;
    return [
      d * cos(a),
      5.52 - 4.85 * u - 1.32 * u * u + 0.26 * detail * (1 - u),
      d * sin(a),
    ] as const;
  }
  for (let i = 0; i < p.count; i++) {
    const a = ((i % 145) * tau) / 144,
      u = Math.floor(i / 145) / 56;
    p.setXYZ(i, ...point(a, u, 0));
    const shade =
      0.48 +
      0.31 * ridge(a, u) +
      0.09 * sin(i * 127.13) +
      0.08 * cos(91 * u + 4 * sin(7 * a));
    color.set(0x201b2b).lerp(sunlit, shade);
    colors.setXYZ(i, color.r, color.g, color.b);
  }
  geo.setAttribute("color", colors);
  geo.computeVertexNormals();
  const group = new T.Group();
  group.add(
    new T.Mesh(
      geo,
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        vertexColors: true,
        flatShading: true,
        roughness: 0.96,
      }),
    ),
  );
  const clock = { value: 0 };
  const lava = new T.ShaderMaterial({
    uniforms: { clock },
    side: T.DoubleSide,
    vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock;
     void main(){
       float flow=(1.-v.y)*27.-clock*3.;
       float pulse=sin(flow+2.*sin(flow*1.7+v.x*7.));
       float dist=abs(2.*v.x-1.);
       float hot=1.-smoothstep(.04,.86,dist+.14*pulse);
       vec3 ember=mix(vec3(.19,.007,.003),vec3(1.,.055,.002),1.-smoothstep(.5,1.,dist));
       gl_FragColor=vec4(mix(ember,vec3(1.,.64+.18*pulse,.047),hot*hot),1.);
       #include <colorspace_fragment>
     }`,
  });
  const rivers = [];
  for (let i = 0; i < 10; i++) {
    const ribbon = new T.PlaneGeometry(1, 1, 6, 70);
    const pos = ribbon.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const u = Math.floor(j / 7) / 70,
        side = (j % 7) / 3 - 1;
      const a =
        0.37 + (i * tau) / 10 + 0.13 * sin(i + u * 6) + 0.035 * cos(i + u * 19);
      const spread = (0.18 + 0.05 * sin(i + u * 22)) / (1 + 3 * u);
      pos.setXYZ(j, ...point(a + side * spread, u, 0.079));
    }
    rivers.push(ribbon);
  }
  group.add(new T.Mesh(mergeGeometries(rivers), lava));
  for (const river of rivers) river.dispose();
  const vent = new T.Mesh(
    new T.CircleGeometry(1.07, 48),
    new T.MeshBasicMaterial({ color: 0xff6b0a }),
  );
  vent.rotation.x = -PI / 2;
  vent.position.y = 5.43;
  group.add(vent);
  return {
    group,
    animate(t: number) {
      clock.value = t;
    },
  };
}
// Cross sections run from the tail boom through the cabin to the windshield.
// Glazing and livery use local coordinates so they stay flush on the curved hull.
export function rescueCabin() {
  const stations = [
    [-0.92, 0.08, 0.09, 0.63],
    [-0.71, 0.3, 0.29, 0.58],
    [-0.47, 0.423, 0.38, 0.55],
    [-0.21, 0.464, 0.406, 0.541],
    [0.25, 0.46, 0.408, 0.545],
    [0.49, 0.42, 0.392, 0.539],
    [0.69, 0.335, 0.333, 0.512],
    [0.85, 0.218, 0.242, 0.466],
    [0.94, 0.094, 0.113, 0.439],
    [0.966, 0.003, 0.005, 0.425],
  ];
  const hull = new T.PlaneGeometry(1, 1, 36, stations.length - 1);
  const p = hull.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [z, w, h, y] = stations[Math.floor(i / 37)];
    const a = ((i % 37) * PI) / 18;
    const curve = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.78);
    p.setXYZ(i, w * curve(sin(a)), y + h * curve(cos(a)), z);
  }
  hull.computeVertexNormals();
  const finish = new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec3 p,n;void main(){p=position;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p,n;
    float panel(vec2 pos,vec2 size,float radius){
      vec2 d=abs(pos)-size+radius;
      return length(max(d,0.))+min(max(d.x,d.y),0.)-radius;
    }
    void main(){
      vec2 s=p.zy;
      float y=p.y+.054*p.z;
      vec3 red=vec3(.93,.066,.014),navy=vec3(.009,.023,.048),ivory=vec3(.96,.95,.84);
      vec3 paint=mix(navy,red,smoothstep(.237,.252,y));
      paint=mix(paint,ivory,1.-smoothstep(.043,.049,abs(y-.334)));
      paint=mix(paint,navy,.74*smoothstep(.856,.901,p.y));
      float door=abs(panel(s-vec2(-.098,.554),vec2(.352,.284),.051));
      paint=mix(paint,navy,.76*(1.-smoothstep(.003,.008,door)));
      float rear=panel(s-vec2(-.12,.654),vec2(.25,.141),.046);
      float front=panel(vec2(p.z+.29*(p.y-.65)-.694,p.y+.16*max(0.,p.z-.5)-.65),vec2(.412,.179),.065);
      float glass=min(rear,front);
      paint=mix(paint,navy,1.-smoothstep(.01,.022,glass));
      vec3 window=mix(vec3(.005,.023,.043),vec3(.093,.23,.29),smoothstep(-.3,.38,n.y));
      window+=vec3(.19,.29,.36)*exp(-41.*abs(n.y+.13));
      window*=.33+.67*smoothstep(.012,.025,min(abs(p.x),abs(p.z-.556)));
      paint=mix(paint,window,1.-smoothstep(-.006,.001,glass));
      paint=mix(paint,navy,1.-smoothstep(.0,.006,panel(s-vec2(.092,.462),vec2(.063,.012),.009)));
      float badge=abs(length((s-vec2(-.553,.595))*vec2(1.24,1.))-.082);
      paint=mix(paint,ivory,1.-smoothstep(.012,.019,badge));
      vec3 N=normalize(n);
      float key=max(0.,dot(N,normalize(vec3(-.5,.72,.74))));
      float rim=pow(1.-abs(N.z),3.);
      gl_FragColor=vec4(paint*(.62+.63*key)+vec3(.23,.32,.38)*rim,1.);
      #include <colorspace_fragment>
    }`,
  });
  return new T.Mesh(hull, finish);
}
