import * as T from "three";
import type { Island } from "../layout";
import { waveCode } from "./waveShader";
import { waterLight } from "./waterLight";

export const riderScale = 0.32;
const windowSize = 40,
  pixels = 256;
export function ridingWater(islands: Island[]) {
  // A local depth mask is drawn from the exact atlas shorelines. Share its
  // bilinear samples with the board so both settle onto the same beach.
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = pixels;
  const brush = stamp.getContext("2d", { willReadFrequently: true })!;
  const tex = new T.CanvasTexture(stamp);
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  let ox = Infinity,
    oz = Infinity,
    mask = new Uint8ClampedArray(pixels * pixels * 4);
  const bounds = new T.Vector2(),
    rider = new T.Vector4();
  const geometry = new T.PlaneGeometry(2, 2, 128, 128);
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes.position;
  function spacing(n: number) {
    const v = Math.abs(n);
    return (
      Math.sign(n) *
      (v < 0.9 ? v * 14 : 12.6 + Math.pow((v - 0.9) * 10, 3) * 1600)
    );
  }
  for (let j = 0; j < pos.count; j++)
    pos.setXYZ(j, spacing(pos.getX(j)), 0, spacing(pos.getZ(j)));
  const material = new T.ShaderMaterial({
    uniforms: {
      depthMask: { value: tex },
      origin: { value: bounds },
      rider: { value: rider },
      t: { value: 0 },
      night: { value: 0 },
      warm: { value: 0 },
    },
    vertexShader: `
      uniform sampler2D depthMask; uniform vec2 origin; uniform float t;varying vec3 world;
      varying float wet,phase;varying vec2 tilt;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;vec2 p0=world.xz/${riderScale};
        float h=0.;vec2 slope=vec2(0.);${waveCode}
        wet=texture2D(depthMask,(world.xz-origin)/${windowSize.toFixed(1)}+.5).r;
        float nearRide=1.-smoothstep(9.,12.,max(abs(position.x),abs(position.z)));
        world.y=h*.145*wet*nearRide;tilt=slope*.453*wet*nearRide;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
    `,
    fragmentShader: `
      uniform vec4 rider;uniform float t,night,warm;varying vec3 world;varying vec2 tilt;
      varying float wet,phase;${waterLight}
      void main(){
        vec3 at=world/${riderScale};at.y=world.y/.145;
        vec3 c=waterLight(at,tilt,phase,length(fwidth(at.xz)));
        float shallows=(1.-wet);c=mix(c,vec3(.095,.61,.61),shallows*.79);
        vec2 d=world.xz-rider.xy,dir=vec2(sin(rider.z),cos(rider.z));
        vec2 b=vec2(dot(d,dir),dot(d,vec2(dir.y,-dir.x)));
        c*=1.-.39*rider.w*exp(-dot(b/vec2(.47,.135),b/vec2(.47,.135)));
        float tail=-b.x;
        float fan=exp(-27.*abs(abs(b.y)-(.05+.17*tail)));
        c=mix(c,vec3(.80,.94,.90),rider.w*fan*smoothstep(.24,.48,tail)*(1.-smoothstep(.48,1.9,tail))*(.26+.5*noise(world.xz*14.+t)));
        c=mix(c,c*vec3(1.12,.77,.61),warm*.65);
        c=mix(c,c*vec3(.12,.17,.36),night*.89);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = "Atlas coastal water";
  mesh.frustumCulled = false;
  function prepare(x: number, z: number) {
    if (Math.abs(x - ox) < 6 && Math.abs(z - oz) < 6) return;
    ox = Math.round(x / 6) * 6;
    oz = Math.round(z / 6) * 6;
    bounds.set(ox, oz);
    const scale = pixels / windowSize;
    brush.fillStyle = "white";
    brush.fillRect(0, 0, pixels, pixels);
    brush.fillStyle = "black";
    brush.strokeStyle = "black";
    brush.shadowColor = "black";
    brush.shadowBlur = 13;
    brush.lineWidth = 3;
    for (const island of islands) {
      if (
        Math.abs(island.x - ox) > island.outer + 22 ||
        Math.abs(island.z - oz) > island.outer + 22
      )
        continue;
      brush.beginPath();
      island.points.forEach(([a, b], j) => {
        const u = (island.x + a - ox) * scale + pixels / 2,
          v = (island.z + b - oz) * scale + pixels / 2;
        if (j) brush.lineTo(u, v);
        else brush.moveTo(u, v);
      });
      brush.closePath();
      brush.fill();
      brush.stroke();
    }
    brush.shadowBlur = 0;
    mask.set(brush.getImageData(0, 0, pixels, pixels).data);
    tex.needsUpdate = true;
  }
  return {
    mesh,
    material,
    update(
      x: number,
      z: number,
      time: number,
      heading: number,
      contact: number,
    ) {
      prepare(x, z);
      const cell = 28 / 128;
      mesh.position.set(
        Math.round(x / cell) * cell,
        0,
        Math.round(z / cell) * cell,
      );
      material.uniforms.t.value = time;
      rider.set(x, z, heading, contact);
      const u = ((x - ox) * pixels) / windowSize + pixels / 2 - 0.5,
        v = ((z - oz) * pixels) / windowSize + pixels / 2 - 0.5;
      const i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      const sample = (col: number, row: number) =>
        mask[4 * (col + pixels * row)] / 255;
      return (
        (1 - b) * ((1 - a) * sample(i, j) + a * sample(i + 1, j)) +
        b * ((1 - a) * sample(i, j + 1) + a * sample(i + 1, j + 1))
      );
    },
  };
}
