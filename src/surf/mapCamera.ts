import * as T from "three";
import { den } from "./krakenPath";
import type { mapRider } from "./mapRider";

type Frame = ReturnType<ReturnType<typeof mapRider>["update"]>;
type Player = Omit<Frame, "finale"> & { finale?: number };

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
  let orbit = 0,
    elevation = 0,
    zoom = 1,
    clearance = 1;
  function lookAround(dx: number, dy: number) {
    orbit -= dx * 0.007;
    elevation = T.MathUtils.clamp(elevation + dy * 0.005, -0.32, 0.72);
  }
  function zoomStreet(delta: number) {
    zoom = T.MathUtils.clamp(zoom * Math.exp(delta * 0.001), 0.65, 2);
  }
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
    shoulder = new T.Vector3(),
    eye = new T.Vector3(),
    ray = new T.Raycaster(),
    dir = new T.Vector3();
  const hits: T.Intersection[] = [];
  function obstruction(
    from: T.Vector3,
    obstacles: T.Object3D[],
    margin: number,
  ) {
    ray.far = dir.subVectors(eye, from).length();
    ray.set(from, dir.normalize());
    hits.length = 0;
    ray.intersectObjects(obstacles, true, hits);
    return hits.length
      ? Math.max(0.01, (hits[0].distance - margin) / ray.far)
      : 1;
  }
  function follow(
    p: Player,
    aspect: number,
    dt: number,
    reset: boolean,
    reduced: boolean,
    obstacles: T.Object3D[],
  ) {
    const ease = (rate: number) => (reset ? 1 : -Math.expm1(-rate * dt));
    if (reset || p.wet) {
      orbit = elevation = 0;
      zoom = 1;
    }
    const size = p.size;
    camera.near = Math.min(0.035, size * 0.14);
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
      yaw +
      orbit * onFoot -
      (1 - 0.91 * arena) *
        (offset * (1 - tube) + 0.18 * flight * Math.min(1, aspect));
    const back = T.MathUtils.lerp(
      2.25 + arena * 1.3 + 0.28 * speed + 0.2 * flight - 0.31 * tube,
      size * 7 * zoom * Math.cos(elevation),
      onFoot,
    );
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    const y =
      base +
      T.MathUtils.lerp(
        1.42 +
          arena * (0.44 + 1.2 * T.MathUtils.smoothstep(p.height, 2, 6)) -
          0.1 * impact -
          0.08 * boost -
          0.54 * tube,
        size * (1.22 + zoom * (1.84 + 7 * Math.sin(elevation))),
        onFoot,
      );
    target.set(
      p.x,
      p.height + T.MathUtils.lerp(0.23, size * 1.24, onFoot),
      p.z,
    );
    eye.set(p.x - dx * back, y, p.z - dz * back);
    const center = obstruction(target, obstacles, size * 0.3);
    let limit = p.wet ? 1 : center;
    // A branch can cover a shoulder even with a clear line to the spine.
    // Skip both extra probes once the camera is already in close-up.
    if (!p.wet && obstacles.length) {
      for (let side = -1; side <= 1 && limit * zoom >= 0.4; side += 2) {
        const width = side * size * 0.29;
        shoulder.set(p.x + dz * width, target.y + size * 0.2, p.z - dx * width);
        limit = Math.min(limit, obstruction(shoulder, obstacles, size * 0.3));
      }
    }
    clearance = Math.min(limit, clearance + (limit - clearance) * ease(7));
    const rise = center < 1 && p.wet ? 1.65 : 0;
    lift += (rise - lift) * ease(rise ? 13 : 3);
    camera.position.copy(eye);
    camera.position.y += lift;
    camera.position.lerp(target, 1 - clearance);
    const look = T.MathUtils.lerp(0.91, size * 1.4, onFoot);
    const facing = yaw + orbit * onFoot;
    target.set(
      p.x + Math.sin(facing) * look,
      base + T.MathUtils.lerp(0.34 + arena * 0.61, size * 1.12, onFoot),
      p.z + Math.cos(facing) * look,
    );
    if (!reduced && p.finale != null && p.finale >= 0) {
      // Swing wide on the launch side to keep the escaping board and mantle in frame.
      const blend =
        T.MathUtils.smoothstep(p.finale, 0, 1.65) *
        (1 - T.MathUtils.smoothstep(p.finale, 3.9, 5.9));
      const dx = p.x - den.x,
        dz = p.z - den.z;
      const span = Math.hypot(dx, dz);
      const wide = (9 + span * 0.51) / Math.min(1, Math.max(0.52, aspect));
      shoulder.set(den.x + dx * 0.5, 1.6 + p.height * 0.42, den.z + dz * 0.5);
      target.lerp(shoulder, blend);
      // Clear the curling rear arm before settling beside the falling head.
      const sideAngle = den.yaw - 0.43;
      const overhead = 1 - T.MathUtils.smoothstep(p.finale, 1.4, 2.8);
      eye.set(
        shoulder.x + Math.cos(sideAngle) * wide,
        shoulder.y + wide * 0.48 + 6 * overhead,
        shoulder.z - Math.sin(sideAngle) * wide,
      );
      camera.position.lerp(eye, blend);
    }
    camera.lookAt(target);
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
  return {
    camera,
    fog,
    sky,
    follow,
    light,
    lookAround,
    zoomStreet,
    recenter() {
      orbit = elevation = 0;
      zoom = 1;
    },
    get closeUp() {
      return clearance * zoom < 0.4;
    },
  };
}
