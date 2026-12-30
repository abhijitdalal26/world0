import { swells, sweep, setPeriod, setPeak, setSkew } from "./ride";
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
      phase=p;
      float offsetSet=mod(p+${setPeriod / 2 - Math.PI / 2},${setPeriod})-${setPeriod / 2};
      if(abs(offsetSet)<3.141593){
        float skewSet=sin(offsetSet);
        float faceSet=offsetSet+${setSkew}*skewSet*skewSet;
        float shoulderSet=.5+.5*cos(faceSet);
        h+=${a * setPeak}*shoulderSet*shoulderSet;
        slope-=grad*${a * setPeak}*shoulderSet*sin(faceSet)*(1.+${setSkew}*sin(2.*offsetSet));
      }`
        : ""
    }
    // Double-angle identities keep the exact CPU wave with one sin/cos pair.
    float sp=sin(p);
    h+=${a}*(sp-0.18+0.36*sp*sp);
    slope+=grad*${a}*cos(p)*(1.+0.72*sp);
  }`,
  )
  .join("\n");
