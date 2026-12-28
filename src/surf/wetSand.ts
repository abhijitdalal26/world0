import * as T from "three";
import { swells, sweep } from "./ride";
import { waterNoise } from "./waterLight";

// The shore has its own local elevation scale on each island. Stay on the
// sand bands, but sample the moving wave in the same world space as the sea.
export function wetSand(time: { value: number }, scale: number) {
  const [, kx, kz, speed] = swells[0];
  const material = new T.MeshLambertMaterial({
    flatShading: true,
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rideTime = time;
    shader.vertexShader =
      "varying vec3 beach;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
         beach=vec3((modelMatrix*vec4(position,1.)).xz,position.y);`,
      );
    shader.fragmentShader =
      `varying vec3 beach;
       uniform float rideTime;
       ${waterNoise}\n` +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         if(beach.z<.136){
           vec2 p=beach.xy/${scale};
           float bend=dot(p,vec2(${sweep.x},${sweep.z}))-${sweep.speed}*rideTime;
           float phase=dot(p,vec2(${kx},${kz}))-${speed}*rideTime+${sweep.amplitude}*sin(bend);
           float surge=smoothstep(-.65,1.,sin(phase));
           float grain=noise(p*4.6+rideTime*.28);
           float edge=beach.z-(.044+.059*surge+.021*(grain-.5));
           float damp=1.-smoothstep(.087,.127,beach.z+.007*(grain-.5));
           diffuseColor.rgb*=mix(vec3(1.),vec3(.63,.59,.53),damp);
           float lace=1.-smoothstep(.001,.012,abs(edge));
           float wash=1.-smoothstep(-.045,.004,edge);
           vec3 foam=mix(vec3(.19,.63,.67),vec3(.87,1.,.97),max(lace,grain));
           diffuseColor.rgb=mix(diffuseColor.rgb,foam,max(lace*.84,wash*.92));
         }`,
      );
  };
  return material;
}
