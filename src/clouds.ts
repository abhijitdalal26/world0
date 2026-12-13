import * as T from "three";
import { Model } from "./terrain";
import { random, type Island } from "./layout";

// Repeat a wind field in world space so clouds stay in place as the map pans.
export function cloudField(
  scene: T.Scene,
  glow: { value: number },
  warm: { value: number },
) {
  const seed = random(784);
  const puff = new T.IcosahedronGeometry(1, 1);
  const wisps = [
    [-14, -6, 0.65],
    [12, 8, 0.58],
    [14, -9, 0.53],
    [-11, 10, 0.48],
  ].map(([x, z, size], k) => {
    const model = new Model();
    for (let j = -3; j <= 3; j++) {
      const radius = (0.45 + seed() * 0.27) * (1 - Math.abs(j) * 0.15);
      model.solid(
        puff,
        j * 0.45,
        radius * 0.27,
        seed() * 0.32,
        radius * 1.5,
        radius * 0.84,
        radius,
        "#ffffff",
        seed(),
      );
    }
    model.solid(
      puff,
      seed() * 0.6 - 0.3,
      0.48,
      0.07,
      0.83,
      0.53 + seed() * 0.38,
      0.69,
      "#ffffff",
    );
    const cloud = model.mesh(
      new T.ShaderMaterial({
        uniforms: { glow, warm },
        vertexShader: `
        varying float light;
        void main(){
          light = dot(normal,normalize(vec3(-.4,.94,-.2))) * .22 + position.y * .68;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
        }`,
        fragmentShader: `
        uniform float glow,warm;varying float light;
        void main(){
          gl_FragColor = vec4(mix(vec3(.71,.84,.94),vec3(1.),smoothstep(-.35,.67,light))*(vec3(1.)-glow*vec3(.68,.59,.35)-warm*vec3(0.,.23,.38)),1.);
        }`,
      }),
    );
    cloud.castShadow = cloud.receiveShadow = false;
    const shade = new T.Mesh(
      new T.PlaneGeometry(5.8, 2.95),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        vertexShader: `varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `varying vec2 p;void main(){gl_FragColor=vec4(.02,.23,.39,.22*(1.-smoothstep(.16,1.,length(p))));}`,
      }),
    );
    shade.rotation.x = -Math.PI / 2;
    scene.add(cloud, shade);
    return { cloud, shade, x, z, size, speed: 0.16 + 0.025 * (k % 5) };
  });
  puff.dispose();
  const wrap = (v: number, period: number) =>
    v - Math.round(v / period) * period;
  return (
    time: number,
    cam: { x: number; z: number; angle: number; yaw: number; span: number },
    nearby: Island[],
    hide: boolean,
  ) => {
    const extent = Math.max(1, cam.span / 38);
    const zoom = T.MathUtils.smoothstep(cam.span, 110, 165) * extent;
    for (const { cloud, shade, x, z, size, speed } of wisps) {
      const u = cam.x + wrap(x + time * speed - cam.x / extent, 48) * extent;
      const v =
        cam.z +
        wrap(z + 0.36 * Math.sin(time * 0.15 + x) - cam.z / extent, 36) *
          extent;
      let scale = hide ? 0 : size * zoom;
      // Both the projected silhouette and its soft shadow need open water.
      if (scale)
        for (const i of nearby) {
          const clearance = Math.hypot(i.x - u, i.z - v) - i.outer;
          scale = Math.min(scale, Math.max(0, (clearance - 0.18) / 2.32));
        }
      cloud.visible = shade.visible = scale > 0.22 * extent;
      if (!cloud.visible) continue;
      const height = 2.9 * extent + 0.08 * Math.sin(time + x);
      const offset = height / Math.tan(cam.angle);
      cloud.position.set(
        u + offset * Math.sin(cam.yaw),
        height,
        v + offset * Math.cos(cam.yaw),
      );
      cloud.scale.setScalar(scale);
      cloud.rotation.y = cam.yaw + 0.13 * Math.sin(x);
      shade.position.set(u + 0.29 * scale, 0.012, v + 1.18 * scale);
      shade.scale.setScalar(scale);
    }
  };
}
