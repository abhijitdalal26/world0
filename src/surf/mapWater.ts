import * as T from "three";
import { railWake } from "./coast";
import { createSpray } from "./spray";
import { boardYaw, surface, type Ride } from "./ride";
import type { Island } from "../layout";
import { waveCode } from "./waveShader";
import { waterLight } from "./waterLight";

export const riderScale = 0.32;
export const swellHeight = 0.2;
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
      haze: { value: new T.Color(0xc6eaf4) },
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
        wet=mix(1.,wet,nearRide);
        world.y=h*${swellHeight}*wet*nearRide;tilt=slope*${swellHeight / riderScale}*wet*nearRide;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
    `,
    fragmentShader: `
      uniform vec3 haze;uniform vec4 rider;uniform float t,night,warm;varying vec3 world;varying vec2 tilt;
      varying float wet,phase;${waterLight}
      void main(){
        vec3 at=world/${riderScale};at.y=world.y/${swellHeight};
        vec3 c=waterLight(at,tilt,phase,length(fwidth(at.xz)),normalize(cameraPosition-world));
        // Wind streaks and small broken reflections make speed readable
        // even in the smooth trough between two foam lines.
        float grain=noise(at.xz*vec2(2.4,5.2)+vec2(t*.42,t*.86));
        float ripple=noise(at.xz*vec2(1.3,6.4)+vec2(grain,t*.83));
        float nearby=1.-smoothstep(4.,13.,distance(cameraPosition,world));
        c*=mix(vec3(1.),vec3(.56,.94,1.13),nearby*(1.-smoothstep(.45,.82,c.r)));
        c+=nearby*(.045*(grain-.5)+.18*smoothstep(.72,.93,ripple))*vec3(.6,.97,1.);
        float shallows=(1.-wet);c=mix(c,vec3(.095,.61,.61),shallows*.79);
        vec2 d=world.xz-rider.xy,dir=vec2(sin(rider.z),cos(rider.z));
        vec2 b=vec2(dot(d,dir),dot(d,vec2(dir.y,-dir.x)));
        c*=1.-.39*rider.w*exp(-dot(b/vec2(.47,.135),b/vec2(.47,.135)));
        float aft=-b.x;
        float churn=1.-smoothstep(.02,.14,abs(abs(b.y)-(.077+aft*.145)));
        c=mix(c,vec3(.82,.98,.96),rider.w*churn*(.14+.8*grain)*smoothstep(.08,.31,aft)*(1.-smoothstep(.32,.66,aft)));
        float lace=noise(at.xz*vec2(3.,4.)+t*.6);
        float swash=abs(wet-.17-.055*sin(t*2.+lace*5.));
        c=mix(c,vec3(.81,.98,.93),(1.-smoothstep(.01,.11,swash))*(.27+.62*lace));
        c=mix(c,c*vec3(1.12,.77,.61),warm*.65);
        c=mix(c,c*vec3(.12,.17,.36),night*.89);
        c=mix(c,haze,smoothstep(8.,34.,distance(cameraPosition,world)));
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
  // The board, spray and wake all sample the same softened shoreline.
  function depthAt(x: number, z: number) {
    if (Math.abs(x - ox) > 19 || Math.abs(z - oz) > 19) return 1;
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
  }
  const group = new T.Group(),
    effects = new T.Group();
  group.add(mesh, effects);
  effects.scale.set(riderScale, swellHeight, riderScale);
  const depth = (x: number, z: number) =>
    depthAt(x * riderScale, z * riderScale);
  const wake = railWake(effects, material.uniforms.t, depth);
  const spray = createSpray(effects, Math.random, depth, riderScale);
  return {
    group,
    material,
    depthAt,
    // Physics runs in board lengths. Convert the same displaced water
    // used by the shader into those units for wave drive and takeoff.
    sample(x: number, z: number, t: number) {
      prepare(x * riderScale, z * riderScale);
      const w = surface(x, z, t),
        wet = depth(x, z),
        scale = (wet * swellHeight) / riderScale;
      w.height *= scale;
      w.heightRate *= scale;
      w.dx *= scale;
      w.dz *= scale;
      w.crest *= wet;
      w.faceDrive *= wet;
      return w;
    },
    heightAt(x: number, z: number) {
      const distance = Math.max(
        Math.abs(x - mesh.position.x),
        Math.abs(z - mesh.position.z),
      );
      if (distance >= 12) return 0;
      const near = 1 - T.MathUtils.smoothstep(distance, 9, 12);
      const wet = T.MathUtils.lerp(1, depthAt(x, z), near);
      return (
        surface(x / riderScale, z / riderScale, material.uniforms.t.value)
          .height *
        swellHeight *
        wet *
        near
      );
    },
    dispose: () => tex.dispose(),
    reset: spray.clear,
    update(ride: Ride, land: boolean, dt: number, impact: number) {
      const x = ride.x * riderScale,
        z = ride.z * riderScale;
      prepare(x, z);
      const cell = 28 / 128;
      mesh.position.set(
        Math.round(x / cell) * cell,
        0,
        Math.round(z / cell) * cell,
      );
      material.uniforms.t.value = ride.elapsed;
      rider.set(x, z, boardYaw(ride), land ? 0 : 1 / (1 + ride.air * 3));
      wake(
        ride.x,
        ride.z,
        ride.elapsed,
        ride.heading,
        ride.air,
        ride.speed,
        ride.lean,
        land ? 1 : ride.recovery,
      );
      if (land) spray.clear();
      else spray.update(ride, dt, impact);
      return depthAt(x, z);
    },
  };
}
