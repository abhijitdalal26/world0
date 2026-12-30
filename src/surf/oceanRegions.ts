import { monster } from "./stuntRuns";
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
];

// A moving ridge with a compact envelope, narrower at the peak. Frequencies
// differ so the large sets change size, spacing and angle. Derivatives are
// in ride coordinates, just like surface(). Keep in sync with giantVertex.
export function giantWave(x: number, z: number, t: number) {
  const u = x * 0.32 - giants.x,
    v = z * 0.32 - giants.z - 18;
  const weight = 1 - (u * u) / 144 - (v * v) / 900;
  if (weight <= 0) {
    const a = x * 0.32 - monster.x,
      b = z * 0.32 - monster.z - 8;
    const w = 1 - (a * a) / 121 - (b * b) / 484;
    if (w <= 0) return;
    // Southbound drop: travel down the leading face of a rolling ridge.
    const p = 0.32 * b - 0.53 * t + 2.44 + 0.14 * a;
    const r = 0.5 + 0.5 * Math.cos(p),
      h = 18 * w * w * r ** 3;
    const g = -27 * w * w * r * r * Math.sin(p),
      e = -72 * w * r ** 3;
    return {
      height: h,
      dx: 0.32 * ((e * a) / 121 + g * 0.14),
      dz: 0.32 * ((e * b) / 484 + g * 0.32),
      rate: -0.53 * g,
    };
  }
  const bend = 0.27 * u + 0.71 * t;
  const phase =
    0.47 * v +
    1.18 * t +
    0.52 * Math.sin(bend) +
    0.35 * Math.sin(0.43 * t) -
    1.1;
  const ridge = 0.5 + 0.5 * Math.cos(phase);
  const size = 5.6 + 2.6 * Math.cos(0.32 * t - 1.2) + 0.8 * Math.sin(0.73 * t);
  const h = size * weight * weight * ridge ** 4;
  const grad = -2 * size * weight * weight * ridge ** 3 * Math.sin(phase);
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
export const giantVertex = `
  vec2 wall=world.xz-vec2(${monster.x}.0,${monster.z + 8}.0);
  float envelope=1.-dot(wall,wall/vec2(121.,484.));
  if(envelope>0.){
    float a=.32*wall.y-.53*t+2.44+.14*wall.x;
    float r=.5+.5*cos(a);
    h+=18.*envelope*envelope*r*r*r;
    slope+=.32*(-72.*envelope*r*r*r*wall/vec2(121.,484.)-27.*envelope*envelope*r*r*sin(a)*vec2(.14,.32));
  }
  vec2 uvG=world.xz-vec2(${giants.x}.0,${giants.z + 18}.0);
  float wt=1.-dot(uvG,uvG/vec2(144.,900.));
  if(wt>0.){
    float b=.27*uvG.x+.71*t;
    float ph=.47*uvG.y+1.18*t+.52*sin(b)+.35*sin(.43*t)-1.1;
    float r=.5+.5*cos(ph), amp=5.6+2.6*cos(.32*t-1.2)+.8*sin(.73*t);
    h+=amp*wt*wt*r*r*r*r;
    slope+=.32*(-4.*amp*wt*r*r*r*r*uvG/vec2(144.,900.)-
      2.*amp*wt*wt*r*r*r*sin(ph)*vec2(.52*.27*cos(b),.47));
  }`;
export const regionalColor = `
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
  }`;
