import * as T from "three";
import { giants } from "./oceanRegions";

// Roll a translucent sheet off each breaking crest. The root samples the
// collision surface; only the falling, aerated water overhangs the board.
export function breakingLips(compact: boolean) {
  const across = compact ? 42 : 76,
    rows = compact ? 6 : 10,
    stride = across + 1;
  const geometry = new T.PlaneGeometry(1, 1, across, rows);
  const xyz = geometry.getAttribute("position");
  if (xyz instanceof T.BufferAttribute) xyz.setUsage(T.DynamicDrawUsage);
  const wet = new T.BufferAttribute(new Float32Array(xyz.count), 1);
  geometry.setAttribute("load", wet);
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { time: { value: 0 }, night: { value: 0 } },
    vertexShader: `attribute float load; varying vec3 sheet;
   void main(){sheet=vec3(position.x,1.-uv.y,load);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float time,night; varying vec3 sheet;
   void main(){
     float x=sheet.x, v=sheet.y;
     float eddy=sin(x*6.+2.*time+sin(11.*v-time*4.));
     float veil=.5+.24*eddy+.23*sin(26.*x+eddy*2.+v*4.-3.*time);
     float foam=smoothstep(.48,.91,v+.2*veil);
     vec3 water=mix(vec3(.012,.33,.39),vec3(.14,.77,.72),.27+.63*veil);
     vec3 c=mix(water,vec3(.86,.98,1.),foam);
     float a=sheet.z*smoothstep(.0,.23,v)*(1.-smoothstep(.84,.995,v+.09*veil));
     gl_FragColor=vec4(c*(1.-.78*night),a*(.42+.26*veil+.29*foam));
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
   }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 1;
  // Reuse the crest grid for a single spray draw. The sheet's vertices
  // supply the moving source and its weight, with no particle pool.
  const mistMaterial = new T.ShaderMaterial({
    uniforms: material.uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `uniform float time; attribute float load; varying float density;
    void main(){
      vec2 seed=fract(vec2(uv.x*37.71+uv.y*13.63,uv.y*21.3+uv.x*93.2));
      float f=fract(seed.x+time*(.75+.46*seed.y));
      vec3 pos=position+vec3(.53*f+.24*(seed.y-.5),(.3+.52*seed.y)*f-.39*f*f,.74*f)*load;
      vec4 eye=modelViewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*eye;
      gl_PointSize=clamp((36.+62.*f)/max(.6,-eye.z),1.,42.);
      density=load*smoothstep(.0,.19,f)*(1.-smoothstep(.28,1.,f))*smoothstep(.55,1.8,-eye.z);
    }`,
    fragmentShader: `uniform float night; varying float density;
    void main(){
      vec2 d=gl_PointCoord-.5;
      float cloud=max(0.,1.-4.*dot(d,d));
      gl_FragColor=vec4(vec3(.78,.96,1.)*(1.-.82*night),density*cloud*cloud*.27);
      #include <colorspace_fragment>
    }`,
  });
  const mistGeometry = new T.BufferGeometry();
  for (const key of ["position", "uv", "load"])
    mistGeometry.setAttribute(key, geometry.getAttribute(key));
  const mist = new T.Points(mistGeometry, mistMaterial);
  mist.frustumCulled = false;
  mist.renderOrder = 2;
  mesh.add(mist);
  function update(
    x: number,
    z: number,
    t: number,
    night: number,
    height: (x: number, z: number) => number,
    reduced = false,
  ) {
    mesh.visible = false;
    mist.visible = !reduced;
    const u = x - giants.x,
      v = z - giants.z - 18;
    if (Math.abs(u) > 16 || Math.abs(v) > 34) return;
    // Select the closest crest before applying its lateral bend. Switch
    // sheets in the trough, where the previous crest has already dissolved.
    const drift = 1.18 * t + 0.35 * Math.sin(0.43 * t) - 1.1;
    const base =
      (Math.round((0.47 * v + drift) / (2 * Math.PI)) * 2 * Math.PI - drift) /
      0.47;
    const fade = 1 - T.MathUtils.smoothstep(Math.abs(base - v), 4.8, 6.55);
    if (fade <= 0) return;
    material.uniforms.time.value = t;
    material.uniforms.night.value = night;
    for (let i = 0; i <= across; i++) {
      const a = 18 * (i / across - 0.5),
        wx = giants.x + a;
      const wz =
        giants.z + 18 + base - (0.52 / 0.47) * Math.sin(0.27 * a + 0.71 * t);
      const y = height(wx, wz);
      const energy =
        fade *
        T.MathUtils.smoothstep(y, 0.57, 1.55) *
        (1 - T.MathUtils.smoothstep(Math.abs(a), 7, 9));
      const peel =
        0.5 +
        0.5 * Math.sin(0.69 * a + 1.66 * t + 0.45 * Math.sin(1.41 * a - t));
      const size = energy * (0.4 + 0.6 * peel) * Math.min(0.82, y * 0.46);
      if (size > 0.01) mesh.visible = true;
      for (let j = 0; j <= rows; j++) {
        const f = j / rows,
          theta = f * 3.85,
          k = i + j * stride;
        xyz.setXYZ(
          k,
          wx,
          y - 0.042 + size * (0.38 * Math.sin(theta) - 0.48 * f * f),
          wz - size * 0.56 * (1 - Math.cos(theta)),
        );
        wet.setX(k, energy);
      }
    }
    xyz.needsUpdate = wet.needsUpdate = true;
  }
  return {
    mesh,
    update,
    dispose() {
      mistGeometry.dispose();
      mistMaterial.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
