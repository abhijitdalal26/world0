import * as T from "three";
import type { mapRider } from "./mapRider";

type Player = ReturnType<ReturnType<typeof mapRider>["update"]>;

// The atlas keeps its own orthographic camera, including its screen-space
// overlays. Only the rider looks through this lens.
export function mapCamera() {
  const camera = new T.PerspectiveCamera(54, 1, 0.035, 85);
  const fog = new T.Fog(0xc6eaf4, 7, 34);
  const blue = new T.Color(0x157bd8),
    dusk = new T.Color(0xffc39b),
    night = new T.Color(0x102045),
    zenith = new T.Color(0x070e27),
    high = new T.Color(),
    day = fog.color.clone();
  const sky = new T.Mesh(
    new T.SphereGeometry(70, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        horizon: { value: fog.color },
        high: { value: high },
        sunset: { value: 0 },
        moon: { value: 0 },
      },
      vertexShader: `varying vec3 ray;
      void main(){ ray=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 ray;uniform vec3 horizon,high;
      uniform float sunset,moon;
      void main(){
        vec3 dir=normalize(ray);
        // Keep the glow fixed in world space on the water's glint bearing.
        vec3 axis=normalize(vec3(-.4, .128-.076*sunset, .84));
        float r=length(dir-axis);
        float haze=smoothstep(0.,.045,dir.y);
        vec3 tint=mix(vec3(1.,.84,.55),vec3(1.,.43,.15),sunset);
        tint=mix(tint,vec3(.41,.68,1.),moon);
        vec3 sky=mix(horizon,high,smoothstep(-.016,.226,dir.y));
        sky+=tint*haze*(1.-.74*moon)*(.27*exp(-4.*r)+.67*exp(-25.*r));
        float disc=1.-smoothstep(.021,.0235,r);
        sky=mix(sky,mix(vec3(1.,1.,.91),vec3(.78,.9,1.),moon),disc*haze);
        if(moon>.01){
          // Angular coordinates anchor stars to the horizon through turns.
          vec2 p=vec2(atan(dir.z,dir.x)*.15915494*224.,dir.y*36.);
          vec3 seed=fract(floor(p).xyx*vec3(.1031,.103,.0973));
          seed+=dot(seed,seed.yzx+33.33);
          vec3 h=fract((seed.xxy+seed.yzz)*seed.zyx);
          float star=length(fract(p)-.22-.56*h.xy);
          float size=clamp(fwidth(dir.y)*36.,.027,.15);
          sky+=vec3(.67,.81,1.)*smoothstep(.78,1.,h.z)*moon*haze*
               (1.-smoothstep(.006,.028+size,star));
        }
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  // A low bank of faceted cumulus gives the horizon a fixed reference in turns.
  const cloudMat = new T.MeshLambertMaterial({
    color: 0xfffdf7,
    emissive: 0x8fa9bc,
    flatShading: true,
    fog: false,
  });
  const clouds = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 1),
    cloudMat,
    66,
  );
  const puff = new T.Object3D();
  for (let i = 0; i < clouds.count; i++) {
    const bank = Math.floor(i / 6),
      k = i % 6,
      a = bank * 2.4 + 0.034 * k;
    const size = 1.07 + 0.56 * Math.sin(i * 7.4);
    puff.position.set(
      47 * Math.sin(a),
      3.4 + Math.cos(bank * 4) * 1.7 + size * 0.43,
      47 * Math.cos(a),
    );
    puff.scale.set(size * 1.7, size * 0.88, size * 1.5);
    puff.updateMatrix();
    clouds.setMatrixAt(i, puff.matrix);
  }
  sky.add(clouds);
  // Let opaque buildings, foliage and waves reject hidden sky fragments.
  sky.renderOrder = 2;
  sky.visible = false;
  let yaw = 0,
    base = 0,
    onFoot = 0,
    speed = 0,
    lift = 0,
    offset = 0,
    flight = 0,
    tube = 0,
    boost = 0,
    arena = 0,
    impact = 0;
  const target = new T.Vector3(),
    ray = new T.Raycaster(),
    dir = new T.Vector3();
  const hits: T.Intersection[] = [];
  function follow(
    p: Player,
    aspect: number,
    dt: number,
    reset: boolean,
    reduced: boolean,
    obstacles: T.Object3D[],
  ) {
    const ease = (rate: number) => (reset ? 1 : -Math.expm1(-rate * dt));
    arena += (Number(!!p.encounter) - arena) * ease(4);
    yaw += (p.heading - yaw) * ease(p.wet ? 4.9 : 8);
    onFoot += (Number(!p.wet) - onFoot) * ease(4);
    speed +=
      ((p.wet && !reduced ? T.MathUtils.smoothstep(p.speed, 4, 14) : 0) -
        speed) *
      ease(2);
    // Follow less of the jump than of the swell, so the waterline gives
    // a real height cue. Keep the horizon level even on a hard landing.
    flight +=
      ((reduced ? 0 : T.MathUtils.smoothstep(p.air, 0, 0.6)) - flight) *
      ease(6);
    tube += ((reduced ? 0 : p.cover) - tube) * ease(5);
    boost += (Number(p.boosting && !reduced) - boost) * ease(3);
    impact += ((reduced ? 0 : p.compression) - impact) * ease(14);
    base +=
      (p.height - (0.21 - 0.17 * arena) * p.air - base) *
      ease(p.wet ? 5 + arena * 9 : 10);
    camera.aspect = aspect;
    camera.fov =
      52 +
      arena * 14 +
      speed * 5 +
      boost * 3 +
      4 * tube +
      Math.max(0, 1 - aspect) * 19;
    camera.updateProjectionMatrix();
    // A small quartering offset separates the two feet and exposes the deck.
    // Ease across the tail on heel-side turns so the board still points
    // into the bend, including during a quick reversal.
    const bias =
      (0.24 + 0.21 * Math.min(0, p.lean)) * (1 - onFoot) * Math.min(1, aspect);
    offset += (bias - offset) * ease(5);
    const angle =
      yaw -
      (1 - 0.91 * arena) *
        (offset * (1 - tube) + 0.18 * flight * Math.min(1, aspect));
    const back =
      2.25 +
      arena * 1.3 +
      0.28 * speed +
      0.34 * onFoot +
      0.2 * flight -
      0.31 * tube;
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    const y =
      base +
      1.42 +
      arena * (0.44 + 1.2 * T.MathUtils.smoothstep(p.height, 2, 6)) +
      0.73 * onFoot -
      0.1 * impact -
      0.08 * boost -
      0.54 * tube;
    target.set(p.x, p.height + 0.23, p.z);
    dir.set(-dx * back, y - target.y, -dz * back);
    ray.far = dir.length();
    ray.set(target, dir.normalize());
    hits.length = 0;
    ray.intersectObjects(obstacles, true, hits);
    const rise = hits.length ? 1.65 : 0;
    lift += (rise - lift) * ease(rise ? 13 : 3);
    camera.position.set(p.x - dx * back, y + lift, p.z - dz * back);
    const look = 0.91 - 0.48 * onFoot;
    camera.lookAt(
      p.x + Math.sin(yaw) * look,
      base + 0.34 + arena * 0.61,
      p.z + Math.cos(yaw) * look,
    );
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
  }
  function light(warm: number, glow: number) {
    sky.material.uniforms.sunset.value = warm;
    sky.material.uniforms.moon.value = glow;
    fog.color.copy(day).lerp(dusk, warm).lerp(night, glow);
    cloudMat.emissive.setHex(0x8fa9bc).multiplyScalar(0.72 * (1 - glow));
    high.copy(blue).lerp(zenith, glow);
  }
  return { camera, fog, sky, follow, light };
}
