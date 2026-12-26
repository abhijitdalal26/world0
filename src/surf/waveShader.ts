import { swells, sweep } from "./ride";
export const waveCode = swells
  .map(
    ([a, k, l, w], index) => `{
    float p=${k}*p0.x+${l}*p0.y-${w}*t;
    vec2 grad=vec2(${k},${l});
    ${
      index === 0
        ? `float bend=dot(p0,vec2(${sweep.x},${sweep.z}))-${sweep.speed}*t;
      p+=${sweep.amplitude}*sin(bend);
      grad+=${sweep.amplitude}*cos(bend)*vec2(${sweep.x},${sweep.z});
      phase=p;`
        : ""
    }
    // Double-angle identities keep the exact CPU wave with one sin/cos pair.
    float sp=sin(p);
    h+=${a}*(sp-0.18+0.36*sp*sp);
    slope+=grad*${a}*cos(p)*(1.+0.72*sp);
  }`,
  )
  .join("\n");
