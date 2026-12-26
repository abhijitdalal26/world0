import * as T from "three";
import { surface, type Ride } from "./ride";

// A fixed pool of water droplets. No per-drop objects, textures, or draw calls.
// Spray remains a visual consequence of the simulation, never a force on it.
export const sprayLimit = 160;
export function createSpray(scene: T.Scene, random = Math.random) {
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
    uniforms: { pixelScale },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float pixelScale;
      attribute vec3 motion;
      attribute vec2 droplet;
      varying float alpha;
      varying vec2 axis;
      varying float stretch;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 v=mat3(modelViewMatrix)*motion;
        alpha=droplet.y;
        stretch=.52+.28/(1.+length(v.xy));
        axis=normalize(vec2(v.x+.0001,v.y));
        float diameter=droplet.x*pixelScale*projectionMatrix[1][1]/max(.1,-p.z);
        gl_PointSize=clamp(diameter,1.,19.);
        gl_Position=alpha>0.?projectionMatrix*p:vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying float alpha;
      varying vec2 axis;
      varying float stretch;
      void main() {
        vec2 q=2.*gl_PointCoord-1.;
        q.y=-q.y;
        float a=dot(q,axis), b=dot(q,vec2(axis.y,-axis.x));
        float d=length(vec2(a,b/stretch));
        float edge=1.-smoothstep(.20,1.,d);
        gl_FragColor=vec4(vec3(.76,.95,.90),alpha*edge);
        #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(geometry, material);
  points.name = "Rail spray droplets";
  points.frustumCulled = false;
  points.onBeforeRender = (renderer) => {
    pixelScale.value = renderer.getDrawingBufferSize(screen).y * 0.5;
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
    for (let j = 0; j < sprayLimit; j++) {
      if (life[j] <= 0) continue;
      const k = j * 3;
      life[j] = Math.max(0, life[j] - dt);
      velocity[k + 1] -= 9.8 * dt;
      const drag = Math.exp(-1.6 * dt);
      velocity[k] *= drag;
      velocity[k + 2] *= drag;
      for (let a = 0; a < 3; a++) positions[k + a] += velocity[k + a] * dt;
      if (
        positions[k + 1] <=
        surface(positions[k], positions[k + 2], ride.elapsed).height - 0.035
      )
        life[j] = 0;
      style[j * 2 + 1] = Math.min(1, life[j] / (lifetime[j] * 0.65)) * 0.88;
    }

    // Rail loading at speed ejects more water. A landing is a one-off plume.
    // Accumulate fractional emissions so rate is identical at 60/90 Hz.
    const pace = T.MathUtils.smoothstep(ride.speed, 2.2, 13),
      railLoad = Math.abs(ride.lean) * pace;
    if (ride.air || ride.recovery) carry = 0;
    else carry += (8 + 52 * pace + 88 * railLoad) * dt;
    const landing = T.MathUtils.clamp(impact, 0, 1);
    const regular = Math.floor(carry);
    carry -= regular;
    const burst = landing ? Math.ceil(12 + landing * 30) : 0;
    const dx = Math.sin(ride.heading),
      dz = Math.cos(ride.heading);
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
      const rail = side * (0.17 + random() * 0.18),
        along = hit ? random() * 1.5 - 0.75 : -0.7 - random() * 0.32;
      positions[k] = ride.x + dx * along + dz * rail;
      positions[k + 2] = ride.z + dz * along - dx * rail;
      positions[k + 1] =
        surface(positions[k], positions[k + 2], ride.elapsed).height + 0.08;
      const force =
        (0.8 + pace * 1.0 + railLoad * 2.4 + (hit ? 4.8 * landing : 0)) *
        (0.5 + 0.65 * random());
      velocity[k] = side * dz * force + dx * ride.speed * 0.09;
      velocity[k + 2] = -side * dx * force + dz * ride.speed * 0.09;
      velocity[k + 1] = 0.65 + random() * (0.65 + force * 0.7);
      life[j] = lifetime[j] = 0.26 + random() * 0.38;
      // Smaller, different-sized droplets replace the old paper-white discs.
      style[j * 2] = 0.045 + random() * (0.075 + (hit ? 0.045 * landing : 0));
      style[j * 2 + 1] = 0.88;
    }
    flush();
  }
  return { update, clear };
}
