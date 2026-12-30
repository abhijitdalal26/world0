import * as T from "three";
import { nozzle } from "./tides";

// Sweep a half ellipse along the channel, joining its weathered outside
// and wet inside at the mouths. Vertices on each seam are shared.
export function vault(
  start: number,
  length: number,
  cave: boolean,
  seed: number,
) {
  const points: number[] = [],
    colors: number[] = [],
    index: number[] = [];
  const slices = Math.ceil(length * 2.4),
    steps = 32,
    stride = steps + 1,
    layer = (slices + 1) * stride;
  const c = new T.Color(),
    salt = new T.Color(0x193f47),
    green = new T.Color(0x608849);
  function quad(a: number, b: number, c: number, d: number) {
    index.push(a, b, c, c, b, d);
  }
  for (let face = 0; face < 2; face++)
    for (let i = 0; i <= slices; i++) {
      const u = i / slices;
      for (let j = 0; j <= steps; j++) {
        const a = (j * Math.PI) / steps;
        const chip =
          0.11 * Math.sin(j * 31 + i * 13 + seed) +
          0.09 * Math.sin(7 * a + u * 14);
        const ridge = 0.16 * Math.cos(6 * a + seed + u * 5) + chip;
        const crown = Math.sin(a);
        const rx = (cave ? 2.94 : 3.27) + face * (cave ? 2.9 : 1.55) + ridge;
        const ry = (cave ? 4.6 : 5.45) + face * (cave ? 2.8 : 1.27) + ridge;
        const y =
          -1.28 +
          ry * crown +
          0.29 * Math.sin(3 * a + u * 4 + seed) +
          face * 0.45 * Math.cos(7 * a + seed);
        const x = rx * Math.cos(a) + 0.32 * Math.sin(seed + 4 * u);
        const z = start + u * length + 0.24 * Math.sin(7 * a + seed) + chip;
        points.push(x, y, z);
        const sun = face ? 1 : 1 - 0.69 * Math.min(1, 4 * u * (1 - u));
        c.setHex(
          cave
            ? face
              ? 0x63737b
              : 0x407280
            : seed === 1
              ? 0xd79c65
              : 0xd6b784,
        );
        c.lerp(salt, 1 - T.MathUtils.smoothstep(y, -0.12, 0.87));
        if (face) c.lerp(green, T.MathUtils.smoothstep(y + ridge, 4.1, 5.4));
        c.multiplyScalar(
          sun * (0.79 + chip + 0.12 * Math.sin(y * 12 + seed + x)),
        );
        colors.push(c.r, c.g, c.b);
        const k = points.length / 3 - 1;
        if (i && j) quad(k - stride - 1, k - 1, k - stride, k);
        if (face && j && (i === 0 || i === slices))
          quad(k - layer - 1, k - 1, k - layer, k);
      }
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  const solid = geo.toNonIndexed();
  solid.computeVertexNormals();
  return solid;
}

// A pair of breathing side vents frames the open launch lane. Ballistic
// droplets share one draw call with the denser centre spray.
export function spouts() {
  const geo = new T.BufferGeometry();
  const data = [];
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 260; k++)
        data.push((j - 1) * 2.48, k / 260, nozzle[i], i, j, k * 2.39996);
  const attr = new T.InterleavedBuffer(new Float32Array(data), 6);
  geo.setAttribute("position", new T.InterleavedBufferAttribute(attr, 3, 0));
  geo.setAttribute("seed", new T.InterleavedBufferAttribute(attr, 3, 3));
  const uniforms = {
    time: { value: 0 },
    burst: { value: -1 },
    age: { value: 10 },
    moon: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `uniform float time,age,burst;
 attribute vec3 seed;
 varying float alpha;
 void main(){
   float phase=fract(position.y*17.+time*1.82);
   float pulse=smoothstep(-.78,.94,sin(1.96*time+seed.x*2.+seed.y*1.28));
   bool centre=seed.y==1.;
   float kick=abs(seed.x-burst)<.1?1.-smoothstep(.12,.85,age):0.;
   float strength=centre?kick:.29+.71*pulse;
   float reach=centre?2.85:4.45;
   float radius=(.13+.62*phase)*(.35+.65*fract(seed.z*.79));
   vec3 p=vec3(position.x+cos(seed.z)*radius+.29*phase*phase,
   .42+reach*strength*4.*phase*(1.-phase)*(.48+.52*position.y),position.z+sin(seed.z)*radius);
   vec4 v=modelViewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp((56.+72.*phase)/max(.4,-v.z),1.,48.);
   alpha=sqrt(strength)*(1.-phase*.66)*smoothstep(.5,1.65,-v.z);
 }`,
    fragmentShader: `uniform float moon;varying float alpha;
 void main(){vec2 d=gl_PointCoord-.5;
 gl_FragColor=vec4(vec3(.72,.97,1.)*(1.-.74*moon),alpha*max(0.,1.-4.*dot(d,d)));
 #include <colorspace_fragment>
 }`,
  });
  const spray = new T.Points(geo, mat);
  spray.frustumCulled = false;
  spray.renderOrder = 5;
  return spray;
}
