import * as T from "three";
import { slamImpact } from "./slamMotion";

// Both impacts share one draw. The contact moves down the arm as it lands,
// then the water breaks into separate jets, ballistic drops and drifting mist.
// Generate trajectories once so slow frames or a pause don't desync the spray.
export function slamSplash(parent: T.Group, compact: boolean) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const launch: number[] = [],
    trajectory: number[] = [];
  let seed = 8293;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const side of [-1, 1] as const) {
    const { x, z } = slamImpact(side);
    const count = compact ? 360 : 700;
    for (let i = 0; i < count; i++) {
      const mist = i % 10 === 0;
      const foam = !mist && i % 4 === 0;
      // Break up the sheet of water into eleven fans around the limb.
      const fan = i % 11;
      const angle = fan * 2.39996 + (random() - 0.5) * (foam ? 1.1 : 0.47);
      const dx = side * Math.cos(angle),
        dz = Math.sin(angle);
      const along = random() ** 2;
      const rim = 0.44 + 0.52 * random();
      const lag = 0.11 * along + 0.16 * random() ** 2;
      launch.push(
        x - side * along * 1.2 + dx * rim,
        z + along * 2.5 + dz * rim,
        lag,
        mist ? 2 : foam ? 1 : 0,
      );
      const spread = (foam ? 4 : 1.45) + random() * 3;
      const lift = (8 + 4.8 * Math.sin(fan * 3.7) ** 2) * (1 - 0.34 * along);
      trajectory.push(
        dx * spread - side * 0.55,
        foam ? 1.5 + random() * 4 : lift * (0.56 + 0.5 * random()),
        dz * spread + 1.2,
        (compact ? 1.18 : 1) * (0.55 + 0.65 * random()),
      );
    }
  }
  g.instanceCount = launch.length / 4;
  g.setAttribute(
    "launch",
    new T.InstancedBufferAttribute(new Float32Array(launch), 4),
  );
  g.setAttribute(
    "trajectory",
    new T.InstancedBufferAttribute(new Float32Array(trajectory), 4),
  );
  const age = { value: 0 };
  const material = new T.ShaderMaterial({
    uniforms: { age },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float age;
      attribute vec4 launch,trajectory;
      varying vec2 shape;
      varying vec4 tint;
      void main(){
        float t=age-launch.z;
        bool mist=launch.w>1.5, foam=launch.w==1.;
        float life=mist?1.55:trajectory.y/9.;
        if(t<0. || t>=life){gl_Position=vec4(2.,2.,2.,1.);return;}
        float u=t/life;
        vec3 v=trajectory.xyz;
        vec3 center=vec3(launch.x,.08,launch.y);
        if(mist){
          center+=v*(1.-exp(-3.*t))*.26 + vec3(-.7,.32,.38)*t;
        }else{
          center+=v*t;
          center.y-=9.*t*t;
          v.y-=18.*t;
        }
        // Orient the drops along the projected trajectory, tapering into
        // round beads at the apex. Mist diffuses above the collapsing jets.
        vec3 view=(modelViewMatrix*vec4(center,1.)).xyz;
        vec3 speed=mat3(modelViewMatrix)*v;
        vec2 axis=normalize(speed.xy*view.z-view.xy*speed.z+vec2(.0001));
        float width=trajectory.w*(mist?.23+.55*u:foam?.19:.094*(1.-.78*u));
        float stretch=mist?0.:length(speed.xy)*(.029-.017*u);
        view.xy+=axis*position.y*(width+stretch)+vec2(axis.y,-axis.x)*position.x*width;
        gl_Position=projectionMatrix*vec4(view,1.);
        shape=position.xy;
        float alpha=(mist?.19:foam?.8:.92)*(1.-smoothstep(.56,1.,u));
        // Don't cover the chase lens when the player passes under a jet.
        alpha*=smoothstep(.45,1.75,-view.z);
        tint=vec4(mix(vec3(.25,.7,.88),vec3(.9,.99,1.),
          clamp(.24+center.y*.39+trajectory.w*.19,0.,1.)),alpha);
      }
    `,
    fragmentShader: `
      varying vec2 shape;
      varying vec4 tint;
      void main(){
        float coverage=1.-smoothstep(.06,1.,dot(shape,shape));
        gl_FragColor=vec4(tint.rgb,tint.a*coverage);
        #include <colorspace_fragment>
      }
    `,
  });
  const plume = new T.Mesh(g, material);
  plume.name = "Kraken impact spray";
  plume.frustumCulled = false;
  plume.visible = false;
  plume.renderOrder = 3;
  parent.add(plume);
  return (seconds: number) => {
    plume.visible = seconds >= 0 && seconds < 1.85;
    age.value = seconds;
  };
}
