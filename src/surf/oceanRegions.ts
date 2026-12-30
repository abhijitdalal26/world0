import { wildCoasts } from "./wildCoasts";
import { tideSites } from "./tides";
import {
  monster,
  stuntSites,
  lips,
  skyRing,
  twinRing,
  rebound,
  secondLip,
  foamLine,
  ridgeZ,
  ridgeCenter,
} from "./stuntRuns";
// Fixed atlas coordinates. The southbound runs have 40 units of clear water.
function region(id: string, name: string, tag: string, x: number, z: number) {
  return { id, name, tag, x, z, heading: 0 };
}
export const windBay = region("wind-bay", "Wind Bay", "Kitesurf", 98, -125);
export const giants = region(
  "giant-coast",
  "Giant Coast",
  "Big waves",
  -122,
  -135,
);
export const oceanRegions = [
  windBay,
  giants,
  region("ember", "Ember Head", "Volcanic coast", -177, -221),
  region("lagoon", "Glass Lagoon", "Coral shallows", 108, -307),
  region("karst", "Emerald Passage", "Sea stacks", 18, -230),
  region("glow", "Firefly Bay", "Night glow", -240, -392),
  region("kelp", "Otter Sound", "Kelp forest", -27, -440),
  region("hull", "Mariner Reef", "Shipwreck", 133, -450),
  region("arch", "Cathedral Cape", "Stone bridge", -180, -478),
  ...tideSites,
  ...wildCoasts,
];

// Local takeoff shelves roll back and forth across a small part of the run.
// The surface sampler, mesh and normal all use board-length derivatives.
const shelves = stuntSites
  .filter((p) => p.kind === "neon" || p.kind === "plane" || p.kind === "lava")
  .map((p) => ({
    x: p.x,
    z: p.z + lips[p.kind] + 0.74,
    amplitude: p.kind === "lava" ? 4.3 : p.kind === "neon" ? 3.65 : 3.2,
  }));
const ringShelf = {
  x: skyRing.x,
  z: skyRing.z + lips.ring + 0.35,
  amplitude: 4.8,
};
const foamShelves = [
  ringShelf,
  { x: twinRing.x, z: twinRing.z + lips.twin + 0.35, amplitude: 4.85 },
  { x: rebound.x, z: rebound.z + lips.rebound + 0.35, amplitude: 3.65 },
  { x: rebound.x, z: rebound.z + secondLip + 0.35, amplitude: 5.35 },
];
shelves.push(...foamShelves);
function shelfWave(x: number, z: number, t: number) {
  const b = z - foamLine.z - ridgeZ;
  if (Math.abs(b) < 10 && Math.abs(x - foamLine.x) < 4) {
    const d = x - foamLine.x - ridgeCenter(z - foamLine.z, t);
    const w = 1 - (d * d) / 9 - (b * b) / 100;
    if (w <= 0) return;
    const slope = 0.52 * Math.cos(0.76 * t + 0.37 * b);
    const q = -4 * 6.2 * w;
    return {
      height: 6.2 * w * w,
      dx: (0.32 * q * d) / 9,
      dz: 0.32 * q * (b / 100 - (0.37 * slope * d) / 9),
      rate: (-0.76 * slope * q * d) / 9,
    };
  }
  for (const site of shelves) {
    const a = x - site.x,
      b = z - site.z;
    if (Math.abs(a) > 6 || Math.abs(b) > 4) continue;
    const phase = 1.21 * t + 0.52 * a;
    const d = b - 0.39 * Math.sin(phase) - 0.026 * a * a;
    const w = 1 - (a * a) / 36 - (d * d) / 6.76;
    if (w <= 0) return;
    const h = site.amplitude * w * w * w;
    const edge = -6 * site.amplitude * w * w;
    const dz = (edge * d) / 6.76;
    return {
      height: h,
      dx:
        0.32 *
        ((edge * a) / 36 - dz * (0.39 * 0.52 * Math.cos(phase) + 0.052 * a)),
      dz: 0.32 * dz,
      rate: -0.39 * 1.21 * Math.cos(phase) * dz,
    };
  }
}
const shelfVertex = shelves
  .map(
    (s) => `{
 vec2 c=world.xz-vec2(${s.x.toFixed(2)},${s.z.toFixed(2)});
 if(abs(c.x)<6. && abs(c.y)<4.){
   float ph=1.21*t+.52*c.x;
   float d=c.y-.39*sin(ph)-.026*c.x*c.x;
   float w=max(0.,1.-c.x*c.x/36.-d*d/6.76);
   float edge=-6.*${s.amplitude}*w*w;
   h+=${s.amplitude}*w*w*w;
   slope+=.32*edge*vec2(c.x/36.-d/6.76*(.39*.52*cos(ph)+.052*c.x),d/6.76);
 }
}`,
  )
  .join("\n");
