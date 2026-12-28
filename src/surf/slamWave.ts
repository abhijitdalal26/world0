import { MathUtils } from "three";
import { slamImpact } from "./slamMotion";

// The den faces west. Its mirrored strikes share the same x coordinate.
// Use the first arriving front for both collision and displacement.
const impact = slamImpact(1);
const speed = 6,
  peak = 1.4,
  front = 2.6,
  back = 3.6;
const gaps = 8,
  threshold = -0.55;
const smooth = MathUtils.smoothstep;
export function slamDistance(x: number, z: number) {
  return Math.hypot(x + impact.z, Math.abs(z) - impact.x);
}
function lane(x: number, z: number, bearing: number) {
  return Math.cos(gaps * (Math.atan2(x, z) - bearing));
}
export function slamGap(x: number, z: number, bearing: number) {
  return lane(x, z, bearing) < threshold;
}
export const flatSlam = { height: 0, heightRate: 0, dx: 0, dz: 0 };

// World-space height and derivatives of the ridge. A long trailing shoulder
// follows the steeper advancing face. The gaps keep a small surfable swell.
export function slamSurface(
  x: number,
  z: number,
  age: number,
  bearing: number,
) {
  if (age <= 0 || age >= 5.6) return flatSlam;
  const distance = slamDistance(x, z);
  const edge = distance - age * speed;
  const width = edge > 0 ? front : back;
  const u = Math.abs(edge) / width;
  if (u >= 1) return flatSlam;
  const l = lane(x, z, bearing);
  const lift = peak * (0.18 + 0.82 * smooth(l, -0.8, 0.3));
  const envelope = (t: number) =>
    smooth(t, 0, 0.32) * (1 - smooth(t, 4.85, 5.6));
  const e = envelope(age);
  const profile = 1 - u * u * (3 - 2 * u);
  const slope = ((-6 * edge * (1 - u)) / (width * width)) * lift * e;
  const heightRate =
    -speed * slope +
    profile * lift * (envelope(age + 0.001) - envelope(age - 0.001)) * 500;
  const v = MathUtils.clamp((l + 0.8) / 1.1, 0, 1);
  const angular =
    (((-peak * 0.82 * 6 * v * (1 - v)) / 1.1) *
      gaps *
      Math.sin(gaps * (Math.atan2(x, z) - bearing)) *
      profile *
      e) /
    Math.max(0.001, x * x + z * z);
  const radial = slope / Math.max(0.001, distance);
  return {
    height: profile * lift * e,
    heightRate,
    dx: radial * (x + impact.z) + angular * z,
    dz: radial * (Math.abs(z) - impact.x) * Math.sign(z) - angular * x,
  };
}

export const slamShader = `
  vec2 impactOffset(vec2 p){
    return vec2(p.x+${impact.z}, abs(p.y)-${impact.x});
  }
  float slamLane(vec2 p,float bearing){
    return cos(${gaps.toFixed(1)}*(atan(p.x,p.y)-bearing));
  }
  float slamFade(float age){
    return smoothstep(0.,.32,age)*(1.-smoothstep(4.85,5.6,age));
  }
`;

export const slamVertex = `
  if(attack.x==1. && attack.w>0. && nearRide>0.){
    vec2 p=world.xz-lair.xy;
    vec2 offset=impactOffset(p);
    float dist=length(offset);
    float edge=dist-attack.y;
    float width=edge>0.?${front}:${back};
    float u=abs(edge)/width;
    if(u<1.){
      float lift=${peak}*mix(.18,1.,smoothstep(-.8,.3,slamLane(p,attack.z)))*slamFade(attack.w)*nearRide;
      world.y+=lift*(1.-u*u*(3.-2.*u));
      vec2 radial=offset*vec2(1.,sign(p.y))/max(.001,dist);
      tilt-=radial*6.*edge*(1.-u)*lift/(width*width);
    }
  }
`;

// Teal paths are locked on the warning frame so the player can steer
// before the crest arrives. Keep them visible through the breaking foam.
export const slamFragment = `
  float dist=length(impactOffset(delta));
  float frontEdge=dist-attack.y;
  float lane=slamLane(delta,attack.z);
  float channel=1.-smoothstep(${threshold}-.06,${threshold}+.06,lane);
  float outline=1.-smoothstep(.01,.12,abs(lane-(${threshold})));
  float path=fade*smoothstep(1.,4.,d)*smoothstep(-.35,1.,frontEdge);
  c=mix(c,vec3(.015,.87,.74),path*(.21*channel+.49*outline));
  if(attack.w<0.){
    float mark=abs(dist-1.65-.45*sin(attack.w*8.));
    c=mix(c,vec3(1.,.29,.026),1.-smoothstep(.02,.16,mark));
  }else{
    float foam=1.-smoothstep(.1,1.13,abs(frontEdge+.56+.6*(grain-.5)));
    float lip=1.-smoothstep(.06,.4,abs(frontEdge+.22*(ripple-.5)));
    float energy=fade*slamFade(attack.w);
    c=mix(c,vec3(.81,.95,1.),foam*energy*(.25+.75*ripple));
    c=mix(c,mix(vec3(1.,.22,.025),vec3(.04,1.,.76),channel),lip*energy);
  }
`;
