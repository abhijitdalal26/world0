import { insideCoast } from "./wildCoasts";
import type { Ride } from "./ride";
import { MathUtils as M } from "three";

function site(id: string, name: string, tag: string, x: number, z: number) {
  return { id, name, tag, x, z, heading: 0 };
}
export const maelstrom = site("vortex", "Siren Deep", "Whirlpool", -225, -480);
export const doors = site(
  "doors",
  "Twin Windows",
  "Double rock arch",
  -135,
  -510,
);
export const vents = site("vents", "Whale Breath", "Blowholes", 270, -300);
export const passage = site("passage", "Blue Grotto", "Sea tunnels", 225, -510);
export const tideSites = [maelstrom, doors, vents, passage];
const cx = maelstrom.x,
  cz = maelstrom.z + 16;
export function inTideLane(x: number, z: number) {
  return (
    insideCoast(x, z) ||
    tideSites.some(
      (s) =>
        Math.abs(x - s.x) < (s === maelstrom ? 14 : 7) &&
        z > s.z - 4 &&
        z < s.z + 36,
    )
  );
}
// A soft approach zone gives the lens time to adjust to each opening.
export function opening(x: number, z: number) {
  const cave = Math.abs(x - passage.x) < 6;
  const side = Math.abs(x - (cave ? passage : doors).x);
  if (side >= 6) return 0;
  const along = z - (cave ? passage : doors).z;
  const gap = cave
    ? Math.min(Math.abs(along - 12), Math.abs(along - 23)) - 4
    : Math.min(Math.abs(along - 10.3), Math.abs(along - 23.3)) - 1.3;
  return (1 - M.smoothstep(gap, 0, 5)) * (1 - M.smoothstep(side, 2.5, 6));
}
const unit = 0.32;
const smooth = M.smoothstep;
export function funnel(x: number, z: number) {
  const a = x - cx,
    b = z - cz,
    d = a * a + b * b;
  if (d >= 81) return;
  const q = 1 - d / 81,
    core = 1 / (1 + 0.24 * d);
  const height = -12 * q * q * core;
  const g = 24 * q * core * (2 / 81 + 0.24 * q * core);
  return {
    height,
    dx: a * g * unit,
    dz: b * g * unit,
    blend: 1 - 0.93 * q * q,
    bx: (0.93 * 4 * a * q * unit) / 81,
    bz: (0.93 * 4 * b * q * unit) / 81,
  };
}
const center = "vec2(" + cx + ".0," + cz + ".0)";
export const funnelVertex = `
  vec2 deltaV=world.xz-${center};
  float dv=dot(deltaV,deltaV);
  if(dv<81.){
    float q=1.-dv/81., core=1./(1.+.24*dv);
    float blend=1.-.93*q*q;
    float g=24.*q*core*(2./81.+.24*q*core);
    slope=slope*blend+.32*deltaV*(g+h*.93*4.*q/81.);
    h=h*blend-12.*q*q*core;
  }`;
export const funnelColor = `
  vec2 whirl=world.xz-${center};
  vec2 grotto=world.xz-vec2(${passage.x}.0,${passage.z}.0);
  if(abs(grotto.x)<5. && grotto.y>4. && grotto.y<31.){
    float mouth=min(abs(grotto.y-12.),abs(grotto.y-23.));
    float shade=(1.-smoothstep(3.,5.2,mouth))*(1.-smoothstep(2.6,4.5,abs(grotto.x)));
    float glint=1.-smoothstep(.015,.09,abs(.52*grain+.48*ripple-.52));
    vec3 lagoon=vec3(.003,.155,.19)+vec3(.0,.21,.24)*glint;
    c=mix(c,lagoon*(1.-.6*night),shade*.65);
  }
  vec2 vent=world.xz-vec2(${vents.x}.0,${vents.z}.0);
  if(abs(vent.x)<5. && vent.y>7. && vent.y<30.){
    float pit=length(vec2(abs(vent.x)-2.48,min(abs(vent.y-11.),abs(vent.y-26.))));
    float ring=1.-smoothstep(.05,.42,abs(pit-1.25+.3*grain+.15*sin(7.*t)));
    c=mix(c,vec3(.8,.97,1.)*(1.-.75*night),ring*(.34+.59*ripple));
  }
  float radiusV=length(whirl);
  if(radiusV<9.){
    float r=radiusV;
    float inward=1.-smoothstep(0.,8.8,r);
    float a=atan(whirl.y,whirl.x+.0001);
    float sweep=a+.88*r-1.18*t+.18*sin(2.*a+1.6*r-1.65*t)+.16*(grain-.5);
    float eddy=noise(vec2(sin(sweep),cos(sweep))*2.2+vec2(r*.69+t*.36,r*.4));
    float arm=sin(3.*sweep+3.1*eddy+.41*sin(7.*a+2.*r-2.*t));
    float broken=smoothstep(.32,.74,.42*eddy+.3*grain+.28*ripple);
    float lace=smoothstep(.78,.99,arm+.18*(ripple-.5));
    float thread=pow(.5+.5*cos(11.*sweep+4.*eddy),7.);
    float rim=1.-smoothstep(.0,.6,abs(r-6.85+.37*(eddy-.5)));
    vec3 deep=mix(vec3(.014,.42,.51),vec3(.001,.016,.065),inward);
    vec3 base=mix(c,deep*(1.-.72*night),.38+.58*inward);
    base+=vec3(.01,.23,.2)*(.5+.5*arm)*(.35+.65*eddy)*(1.-.58*night);
    float froth=clamp((.86*lace+.43*thread+.74*rim)*(.18+.82*broken)+.25*broken*smoothstep(.74,1.,inward),0.,1.);
    c=mix(c,mix(base,vec3(.86,1.,1.)*(1.-.67*night),froth),1.-smoothstep(6.8,9.,r));
  }`;

