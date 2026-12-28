import { lipStart, lipTop, swells } from "./ride";

// The barrel and the sea are two meshes, but their waterline should never
// announce where one material stops and the other starts.
const [, kx, kz] = swells[0];
const k = Math.hypot(kx, kz);
export const waterNoise = `
    // Arithmetic lattice hash: no per-corner trigonometry in the two noise fields.
    float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`;
export const waterLight = `
    ${waterNoise}
    vec3 waterLight(vec3 world,vec2 tilt,float phase,float footprint,vec3 eye){
      vec2 p=world.xz;
      // Band-limit the fine surface detail as the perspective footprint
      // grows. Long swells remain geometric; grazing waves don't shimmer.
      float micro=1.-smoothstep(.18,.85,footprint);
      vec2 rip=vec2(sin(p.x*2.7+p.y*.7+t*2.),cos(p.y*2.1-p.x*.8-t*1.4))*.026;
      rip+=vec2(sin(dot(p,vec2(-1.9,3.7))-t*2.3),
                cos(dot(p,vec2(3.1,.9))+t*2.7))*.011;
      rip*=micro;
      vec3 n=normalize(vec3(-tilt.x-rip.x,1.,-tilt.y-rip.y));
      vec3 sun=normalize(vec3(-.4,.36,.84));
      float fres=pow(1.-max(0.,dot(n,eye)),2.);
      // Cool, deep troughs give way to transmitted teal light at the lip.
      // The reflected sky is analytic: no reflection pass or transparent sorting.
      vec3 reflection = reflect(-eye, n);
      vec3 skyReflection=mix(vec3(.64,.80,.81),vec3(.13,.40,.64),
                              smoothstep(.03,.83,reflection.y));
      vec3 c=mix(vec3(.007,.085,.145),vec3(.016,.38,.40),smoothstep(-1.7,1.5,world.y));
      c=mix(c,skyReflection,.095+fres*.49);
      // A continuous bright edge marks takeoff. Fractured foam expands
      // down the trailing face, leaving the approaching face readable.
      float wave=sin(phase), front=1.-smoothstep(-.56,.12,cos(phase));
      float crest=smoothstep(${lipStart},${lipTop},wave);
      // A raked sheen runs along the swell. In the cross-crest direction use
      // its own unwrapped phase, so broken foam travels with the actual lip
      // instead of flashing through a fixed world-space texture at speed.
      const vec2 along=vec2(${(kz / k).toFixed(7)},${(-kx / k).toFixed(7)});
      vec2 uv=vec2(dot(p,along),phase*${(1 / k).toFixed(7)});
      float grain=noise(uv*vec2(.22,.43)+vec2(t*.24,0.));
      float cells=mix(.5,noise(uv*vec2(.95,2.05)+vec2(grain*1.7+t*.13,grain)),micro);
      float margin=wave+.05*(grain-.5);
      float lip=smoothstep(.954,.990,margin);
      float lace=mix(.30,1.-smoothstep(.04,.18,abs(cells-.51)),micro);
      float remnants=smoothstep(.39,.90,margin)*(1.-front)*lace*smoothstep(.29,.67,grain);
      float breakup=mix(.56,1.,smoothstep(.22,.72,cells));
      float foam=clamp(lip*breakup+remnants*.56,0.,1.);
      float face=front*smoothstep(-.62,.88,wave);
      c*=.94+.09*grain;
      c=mix(c,vec3(.012,.32,.40),face*.27);
      float transmit=pow(max(0.,dot(-eye,sun)),2.)*face;
      c=mix(c,vec3(.045,.62,.48),crest*.39+transmit*.25);
      c=mix(c,vec3(.80,.95,.89),foam*.95);
      // Break up the sun path at board scale; a broad solid specular patch
      // would bleach out the slope in front of the rider.
      float glint=pow(max(dot(reflect(-sun,n),eye),0.),72.);
      float flake=mix(.48,.24+.69*smoothstep(.32,.71,cells),micro);
      c+=vec3(1.,.85,.59)*glint*.45*flake*(1.-foam);
      return c;
    }
    vec3 waterLight(vec3 world,vec2 tilt,float phase,float footprint){
      return waterLight(world,tilt,phase,footprint,normalize(cameraPosition-world));
    }
`;
