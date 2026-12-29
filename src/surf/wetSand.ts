import * as T from "three";
import { frostGLSL } from "./polar";
import { swells, sweep } from "./ride";
import { waterNoise } from "./waterLight";

// The shore has its own local elevation scale on each island. Stay on the
// sand bands, but sample the moving wave in the same world space as the sea.
export function wetSand(
  time: { value: number },
  scale: number,
  footShade: T.Vector4,
) {
  const [, kx, kz, speed] = swells[0];
  const material = new T.MeshLambertMaterial({
    flatShading: true,
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rideTime = time;
    shader.uniforms.footShade = { value: footShade };
    shader.vertexShader =
      "varying vec3 beach; varying vec2 islandUV;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         islandUV=position.xz;
         beach=vec3((modelMatrix*vec4(position,1.)).xz,position.y);`,
      );
    shader.fragmentShader =
      `varying vec3 beach; varying vec2 islandUV;
       uniform float rideTime;
       uniform vec4 footShade;
       ${frostGLSL}
       ${waterNoise}\n` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         // Use island coordinates for the geology and world coordinates for
         // breaking water. This preserves detail on the smallest walkable sites.
         vec2 uv=islandUV;
         float span=max(length(dFdx(uv)),length(dFdy(uv)));
         float sharp=1.-smoothstep(.004,.026,span);
         float detail=1.-smoothstep(.024,.15,span);
         float soil=noise(uv*2.8);
         float grit=mix(.5,noise(uv*18.+soil),detail);
         float fleck=.5;
         if(sharp>.001)fleck=mix(.5,noise(uv*83.+grit),sharp);
         float height=beach.z+.055*(soil-.5)+.025*(grit-.5)+.014*(fleck-.5);
         vec3 grass=diffuseColor.rgb*vec3(.73,.85,.84);
         if(beach.z<.379)grass=vec3(.139,.405,.073);
         grass=mix(grass*vec3(.62,.77,.88),grass*vec3(1.23,1.07,.88),soil);
         grass*=.79+.28*grit+.14*fleck;
         if(beach.z<.379){
           // Ragged turf lip, thin bedding planes and an eroded toe soften
           // the straight bands without moving the walkable surface.
           float seam=fract((height+.02*soil)*29.);
           float layer=smoothstep(.02,.17,seam)*(1.-smoothstep(.81,1.,seam));
           vec3 face=mix(vec3(.22,.147,.089),vec3(.52,.37,.23),.57*soil+.43*grit);
           face*=.91+detail*(layer-.7)*.33+.17*(fleck-.5);
           face*=1.-.34*smoothstep(.23,.312,height);
           vec3 sand=mix(vec3(.74,.54,.31),vec3(.99,.84,.56),.6*soil+.4*grit);
           sand*=.92+.16*fleck;
           sand*=1.-.21*smoothstep(.115,.15,height);
           vec3 bank=mix(sand,face,smoothstep(.137,.174,height));
           diffuseColor.rgb=mix(bank,grass,smoothstep(.271,.325,height));
         }else diffuseColor.rgb=grass;
         float frost=polarWeight(beach.xy);
         if(frost>0.){
           // Layered glacial ice, wind-scoured seams and a powder cap.
           float strata=fract(height*26.+soil*.33);
           float vein=smoothstep(.83,.98,strata)*detail;
           vec3 ice=mix(vec3(.071,.245,.37),vec3(.31,.68,.81),soil+.12*grit);
           ice+=vec3(.13,.19,.21)*vein;
           float cap=smoothstep(.195,.32,height+.13*(soil-.5));
           vec3 powder=mix(vec3(.57,.72,.87),vec3(.97,.99,1.),.56*grit+.44*soil);
           vec3 shelf=mix(ice,powder,cap);
           float crust=smoothstep(.025,.111,height);
           shelf=mix(mix(vec3(.12,.43,.58),vec3(.64,.88,.96),crust),shelf,smoothstep(.12,.165,height));
           shelf+=.12*(fleck-.5);
           diffuseColor.rgb=mix(diffuseColor.rgb,shelf,frost);
         }
         if(footShade.z>0.){
           vec2 feet=(beach.xy-footShade.xy)/footShade.z;
           diffuseColor.rgb*=1.-footShade.w*.54*exp(-dot(feet,feet)*11.);
         }
         if(beach.z<.136){
           vec2 p=beach.xy/${scale};
           float bend=dot(p,vec2(${sweep.x},${sweep.z}))-${sweep.speed}*rideTime;
           float phase=dot(p,vec2(${kx},${kz}))-${speed}*rideTime+${sweep.amplitude}*sin(bend);
           float surge=smoothstep(-.65,1.,sin(phase));
           float grain=noise(p*4.6+rideTime*.28);
           float edge=beach.z-(.044+.059*surge+.021*(grain-.5)+.009*(grit-.5));
           float damp=1.-smoothstep(.091,.12,beach.z+.007*(soil-.5));
           diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.57,.5),damp*(1.-frost));
           float lace=1.-smoothstep(.001,.012,abs(edge));
           float wash=1.-smoothstep(-.045,.004,edge);
           vec3 foam=mix(vec3(.10,.47,.48),vec3(.87,1.,.97),max(lace,grain*grit));
           diffuseColor.rgb=mix(diffuseColor.rgb,foam,max(lace*(.63+.34*grit),wash*.92));
         }`,
      );
  };
  return material;
}