// Trigger a burst when the rider crosses a vent. The two flanking spouts
// breathe on their own clocks. The central vent waits for the board.
export const nozzle = [11, 26];
export function tidalRide() {
  let mode: "open" | "orbit" | "dive" | "escape" = "open";
  let clock = 0,
    angle = 0,
    radius = 0,
    exitX = 0,
    exitZ = 0,
    exitHeading = 0;
  let circling = false;
  let dive = 0,
    shower = -100,
    jet = -1,
    lastTime = -1;
  function reset() {
    mode = "open";
    clock = dive = 0;
    jet = -1;
    shower = -100;
    lastTime = -1;
  }
  function update(
    r: Ride,
    dt: number,
    steer: number,
    brake: boolean,
    enabled: boolean,
    forward = true,
  ) {
    if (!enabled || r.elapsed < lastTime) {
      reset();
      return;
    }
    lastTime = r.elapsed;
    const x = r.x * unit,
      z = r.z * unit;
    const d = Math.hypot(x - cx, z - cz);
    if (mode === "open" && d < 7.1 && !r.air && !r.recovery && !brake) {
      angle = Math.atan2(z - cz, x - cx);
      radius = d;
      mode = "orbit";
      clock = 0;
    }
    circling = !forward;
    if (mode === "orbit") {
      if (Math.abs(steer) > 0.5 || brake || r.air) {
        mode = "escape";
        clock = 0;
      } else {
        clock += dt;
        radius = Math.max(
          1.65,
          radius -
            (forward ? dt : 0) * (0.62 + 0.86 * smooth(clock, 0.65, 3.9)),
        );
        angle += dt * (0.68 + 0.65 * smooth(7 - radius, 0, 5.5));
        r.x = (cx + radius * Math.cos(angle)) / unit;
        r.z = (cz + radius * Math.sin(angle)) / unit;
        const delta = -angle - r.heading - 0.2;
        r.heading +=
          Math.atan2(Math.sin(delta), Math.cos(delta)) *
          (1 - Math.exp(-5 * dt));
        r.speed = M.lerp(r.speed, 13, 1 - Math.exp(-4 * dt));
        r.lean = -0.72 * smooth(clock, 0, 0.55);
        if (radius <= 1.65) {
          mode = "dive";
          clock = 0;
          exitX = r.x;
          exitZ = r.z;
          exitHeading = r.heading;
          r.charge = 0;
        }
      }
    } else if (mode === "dive") {
      clock += dt;
      dive = smooth(clock, 0, 0.82) * (1 - smooth(clock, 2.62, 3.58));
      r.x = exitX + Math.sin(exitHeading) * clock * 13;
      r.z = exitZ + Math.cos(exitHeading) * clock * 13;
      r.heading = exitHeading;
      r.speed = 13;
      r.lean = 0;
      r.air = r.vertical = r.spin = r.charge = 0;
      if (clock >= 3.58) {
        r.air = 0.04;
        r.vertical = 5.4;
        r.speed = 16;
        mode = "open";
        dive = 0;
        return "breach";
      }
    } else if (mode === "escape") {
      clock += dt;
      if (d > 9 || clock > 3) {
        mode = "open";
        return;
      }
      const outward = Math.atan2(x - cx, z - cz);
      const delta = outward - r.heading;
      r.heading +=
        Math.atan2(Math.sin(delta), Math.cos(delta)) *
        (1 - Math.exp(-3.6 * dt));
      r.speed = Math.max(10, r.speed);
    }
    if (
      !r.air &&
      !r.recovery &&
      r.elapsed - shower > 2 &&
      Math.abs(x - vents.x) < 1.22
    ) {
      const index = nozzle.findIndex(
        (offset) => Math.abs(z - vents.z - offset) < 0.53,
      );
      if (index >= 0) {
        jet = index;
        shower = r.elapsed;
        r.vertical = 10 + index * 1.6;
        r.air = 0.025;
        r.speed = Math.max(10, r.speed);
        return "launch";
      }
    }
  }
  return {
    reset,
    update,
    get dive() {
      return dive;
    },
    get diving() {
      return mode === "dive";
    },
    get hint() {
      return mode === "orbit"
        ? circling
          ? "Forward to dive"
          : "Steer to escape"
        : mode === "dive"
          ? "Undertow"
          : undefined;
    },
    get jet() {
      return jet;
    },
    get shower() {
      return shower;
    },
  };
}
