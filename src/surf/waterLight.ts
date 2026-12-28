import { lipStart, lipTop, swells } from "./ride";

// The barrel and the sea are two meshes, but their waterline should never
// announce where one material stops and the other starts.
const [, kx, kz] = swells[0];
const k = Math.hypot(kx, kz);
export const waterNoise = `
    // Arithmetic lattice hash: no per-corner trigonometry in the noise fields.
    float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`;
export const waterLight = `
    ${waterNoise}
    vec3 waterLight(vec3 world,vec2 tilt,float phase,float footprint,vec3 eye,
                    vec2 wind,float swell,float coast){
      vec2 p=world.xz;
      float micro=1.-smoothstep(.12,.6,footprint);
      // A pair of crossing capillary trains distort the reflected sky. Keep
      // the shorter wind ripples out of the silhouette and the physics.
      vec2 rip=vec2(sin(p.x*2.7+p.y*.7+t*2.+wind.y),
                    cos(p.y*2.1-p.x*.8-t*1.4+wind.x))*.034;
      rip+=vec2(sin(dot(p,vec2(-1.9,3.7))-t*2.3),
                cos(dot(p,vec2(3.1,.9))+t*2.7))*.018;
      // When wind noise fades, fade its short periodic components too.
      // Otherwise the exposed sine trains form parallel bands out to sea.
      rip*=.08+.92*micro;
      rip+=wind*vec2(.09,.14);
      vec3 n=normalize(vec3(-tilt.x-rip.x*micro,1.,-tilt.y-rip.y*micro));
      vec3 sun=normalize(vec3(-.4,.36,.84));
      float grazing=1.-clamp(dot(n,eye),0.,1.);
      vec3 reflection=reflect(-eye,n);
      vec3 sky=mix(vec3(.53,.79,.91),vec3(.036,.27,.64),
                   smoothstep(.03,.68,reflection.y));
      sky=mix(sky,vec3(.048,.162,.135),coast*.82);
      float wave=sin(phase),front=1.-smoothstep(-.56,.12,cos(phase));
      float crest=smoothstep(${lipStart},${lipTop},wave)*swell;
      float face=front*smoothstep(-.62,.88,wave)*swell;
      // Deep water darkens on the steep face. Thinner sections just
      // below the breaking edge transmit much more blue-green light.
      vec3 body=mix(vec3(.003,.061,.17),vec3(.006,.328,.46),
                    smoothstep(-1.6,1.65,world.y));
      body*=.87+.32*max(0.,dot(n,sun));
      float transmit=pow(max(0.,dot(-eye,sun)),2.);
      body=mix(body,vec3(.012,.60,.56),crest*(.48+.3*transmit)+face*.14);
      float fres=.055+.25*grazing*grazing+.56*pow(grazing,5.);
      vec3 c=mix(body,sky,fres);

      // Use the unwrapped swell phase to advect foam with the lip. A
      // cross-swell can raise one section to breaking height while a
      // neighbouring section keeps just a narrow translucent cap.
      const vec2 along=vec2(${(kz / k).toFixed(7)},${(-kx / k).toFixed(7)});
      vec2 uv=vec2(dot(p,along),phase*${(1 / k).toFixed(7)});
      float foam=0.;
      if(wave>.38 && swell>0.){
        float roll=noise(uv*vec2(.24,.46)+vec2(t*.32,0.));
        float breaker=smoothstep(.34,1.19,.32*world.y+.75*roll);
        vec2 drift=uv*vec2(1.12,1.72)+vec2(roll*1.75+t*.21,roll-.38*t);
        float cells=noise(mat2(.8,.6,-.6,.8)*drift);
        float fine=1.-smoothstep(.028,.16,footprint);
        float bubbles=.5;
        if(fine>0.){
          vec2 warp=vec2(cells,roll)*2.1;
          bubbles=mix(.5,noise(uv*vec2(8.3,6.9)+warp+vec2(-t*.36,t*.8)),fine);
        }
        float churn=.54*cells+.46*bubbles;
        float margin=wave+.055*(roll-.5)+.11*(churn-.5);
        float lip=smoothstep(.985,.999,margin+.034*breaker);
        float back=(1.-front)*smoothstep(.45,.94,margin+.23*(cells-.5));
        float lace=1.-smoothstep(.03,.078,abs(churn-.49));
        float streaks=smoothstep(.32,.72,cells+.29*(bubbles-.5));
        float trail=back*breaker*(.16+.84*streaks)*mix(.32,lace,micro);
        foam=clamp(lip*(.55+.45*breaker)+trail,0.,1.)*swell;
        vec3 white=mix(vec3(.38,.79,.78),vec3(.94,1.,.97),
                       smoothstep(.22,.64,churn+.1*front));
        c=mix(c,white,foam);
      }
      // A soft sun path surrounds tighter sparkles on aligned facets.
      float alignment=clamp(dot(reflection,sun),0.,1.);
      float glint=.24*pow(alignment,48.)+1.15*pow(alignment,480.);
      c+=vec3(1.,.86,.66)*glint*(1.-foam)*(1.-coast);
      return c;
    }
    vec3 waterLight(vec3 world,vec2 tilt,float phase,float footprint){
      return waterLight(world,tilt,phase,footprint,normalize(cameraPosition-world),
                        vec2(0.),1.,0.);
    }
`;