// A moving ridge with a compact envelope, narrower at the peak. Frequencies
// differ so the large sets change size, spacing and angle. Derivatives are
// in ride coordinates, just like surface(). Keep in sync with giantVertex.
export function giantWave(x: number, z: number, t: number) {
  const u = x * 0.32 - giants.x,
    v = z * 0.32 - giants.z - 18;
  const weight = 1 - (u * u) / 144 - (v * v) / 900;
  if (weight <= 0) {
    const a = x * 0.32 - monster.x,
      b = z * 0.32 - monster.z - 10;
    const w = 1 - (a * a) / 121 - (b * b) / 484;
    if (w <= 0) return shelfWave(0.32 * x, 0.32 * z, t);
    // A refracted crest oscillates around the launch instead of drifting
    // away between runs when the player arrives from the open sea.
    const p = 0.32 * b - 0.5 * Math.sin(0.93 * t) + 1.96 + 0.14 * a;
    const r = 0.5 + 0.5 * Math.cos(p),
      h = 30 * w * w * r ** 3;
    const g = -45 * w * w * r * r * Math.sin(p),
      e = -120 * w * r ** 3;
    return {
      height: h,
      dx: 0.32 * ((e * a) / 121 + g * 0.14),
      dz: 0.32 * ((e * b) / 484 + g * 0.32),
      rate: -0.465 * Math.cos(0.93 * t) * g,
    };
  }
  const bend = 0.27 * u + 0.71 * t;
  const phase =
    0.47 * v +
    1.18 * t +
    0.52 * Math.sin(bend) +
    0.35 * Math.sin(0.43 * t) -
    1.1;
  // Compress the leading face, leaving a longer sloping back. Preserve
  // the phase at the lip so the spray and collision peak stay together.
  const front = phase - 0.38 * (1 - Math.cos(phase));
  const ridge = 0.5 + 0.5 * Math.cos(front);
  const size = 5.6 + 2.6 * Math.cos(0.32 * t - 1.2) + 0.8 * Math.sin(0.73 * t);
  const h = size * weight * weight * ridge ** 4;
  const grad =
    -2 *
    size *
    weight *
    weight *
    ridge ** 3 *
    Math.sin(front) *
    (1 - 0.38 * Math.sin(phase));
  const edge = -4 * size * weight * ridge ** 4;
  return {
    height: h,
    dx: 0.32 * ((edge * u) / 144 + grad * 0.52 * 0.27 * Math.cos(bend)),
    dz: 0.32 * ((edge * v) / 900 + grad * 0.47),
    rate:
      (-0.832 * Math.sin(0.32 * t - 1.2) + 0.584 * Math.cos(0.73 * t)) *
        weight *
        weight *
        ridge ** 4 +
      grad *
        (1.18 +
          0.52 * 0.71 * Math.cos(bend) +
          0.35 * 0.43 * Math.cos(0.43 * t)),
  };
}
const ridgeOrigin = `vec2(${foamLine.x.toFixed(2)},${(foamLine.z + ridgeZ).toFixed(2)})`;
export const giantVertex = `
  vec2 ridge=world.xz-${ridgeOrigin};
  if(abs(ridge.x)<4. && abs(ridge.y)<10.){
    float a=.76*t+.37*ridge.y;
    float d=ridge.x-.52*sin(a);
    float w=max(0.,1.-d*d/9.-ridge.y*ridge.y/100.);
    h+=6.2*w*w;
    slope+=-.32*24.8*w*vec2(d/9.,ridge.y/100.-.37*.52*cos(a)*d/9.);
  }
  ${shelfVertex}
  vec2 wall=world.xz-vec2(${monster.x}.0,${monster.z + 10}.0);
  float envelope=1.-dot(wall,wall/vec2(121.,484.));
  if(envelope>0.){
    float a=.32*wall.y-.5*sin(.93*t)+1.96+.14*wall.x;
    float r=.5+.5*cos(a);
    h+=30.*envelope*envelope*r*r*r;
    slope+=.32*(-120.*envelope*r*r*r*wall/vec2(121.,484.)-45.*envelope*envelope*r*r*sin(a)*vec2(.14,.32));
  }
  vec2 uvG=world.xz-vec2(${giants.x}.0,${giants.z + 18}.0);
  float wt=1.-dot(uvG,uvG/vec2(144.,900.));
  if(wt>0.){
    float b=.27*uvG.x+.71*t;
    float ph=.47*uvG.y+1.18*t+.52*sin(b)+.35*sin(.43*t)-1.1;
    float warp=1.-.38*sin(ph);
    ph-=.38*(1.-cos(ph));
    float r=.5+.5*cos(ph), amp=5.6+2.6*cos(.32*t-1.2)+.8*sin(.73*t);
    h+=amp*wt*wt*r*r*r*r;
    slope+=.32*(-4.*amp*wt*r*r*r*r*uvG/vec2(144.,900.)-
      2.*warp*amp*wt*wt*r*r*r*sin(ph)*vec2(.52*.27*cos(b),.47));
  }`;
