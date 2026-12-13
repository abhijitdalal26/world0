import * as T from "three";

// A second camera tracks the ship during the orbital coast. The globe and its
// cloud layer turn at different rates. Neither uses an external texture.
export function spaceView() {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  camera.position.z = 8;
  const time = { value: 0 },
    aspect = { value: 1 },
    fade = { value: 0 },
    entry = { value: 0 };
  const sky = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time, aspect, fade, entry },
      vertexShader: `varying vec2 st; void main(){st=position.xy;gl_Position=vec4(st,.99,1.);}`,
      fragmentShader: `
 varying vec2 st;
 uniform float time,aspect,fade,entry;
 float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 float detail(vec2 q){
 float c=0.,gain=.51;
 for(int k=0;k<5;k++){c+=gain*noise(q);q=mat2(1.64,1.29,-1.29,1.64)*q+5.1;gain*=.49;}
 return c;}
 void main(){
 vec2 p=vec2(st.x*aspect,st.y);
 float roll=.12+.045*sin(time*.06);
 p=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*p;
 vec2 s=(p+vec2(.0008*time,0.))*64.;
 float stars=hash(floor(s));
 vec3 col=mix(vec3(.006,.013,.05),vec3(.043,.095,.2),.62-.4*p.y);
 col+=smoothstep(.89,1.,stars)*(1.-smoothstep(.0,.105,length(fract(s)-.5)))*vec3(.85,.91,1.);
 vec2 sun=p-vec2(.72*aspect,.36);
 col+=vec3(1.,.69,.37)*(.009/(length(sun)+.018)+.8*(1.-smoothstep(.021,.028,length(sun))));
 float radius=2.56+entry*2.4;
 vec2 q=(p-vec2(-.12,-radius-.12+entry*.34))/radius;
 float altitude=(length(q)-1.)*radius;
 vec3 blue=vec3(.096,.48,1.);
 if(altitude<0.){
 vec3 n=vec3(q,sqrt(max(0.,1.-dot(q,q))));
 vec2 uv=vec2(atan(n.x,n.z),asin(clamp(n.y,-1.,1.)));
 uv.x+=.023*time;
 float land=detail(uv*4.);
 vec3 ocean=mix(vec3(.016,.107,.29),vec3(.022,.43,.69),smoothstep(.22,.56,land));
 vec3 soil=mix(vec3(.22,.46,.31),vec3(.76,.62,.35),smoothstep(.51,.81,land));
 col=mix(ocean,soil,smoothstep(.54,.56,land));
 vec2 f=uv*vec2(9.,22.)+vec2(.039*time,0.);
 float clouds=detail(f+detail(f*.5)*2.);
 col=mix(col,vec3(.99),smoothstep(.45,.73,clouds)*.94);
 float lit=smoothstep(-.27,.66,dot(n,normalize(vec3(.88,.38,.15))));
 col*=.12+.88*lit;
 col=mix(col,blue,.26*pow(1.-n.z,2.));
 }
 col+=blue*exp(-abs(altitude)*18.)+vec3(.66,.95,1.)*exp(-abs(altitude)*92.);
 gl_FragColor=vec4(col,fade);
 }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = -5;
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffefd9, 3.4);
  sun.position.set(4, 3, 3);
  scene.add(sun, new T.HemisphereLight(0xe5f6ff, 0x5b96ff, 1.65));
  const pivot = new T.Group();
  scene.add(pivot);
  let vessel: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> | undefined;
  return {
    scene,
    render(
      renderer: T.WebGLRenderer,
      source: T.Object3D | undefined,
      t: number,
      seconds: number,
      w: number,
      h: number,
    ) {
      if (t <= 32.5 || t >= 37.5 || !(source instanceof T.Mesh)) return;
      if (!vessel || source.geometry !== vessel.geometry) {
        if (vessel) {
          pivot.remove(vessel);
          vessel.material.dispose();
        }
        vessel = new T.Mesh(
          source.geometry,
          new T.MeshStandardMaterial({
            vertexColors: true,
            metalness: 0.24,
            roughness: 0.42,
            transparent: true,
            side: T.DoubleSide,
          }),
        );
        vessel.position.y = -0.76;
        pivot.add(vessel);
      }
      aspect.value = w / h;
      camera.left = -aspect.value;
      camera.right = aspect.value;
      camera.updateProjectionMatrix();
      time.value = seconds - 53;
      entry.value = T.MathUtils.smoothstep(t, 35.97, 37.28);
      fade.value =
        T.MathUtils.smoothstep(t, 32.5, 33.005) *
        (1 - T.MathUtils.smoothstep(t, 36.85, 37.5));
      vessel.material.opacity = fade.value;
      vessel.material.emissive.setHex(0xff5408);
      vessel.material.emissiveIntensity = entry.value * 0.37;

      pivot.rotation.set(
        0.14 * Math.cos(time.value * 0.14),
        0.66 + 0.62 * Math.sin(time.value * 0.17),
        -1.33 + 0.11 * Math.sin(time.value * 0.095) - 0.63 * entry.value,
      );
      pivot.position.set(
        0.19 * aspect.value * Math.sin(time.value * 0.17),
        0.24 + 0.076 * Math.cos(time.value * 0.14) - entry.value * 0.48,
        0,
      );
      pivot.scale.setScalar(
        Math.min(0.81, aspect.value * 0.84) * (1 - 0.45 * entry.value),
      );
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = true;
    },
  };
}
