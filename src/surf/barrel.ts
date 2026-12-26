import * as T from "three";
import { waveCode } from "./waveShader";
import { waterLight } from "./waterLight";

type Island = { x: number; z: number; r: number };
const length = 65;

// Find a clear line long enough for the approach, curl and open exit.
export function barrelSite(islands: Island[]) {
  const home = islands[0];
  let bestClearance = -Infinity,
    result = { x: 0, z: 0, angle: 0 };
  for (let i = 0; i < 48; i++) {
    const angle = (i * Math.PI) / 24,
      s = Math.sin(angle),
      c = Math.cos(angle);
    const x = home.x + s * (home.r + 25),
      z = home.z + c * (home.r + 25);
    let clearance = Infinity;
    for (const island of islands) {
      const along = T.MathUtils.clamp(
        (island.x - x) * s + (island.z - z) * c,
        -10,
        length + 12,
      );
      clearance = Math.min(
        clearance,
        Math.hypot(x + s * along - island.x, z + c * along - island.z) -
          island.r,
      );
    }
    if (clearance > bestClearance) {
      bestClearance = clearance;
      result = { x, z, angle };
    }
  }
  return result;
}

export function createBarrel(scene: T.Scene, islands: Island[]) {
  const site = barrelSite(islands),
    s = Math.sin(site.angle),
    c = Math.cos(site.angle);
  const geom = new T.PlaneGeometry(1, 1, 96, 40);
  const time = { value: 0 };
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { t: time },
    vertexShader: `
    uniform float t;varying vec2 sheet;varying vec3 world;varying float section;
    varying vec4 seaSample;
    vec2 bezier(vec2 a,vec2 b,vec2 c,vec2 d,float q){
      float v=1.-q;return v*v*v*a+3.*v*v*q*b+3.*v*q*q*c+q*q*q*d;
    }
    void main(){
      float along=uv.x*${length.toFixed(1)};
      float envelope=smoothstep(0.,12.,along)*(1.-smoothstep(52.,65.,along));
      float peel=envelope*(.95+.05*sin(along*.24-t*1.6));
      // The outer face rolls into the inner lip. Fold the same surface
      // back over itself so there is a genuinely open cavity underneath.
      float u=uv.y;vec2 profile;
      if(u<.51){
        profile=bezier(vec2(-12.,-.4),vec2(-7.,.1),vec2(-1.5,7.95),vec2(2.4,2.6),u/.51);
      }else if(u<.62){
        profile=bezier(vec2(2.4,2.6),vec2(3.,1.87),vec2(2.72,1.28),vec2(2.43,2.05),(u-.51)/.11);
      }else{
        profile=bezier(vec2(2.43,2.05),vec2(1.6,5.65),vec2(-3.8,4.65),vec2(-3.05,-.35),(u-.62)/.38);
      }
      float side=profile.x-5.4*(1.-peel);
      float height=profile.y*peel;
      float bend=.52*sin(along*.094-t*.68);
      side+=bend;
      world=(modelMatrix*vec4(side,0.,along,1.)).xyz;
      vec2 p0=world.xz;float h=0.,phase=0.;vec2 slope=vec2(0.);${waveCode}
      float relief=height-.11;
      world.y=h+relief;
      seaSample=vec4(slope,phase,relief);
      section=u;sheet=vec2(along,u);gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader: `
    uniform float t;varying vec2 sheet;varying vec3 world;varying float section;
    varying vec4 seaSample;
    ${waterLight}
    void main(){
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      vec3 eye=normalize(cameraPosition-world);
      float edge=pow(1.-abs(dot(eye,normal)),2.);
      float comb=sin(sheet.x*.49-t*.74+sin(sheet.x*.21)*1.8);
      float filament=sin(sheet.x*1.8+sheet.y*25.-t*2.+sin(sheet.x*.63-t)*2.);
      float ripple=sin(sheet.y*69.-t*4.+filament*1.9);
      vec3 base=mix(vec3(.008,.14,.20),vec3(.036,.45,.45),smoothstep(.28,.82,section));
      base+=vec3(.012,.037,.038)*(ripple*.55+filament*.45);
      base=mix(base,vec3(.35,.69,.70),edge*.47);
      float lip=1.-smoothstep(.023,.075,abs(section-.577+.008*filament+.005*ripple));
      float veil=(1.-smoothstep(.05,.17,abs(section-.57)))*smoothstep(.28,.83,filament*.52+ripple*.28+comb*.2);
      lip=max(lip*.92,veil*.68);
      base=mix(base,vec3(.79,.93,.90),lip);
      // Reuse the moving sea's light right at contact, retaining the deep
      // cyan tube above it. Compute derivatives before the per-pixel branch.
      float footprint=max(length(dFdx(world.xz)),length(dFdy(world.xz)));
      float rise=smoothstep(.06,1.35,seaSample.w);
      if(rise<1.){
        vec3 surfacePoint=world-vec3(0.,seaSample.w,0.);
        base=mix(waterLight(surfacePoint,seaSample.xy,seaSample.z,footprint),base,rise);
      }
      base=mix(base,vec3(.74,.865,.88),smoothstep(85.,220.,distance(cameraPosition,world)));
      gl_FragColor=vec4(base,1.);
      #include <colorspace_fragment>
    }`,
  });
  const mesh = new T.Mesh(geom, mat);
  mesh.position.set(site.x, 0, site.z);
  mesh.rotation.y = site.angle;
  geom.boundingSphere = new T.Sphere(
    new T.Vector3(-4, 2, length / 2),
    length / 2 + 14,
  );
  scene.add(mesh);
  return {
    site,
    update(t: number) {
      time.value = t;
    },
    approach: { x: site.x - 7 * s, z: site.z - 7 * c },
    sample(x: number, z: number, t: number) {
      const dx = x - site.x,
        dz = z - site.z;
      const along = dx * s + dz * c;
      const side = dx * c - dz * s - 0.52 * Math.sin(along * 0.094 - t * 0.68);
      const envelope =
        T.MathUtils.smoothstep(along, 6, 16) *
        (1 - T.MathUtils.smoothstep(along, 49, 59));
      const cover =
        envelope *
        T.MathUtils.smoothstep(side, -2.7, -1.6) *
        (1 - T.MathUtils.smoothstep(side, 1.25, 2.25));
      return { along, side, cover };
    },
  };
}
