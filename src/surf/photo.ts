import {
  Spherical,
  Vector3,
  type Object3D,
  type PerspectiveCamera,
} from "three";
export function photoCamera(
  camera: PerspectiveCamera,
  sky: Object3D,
  render: () => void,
) {
  const home = camera.clone(),
    target = new Vector3(),
    orbit = new Spherical(),
    skyHome = new Vector3();
  let active = false,
    angle = 0,
    zoom = 1;
  function draw() {
    camera.position
      .setFromSpherical(orbit)
      .applyAxisAngle(camera.up, angle)
      .multiplyScalar(zoom)
      .add(target);
    camera.lookAt(target);
    sky.position.copy(camera.position);
    render();
  }
  return {
    get active() {
      return active;
    },
    begin(root: Object3D) {
      if (active) return;
      active = true;
      home.copy(camera);
      skyHome.copy(sky.position);
      root.getWorldPosition(target);
      target.y += 0.8 * root.scale.y;
      orbit.setFromVector3(home.position.clone().sub(target));
      orbit.radius = Math.max(orbit.radius, 2 * root.scale.y, 0.35);
      angle = 0;
      zoom = 1;
      draw();
    },
    change(key: string) {
      if (!active) return;
      const [mode, n] = key.split(":");
      if (mode === "PhotoOrbit") angle = (Number(n) * Math.PI) / 180;
      if (mode === "PhotoZoom") zoom = 100 / Number(n);
      draw();
    },
    close() {
      if (!active) return;
      active = false;
      camera.position.copy(home.position);
      camera.quaternion.copy(home.quaternion);
      sky.position.copy(skyHome);
    },
  };
}
