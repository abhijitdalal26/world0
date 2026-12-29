import * as T from "three";
import { surface, type Ride } from "./ride";

// A fixed pool of water droplets. No per-drop objects, textures, or draw calls.
// Spray remains a visual consequence of the simulation, never a force on it.
export const sprayLimit = 160;
export function createSpray(
  scene: T.Object3D,
  random = Math.random,
  depth: (x: number, z: number) => number = () => 1,
  scale = 1,
  night = { value: 0 },
) {
  const coastal = scale < 1;
  const positions = new Float32Array(sprayLimit * 3);
  const velocity = new Float32Array(sprayLimit * 3);
  const style = new Float32Array(sprayLimit * 2); // physical size, faded opacity
  const life = new Float32Array(sprayLimit);
  const lifetime = new Float32Array(sprayLimit);
  const geometry = new T.BufferGeometry();
  const attribute = (array: Float32Array, size: number) =>
    new T.BufferAttribute(array, size).setUsage(T.DynamicDrawUsage);
  const pos = attribute(positions, 3),
    speed = attribute(velocity, 3),
    wet = attribute(style, 2);
  geometry.setAttribute("position", pos);
  geometry.setAttribute("motion", speed);
  geometry.setAttribute("droplet", wet);
  const screen = new T.Vector2(),
    pixelScale = { value: 1 };
  const material = new T.ShaderMaterial({
    uniforms: { pixelScale, night, scale: { value: scale } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float pixelScale,scale;
      attribute vec3 motion;
      attribute vec2 droplet;
      varying float alpha;
      varying vec2 axis;
      varying float stretch;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 v=mat3(modelViewMatrix)*motion;
        alpha=droplet.y;
        stretch=mix(.87,.43,smoothstep(.8,4.4,length(v.xy)/scale));
        axis=normalize(vec2(v.x+.0001,v.y));
        float diameter=droplet.x*pixelScale*projectionMatrix[1][1]/max(.1,-p.z);
        gl_PointSize=clamp(diameter,1.,19.);
        gl_Position=alpha>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float night;
      varying float alpha;
      varying vec2 axis;
      varying float stretch;
      void main() {
        vec2 q=2.*gl_PointCoord-1.;
        q.y=-q.y;
        float a=dot(q,axis), b=dot(q,vec2(axis.y,-axis.x));
        float d=length(vec2(a,b/stretch));
        float edge=1.-smoothstep(.20,1.,d);
        gl_FragColor=vec4(mix(vec3(.76,.95,.90),vec3(.32,.57,.82),night),alpha*edge);
        #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(geometry, material);
  points.name = "Rail spray droplets";
  points.frustumCulled = false;
  points.onBeforeRender = (renderer) => {
    pixelScale.value = renderer.getDrawingBufferSize(screen).y * 0.5 * scale;
  };
  scene.add(points);
  let cursor = 0,
    carry = 0;
  function flush() {
    pos.needsUpdate = speed.needsUpdate = wet.needsUpdate = true;
  }
  function clear() {
    life.fill(0);
    style.fill(0);
    cursor = carry = 0;
    flush();
  }
  function update(ride: Ride, dt: number, impact = 0) {
    // Age existing droplets first. Their height is world-space: when a
    // following swell catches falling spray it is absorbed, not left floating.
    const drag = Math.exp(-1.6 * dt);
    for (let j = 0; j < sprayLimit; j++) {
      if (life[j] <= 0) continue;
      const k = j * 3;
      life[j] = Math.max(0, life[j] - dt);
      velocity[k + 1] -= 9.8 * dt;
      velocity[k] *= drag;
      velocity[k + 2] *= drag;
      for (let a = 0; a < 3; a++) positions[k + a] += velocity[k + a] * dt;
      if (
        positions[k + 1] <=
        surface(positions[k], positions[k + 2], ride.elapsed).height *
          depth(positions[k], positions[k + 2]) -
          0.035
      )
        life[j] = 0;
      style[j * 2 + 1] = Math.min(1, life[j] / (lifetime[j] * 0.65)) * 0.88;
    }

    // Rail loading at speed ejects more water. A landing is a one-off plume.
    // Accumulate fractional emissions so rate is identical at 60/90 Hz.
    const pace = T.MathUtils.smoothstep(ride.speed, 2.2, 13),
      railLoad = Math.min(
        1.45,
        Math.abs(ride.lean) * pace + ride.sprayKick * 1.45,
      );
    if (ride.air || ride.recovery) carry = 0;
    else carry += (8 + 57 * pace + (coastal ? 170 : 104) * railLoad) * dt;
    const landing = T.MathUtils.clamp(impact, 0, 1);
    const regular = Math.floor(carry);
    carry -= regular;
    // A wipeout displaces water around the rider, while a clean landing
    // throws twin fans sideways from the long edges of the board.
    const wipeout = coastal && landing > 0 && ride.recovery > 0;
    const burst = landing
      ? wipeout
        ? 96
        : Math.ceil(12 + landing * (coastal ? 52 : 30))
      : 0;
    const dx = Math.sin(ride.heading),
      dz = Math.cos(ride.heading),
      yaw = coastal ? ride.lean * (0.09 + 0.11 * pace) : 0;
    for (let n = 0; n < regular + burst; n++) {
      const j = cursor++ % sprayLimit,
        k = j * 3,
        hit = n < burst;
      // Outside rail receives the stronger fan as the board changes direction.
      const side =
        !hit && random() < railLoad * 0.74
          ? -Math.sign(ride.lean)
          : random() < 0.5
            ? -1
            : 1;
      // Stronger pressure on the outside of a loaded rail: as the rider
      // carves, water peels farther up that side rather than being emitted
      // symmetrically from the same two spots at the tail.
      const pressure = hit ? 1 : 1 - side * ride.lean * 0.62;
      const fin = coastal && !hit && n % 4 === 0;
      const rail = side * (fin ? 0.112 : 0.21 + random() * 0.12),
        along = hit
          ? random() * 1.5 - 0.75
          : fin
            ? -0.92
            : -1.03 + random() * (0.26 + railLoad * pressure * 0.52);
      // A loaded board points farther into a turn than its velocity.
      // Move only the launch point with the deck. Shed water keeps its
      // momentum along the path even after the rider reverses the carve.
      const offset = rail + along * yaw;
      positions[k] = ride.x + dx * along + dz * offset;
      positions[k + 2] = ride.z + dz * along - dx * offset;
      const wave = surface(positions[k], positions[k + 2], ride.elapsed);
      const wetness = depth(positions[k], positions[k + 2]);
      if (wetness < 0.04) {
        life[j] = style[j * 2 + 1] = 0;
        continue;
      }
      positions[k + 1] = wave.height * wetness + 0.08;
      const force =
        (fin ? 0.46 : 1) *
        (0.7 +
          pace * 1.3 +
          railLoad * pressure * 2.6 +
          (hit ? 4.5 * landing : 0)) *
        (0.5 + 0.65 * random());
      // Advect some of the water with the board. It retains much less of
      // the travel velocity than the rider, so the fan naturally trails.
      const advection = ride.speed * (0.08 + 0.13 * pace);
      const sprayAngle = wipeout ? (random() - 0.5) * Math.PI : 0;
      const out = side * force * Math.cos(sprayAngle);
      const alongWake = advection + force * Math.sin(sprayAngle);
      velocity[k] = dz * out + dx * alongWake;
      velocity[k + 2] = -dx * out + dz * alongWake;
      // Launch relative to the *moving* local water surface. Subtracting
      // that motion from the resulting normal velocity gives the intended
      // positive lift, even when crossing a fast-moving crest or trough.
      const rise =
        wave.heightRate + wave.dx * velocity[k] + wave.dz * velocity[k + 2];
      velocity[k + 1] =
        rise * wetness +
        (coastal
          ? 0.9 * railLoad * pressure +
            (hit ? landing * (wipeout ? 2.4 : 1.3) : 0)
          : 0) +
        0.54 +
        pace * (1 - railLoad) * 0.48 +
        random() *
          (0.67 + railLoad * pressure * 0.9 + (hit ? 2.2 * landing : 0));
      life[j] = lifetime[j] = 0.26 + random() * 0.38;
      // Keep the same small point count and opacity. Broadening the fan
      // and streaking it along actual motion reads better than a white flash.
      style[j * 2] =
        0.047 +
        random() *
          (0.06 +
            pace * 0.025 +
            railLoad * pressure * 0.025 +
            (hit ? 0.045 * landing : 0));
      style[j * 2 + 1] = 0.88;
    }
    flush();
  }
  return { update, clear };
}
