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
    h+=${a}*(sin(p)-0.18*cos(2.*p));
    slope+=grad*${a}*(cos(p)+0.36*sin(2.*p));
  }`,
  )
  .join("\n");
