import { lipStart, lipTop, swells } from "./ride";

// The barrel and the sea are two meshes, but their waterline should never
// announce where one material stops and the other starts.
const [, kx, kz] = swells[0];
const k = Math.hypot(kx, kz);
export const waterNoise = `
    #ifdef WATER_TILE
    uniform sampler2D waterTile;
    vec4 corners(vec2 i){return texture2D(waterTile,(i+.5)/128.);}
    #else
    // Arithmetic lattice hash: no per-corner trigonometry in the noise fields.
    float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec4 corners(vec2 i){
      return vec4(hash(i),hash(i+vec2(1,0)),hash(i+vec2(0,1)),hash(i+1.));}
    #endif
    float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      vec4 v=corners(i);
      return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);}
`;
export const waterLight = `
    ${waterNoise}
    // Slopes of a drifting, stretched patch of chop. Use the analytic
    // gradient of a single noise sample rather than differencing three.
    vec2 chopSlope(vec2 p){
      vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
      vec4 v=corners(i);
      return 6.*f*(1.-f)*vec2(mix(v.y-v.x,v.w-v.z,u.y),mix(v.z-v.x,v.w-v.y,u.x));
    }
    vec3 waterLight(vec3 world,vec2 tilt,float phase,float footprint,vec3 eye,
                    vec2 wind,float swell,float coast,float sunset,float moon){
      vec2 p=world.xz;
      float micro=1.-smoothstep(.11,.68,footprint);
      // A broad, oblique chop stays visible beyond the fine capillaries.
      // Warp by the moving swell to avoid regular cross-hatching.
      mat2 basis=mat2(.813,.582,-.582,.813);
      vec2 uvChop=basis*p*vec2(.67,1.38)+vec2(.19,-.76)*t;
      vec2 slope=chopSlope(uvChop+vec2(.38,-.19)*world.y+wind*.19);
      vec2 rip=(slope*vec2(.028,.060))*basis+wind*vec2(.098,.146);
      vec3 n=normalize(vec3(-tilt.x-rip.x*micro,1.,-tilt.y-rip.y*micro));
      // Match the apparent disc in the chase camera through sunset.
      vec3 sun=normalize(vec3(-.4,.128-.076*sunset,.84));
      float grazing=1.-clamp(dot(n,eye),0.,1.);
      vec3 reflection=reflect(-eye,n);
      vec3 sky=mix(vec3(.42,.70,.84),vec3(.032,.226,.55),
                   smoothstep(.03,.68,reflection.y));
      sky=mix(sky,vec3(.98,.56,.32),sunset*.54*(1.-smoothstep(.0,.38,reflection.y)));
      sky*=mix(vec3(1.),vec3(.31,.46,.65),moon);
      sky=mix(sky,vec3(.027,.12,.092),coast*.82);
      float wave=sin(phase),front=1.-smoothstep(-.56,.12,cos(phase));
      float crest=smoothstep(${lipStart},${lipTop},wave)*swell;
      float face=front*smoothstep(-.62,.88,wave)*swell;
      // Deep water darkens on the steep face. Thinner sections just
      // below the breaking edge transmit much more blue-green light.
      vec3 body=mix(vec3(.002,.044,.13),vec3(.006,.303,.421),
                    smoothstep(-1.6,1.65,world.y));
      body*=.87+.32*max(0.,dot(n,sun));
      float transmit=pow(max(0.,dot(-eye,sun)),2.);
      body=mix(body,vec3(.012,.60,.56),crest*(.48+.3*transmit)+face*.14);
      // View-dependent transmission through a thinning shoulder. Small
      // capillary slopes refract the bright band below the breaking lip.
      float thin=smoothstep(.65,2.65,world.y+.62*slope.x)*swell;
      float laceLight=smoothstep(.12,.94,.48+.32*slope.y+.21*slope.x);
      body+=vec3(.017,.215,.145)*thin*(.22+.78*laceLight)*(.45+.55*transmit);
      body*=1.-.14*face*(1.-thin);
      float fres=.035+.13*grazing*grazing+.66*pow(grazing,5.);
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
        float veins=1.-smoothstep(.025,.125,abs(.71*cells+.29*bubbles-.49));
        float wash=back*veins*breaker*fine*(.19+.42*roll);
        foam=clamp(lip*(.55+.45*breaker)+trail+wash,0.,1.)*swell;
        vec3 white=mix(vec3(.38,.79,.78),vec3(.94,1.,.97),
                       smoothstep(.22,.64,churn+.1*front));
        c=mix(c,white,foam);
      }
      // A soft sun path surrounds tighter sparkles on aligned facets.
      float alignment=clamp(dot(reflection,sun),0.,1.);
      // Widen the highlight as the individual slopes become subpixel.
      float sharp=mix(86.,760.,micro);
      float glint=.18*pow(alignment,42.)+mix(.29,1.78,micro)*pow(alignment,sharp);
      vec3 light=mix(vec3(1.,.90,.72),vec3(1.,.61,.28),sunset);
      c+=mix(light,vec3(.55,.82,1.2),moon)*glint*(1.-foam)*(1.-coast);
      return c;
    }
    vec3 waterLight(vec3 world,vec2 tilt,float phase,float footprint){
      return waterLight(world,tilt,phase,footprint,normalize(cameraPosition-world),
                        vec2(0.),1.,0.,0.,0.);
    }
`;
