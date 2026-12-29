import * as T from "three";

// Keep flakes fixed in a moving parcel of air as the camera orbits or
// jumps. The wrap occurs beyond the fade range on all six sides.
export function northernSnow(compact: boolean) {
  const span = compact ? 8 : 11;
  const count = compact ? 1850 : 4100;
  const seeds = new Float32Array(count * 3);
  let seed = 177;
  for (let i = 0; i < seeds.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.BufferAttribute(seeds, 3));
  const u = {
    span: { value: span },
    pixelHeight: { value: 720 },
    time: { value: 0 },
    drift: { value: new T.Vector3() },
    amount: { value: 0 },
    moon: { value: 0 },
  };
  const snow = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float time, pixelHeight, span, amount;
      uniform vec3 drift;
      varying float alpha;
      void main(){
        float size=fract(dot(position,vec3(71.,13.,43.)));
        float seed=position.y*92.;
        float wobble=time*(1.2+position.x)+seed;
        vec3 flutter=vec3(.13*sin(wobble),.032*cos(2.*wobble),.09*cos(wobble*.77));
        vec3 velocity=vec3(.08+.13*size,-.32-.37*size,-.08);
        vec3 travel=drift+velocity*time+flutter;
        vec3 p=(fract(position+(travel-cameraPosition)/span)-.5)*span;
        vec3 eye=mat3(viewMatrix)*p;
        float dist=length(p);
        float edge=1.-smoothstep(.34,.50,dist/span);
        float focus=smoothstep(.18,.78,-eye.z);
        float tumble=.76+.24*sin(seed+time*3.3);
        alpha=amount*focus*edge*tumble*(.74+.36*size);
        float px=(.005+.013*size)*pixelHeight/max(.6,-eye.z);
        gl_PointSize=clamp(px,2.0,10.);
        gl_Position=alpha>.008 ? projectionMatrix*vec4(eye,1.) : vec4(2.,2.,2.,1.);
      }
    `,
      fragmentShader: `
      varying float alpha;
      uniform float moon;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        float r=dot(uv,uv);
        float feather=1.-smoothstep(.11,1.,r);
        vec3 ice=mix(vec3(.96,.99,1.),vec3(.36,.60,.87),moon);
        gl_FragColor=vec4(ice,alpha*feather);
        #include <colorspace_fragment>
      }
    `,
    }),
  );
  snow.name = "Northern snowfall";
  snow.frustumCulled = false;
  snow.visible = false;
  snow.renderOrder = 5;
  const screen = new T.Vector2();
  snow.onBeforeRender = (renderer) => {
    u.pixelHeight.value = renderer.getDrawingBufferSize(screen).y;
  };
  function update(dt: number, amount: number, gust: number) {
    snow.visible = amount > 0;
    if (!snow.visible) return;
    const t = (u.time.value += dt);
    u.drift.value.x += dt * (0.13 * Math.sin(t * 0.88) + 0.95 * gust);
    u.drift.value.z += dt * (0.07 * Math.cos(t * 0.43) - 0.53 * gust);
    u.drift.value.y -= dt * 0.22 * gust;
    u.amount.value = amount;
    geometry.setDrawRange(0, Math.ceil(count * (0.72 + 0.28 * gust)));
  }
  return { snow, update };
}