export const regionalColor = `
  // Trace the same travelling ridge as shelfWave. The thin cap breaks
  // into streaks on the approach face and tapers off at each shoulder.
  vec2 deltaRing=world.xz-vec2(${ringShelf.x.toFixed(2)},${ringShelf.z.toFixed(2)});
  if(world.z < ${(skyRing.z - 25).toFixed(2)}){
   deltaRing=world.xz-(world.x > ${((twinRing.x + rebound.x) / 2).toFixed(2)}
    ? vec2(${foamShelves[1].x.toFixed(2)},${foamShelves[1].z.toFixed(2)})
    : vec2(${rebound.x.toFixed(2)},world.z<${(rebound.z + (secondLip + lips.rebound) / 2).toFixed(2)}?${foamShelves[2].z.toFixed(2)}:${foamShelves[3].z.toFixed(2)}));
  }
  vec2 line=world.xz-${ridgeOrigin};
  if(abs(line.x)<3. && abs(line.y)<10.){
    float edge=abs(line.x-.52*sin(.76*t+.37*line.y)+.14*(grain-.5));
    float cap=(1.-smoothstep(.12,1.02,edge))*(1.-smoothstep(5.,9.,abs(line.y)));
    float foam=smoothstep(.24,.77,.44*grain+.26*ripple+.3*noise(at.xz*vec2(1.8,.62)-vec2(.4*t,.97*t)));
    c=mix(c,vec3(.88,.99,.99)*(1.-.74*night),cap*min(1.,swell)*(.34+.64*foam));
  }
  if (abs(deltaRing.x)<5. && abs(deltaRing.y)<3. && swell>.01) {
    float d=deltaRing.y-.39*sin(1.21*t+.52*deltaRing.x)-.026*deltaRing.x*deltaRing.x;
    float fringe=noise(at.xz*vec2(1.35,.65)+vec2(.8*t,-1.9*t));
    float edge=d+.18*(grain-.5)+.32*(fringe-.5);
    float cap=1.-smoothstep(.03,.27,abs(edge));
    float wash=smoothstep(-1.48,.0,edge)*(1.-smoothstep(-.1,.23,edge));
    float lace=smoothstep(.34,.72,.52*fringe+.29*ripple+.19*grain);
    float mask=(1.-smoothstep(2.,4.9,abs(deltaRing.x)))*min(1.,swell);
    c=mix(c,vec3(.055,.69,.74)*(1.-.77*night),.49*wash*mask);
    c=mix(c,vec3(.94,1.,1.)*(1.-.7*night),mask*min(.95,cap*(.23+.48*lace)+wash*lace));
  }
  if(bay.x>0.){
    float lace=.5+.5*sin(6.*world.x+sin(world.z*4.+t)+1.4*t)*sin(world.z*8.-t);
    c=mix(c,vec3(.025,.73,.62)*(.8+.2*lace),bay.x*(1.-night)*.38);
  }
  if(bay.y>0. && night>.01){
    float luminous=smoothstep(.14,.75,length(grade)+.4*max(0.,at.y));
    float glint=smoothstep(.45,.84,.6*grain+.4*ripple);
    c+=vec3(.01,.64,.98)*bay.y*night*luminous*(.16+.84*glint*glint);
  }
  if(bay.z>0.){
    float crestNoise=noise(at.xz*vec2(.8,1.45)+vec2(.48*t,1.75*t));
    float cap=smoothstep(2.8,6.6,at.y+1.35*(crestNoise-.5));
    float froth=smoothstep(.27,.72,.35*grain+.32*ripple+.33*crestNoise);
    c=mix(c,vec3(.89,.98,1.)*(1.-.76*night),cap*bay.z*(.12+.78*froth));
    float runnels=noise(at.xz*vec2(4.8,.95)+vec2(0.,t*2.8));
    float veil=smoothstep(.12,.96,grade.y)*smoothstep(.8,3.6,at.y);
    c=mix(c,vec3(.035,.63,.61)*(1.-.8*night),veil*bay.z*(.32+.18*runnels)*(1.-cap));
    float backwash=cap*smoothstep(.52,.92,.37*crestNoise+.48*runnels+.15*grain);
    c+=bay.z*(1.-.8*night)*backwash*vec3(.18,.33,.35);
  }`;
