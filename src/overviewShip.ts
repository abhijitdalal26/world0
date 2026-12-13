import * as T from "three";
import { type Island, siteUnit } from "./layout";
import { ground } from "./terrain";

// At atlas scale the island mesh is replaced by a flat silhouette. Keep
// a readable miniature over the launch site using the same mission clock.
export function overviewPhase(phase: number) {
  const lift = T.MathUtils.smoothstep(phase, 15, 22);
  const landing = T.MathUtils.smoothstep(phase, 36, 49);
  return lift * (1 - landing);
}
export function overviewShip(
  camera: T.OrthographicCamera,
  island: Island | undefined,
  refresh: () => void,
) {
  const marker = new T.Group();
  marker.visible = false;
  camera.add(marker);
  const position = new T.Vector3();
  const track = new T.Group();
  const dot = new T.CircleGeometry(1, 10);
  const trail = new T.MeshBasicMaterial({
    color: 0xd6fbff,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  });
  for (let j = 1; j <= 7; j++) track.add(new T.Mesh(dot, trail));
  marker.add(track);
  let requested = false,
    disposed = false;
  let ship: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined;
  async function load() {
    requested = true;
    const { GLTFLoader } =
      await import("three/examples/jsm/loaders/GLTFLoader.js");
    const { scene } = await new GLTFLoader().loadAsync("./models/Starbase.glb");
    const skin = scene.getObjectByName("ShipSkin");
    if (!disposed && skin instanceof T.Mesh) {
      const geo = skin.geometry as T.BufferGeometry;
      geo.center();
      geo.computeBoundingBox();
      const height = geo.boundingBox!.max.y - geo.boundingBox!.min.y;
      geo.scale(1 / height, 1 / height, 1 / height);
      ship = new T.Mesh(
        geo,
        new T.MeshBasicMaterial({
          vertexColors: true,
          side: T.DoubleSide,
        }),
      );
      marker.add(ship);
      refresh();
    }
    scene.traverse((n) => {
      if (!(n instanceof T.Mesh)) return;
      if (n.geometry !== ship?.geometry) n.geometry.dispose();
      for (const material of [n.material].flat()) material.dispose();
    });
  }
  function update(
    w: number,
    h: number,
    span: number,
    phase: number,
    t: number,
    reduced: boolean,
    hidden: boolean,
  ) {
    marker.visible = false;
    if (hidden || !island || span <= 125 || reduced) return;
    const altitude = overviewPhase(phase);
    if (!altitude) return;
    position.set(island.x, ground * siteUnit(island), island.z).project(camera);
    const x = ((1 + position.x) * w) / 2,
      y = ((1 - position.y) * h) / 2;
    if (x < 0 || x > w || y < 0 || y > h) return;
    if (!requested)
      void load().catch(() => console.warn("Starship overview unavailable"));
    if (!ship) return;
    const strength =
      T.MathUtils.smoothstep(span, 125, 163) *
      T.MathUtils.smoothstep(altitude, 0, 0.15);
    const unit = span / w;
    const size = Math.min(62, w * 0.106, h * 0.093) * strength;
    // Ease the horizontal offset toward open water near the right edge.
    const side =
      1 - 2 * T.MathUtils.smoothstep(x, w - size * 2.4, w - size * 0.55);
    const rise =
      size * 0.74 +
      Math.min(50, island.r / unit) +
      altitude * Math.min(165, h * 0.22, Math.max(0, y - size * 1.5 - 60));
    const drift =
      altitude * (Math.min(58, w * 0.085) + 10 * Math.sin(t * 0.11));
    const dx = side * (size * 0.87 + drift);
    const dy = rise + altitude * 4 * Math.sin(t * 0.55);
    // Keep the orbiting satellite clear of the ship during a flyby.
    const sat = camera.getObjectByName("World satellite");
    if (sat?.visible) {
      const distance = Math.hypot(
        sat.position.x / unit - (x - w / 2 + dx),
        sat.position.y / unit - (h / 2 - y + dy),
      );
      const separation = size * 0.5 + Math.min(48, w * 0.068);
      sat.scale.multiplyScalar(
        T.MathUtils.smoothstep(distance, separation * 0.45, separation * 1.35),
      );
    }
    marker.position.set((x - w / 2) * unit, (h / 2 - y) * unit, -74);
    marker.scale.setScalar(unit);
    marker.visible = true;
    ship.scale.setScalar(size);
    ship.position.set(dx, dy, 0);
    ship.rotation.set(0.12, 0.15, -side * (0.1 + 0.74 * altitude));
    const end = 1 - (size * 0.63) / Math.hypot(dx, dy);
    track.visible = altitude > 0.12;
    trail.opacity = 0.63 * strength * altitude;
    track.children.forEach((point, j) => {
      const f = 0.18 + ((end - 0.18) * j) / 7;
      point.position.set(dx * f * f, dy * f, -1);
      point.scale.setScalar((0.85 + 0.09 * j) * strength);
    });
  }
  return {
    update,
    dispose() {
      disposed = true;
      marker.removeFromParent();
      dot.dispose();
      trail.dispose();
      ship?.geometry.dispose();
      ship?.material.dispose();
    },
  };
}
