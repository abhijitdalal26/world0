import * as T from "three";
import { facing, ground } from "./terrain";
import { siteUnit, type Island } from "./layout";
import { clay } from "./cast";
import { pilotEnabled } from "./people";
import pilot from "./islandPilot.json";

export const isStanding = (slug: string) =>
  pilotEnabled && pilot.includes(slug);

// One fixed waterfront spot per person. The model and contact shadow
// share an origin. The clickable tag follows the projected model bounds.
export function standingFigures(scene: T.Scene, refresh: () => void) {
  const figures = new Map<string, T.Group>();
  let disposed = false;
  const bounds = new T.Box3(),
    point = new T.Vector3();
  function clear() {
    for (const item of figures.values()) item.visible = false;
  }
  function place(
    slug: string,
    i: Island,
    button: HTMLButtonElement,
    camera: T.Camera,
    w: number,
    h: number,
    occupied: number[][],
  ) {
    if (!isStanding(slug)) return false;
    let group = figures.get(slug);
    if (!group) {
      const target = new T.Group();
      target.name = "Standing " + slug;
      figures.set(slug, target);
      import("three/examples/jsm/loaders/GLTFLoader.js")
        .then(({ GLTFLoader }) =>
          new GLTFLoader().loadAsync("./models/standing/" + slug + ".glb"),
        )
        .then(({ scene: model }) => {
          if (disposed) return;
          clay(model);
          model.traverse((n) => {
            if (!(n instanceof T.Mesh)) return;
            for (const m of [n.material].flat()) {
              if (m instanceof T.MeshStandardMaterial) {
                m.emissive.copy(m.color);
                m.emissiveIntensity = 0.34;
                m.roughness = Math.max(0.78, m.roughness);
              }
            }
          });
          bounds.setFromObject(model, true);
          const height = slug === "lex-fridman" ? 0.88 : 0.98;
          const factor = height / (bounds.max.y - bounds.min.y);
          model.scale.multiplyScalar(factor);
          model.position.y = -bounds.min.y * factor;
          const shade = new T.Mesh(
            new T.PlaneGeometry(0.72, 0.42),
            new T.ShaderMaterial({
              transparent: true,
              depthWrite: false,
              vertexShader:
                "varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
              fragmentShader:
                "varying vec2 v; void main(){float r=length(v-.5);gl_FragColor=vec4(.03,.085,.1,.46*(1.-smoothstep(.08,.5,r)));}",
            }),
          );
          shade.rotation.x = -Math.PI / 2;
          shade.position.y = 0.002;
          target.add(model, shade);
          target.visible = false;
          scene.add(target);
          refresh();
        })
        .catch(() => console.warn("Using portrait for", slug));
      return false;
    }
    if (!group.children.length) return false;
    const unit = siteUnit(i);
    const left = slug === "lex-fridman" || slug === "tim-cook";
    const angle = facing(i),
      x = left ? -1.07 : 1.07,
      z = 3.46;
    group.position.set(
      i.x + unit * (x * Math.cos(angle) + z * Math.sin(angle)),
      (ground + 0.006) * unit,
      i.z + unit * (z * Math.cos(angle) - x * Math.sin(angle)),
    );
    group.rotation.y = angle - 0.18;
    group.scale.setScalar(unit);
    group.visible = true;
    group.updateMatrixWorld(true);
    const model = group.children[0];
    let top = Infinity,
      bottom = -Infinity,
      minX = Infinity,
      maxX = -Infinity;
    model.traverse((n) => {
      if (!(n instanceof T.Mesh)) return;
      const geo = n.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const { min, max } = geo.boundingBox;
      for (let j = 0; j < 8; j++) {
        point
          .set(
            j & 1 ? max.x : min.x,
            j & 2 ? max.y : min.y,
            j & 4 ? max.z : min.z,
          )
          .applyMatrix4(n.matrixWorld)
          .project(camera);
        const u = ((point.x + 1) * w) / 2,
          v = ((1 - point.y) * h) / 2;
        top = Math.min(top, v);
        bottom = Math.max(bottom, v);
        minX = Math.min(minX, u);
        maxX = Math.max(maxX, u);
      }
    });
    const center = (minX + maxX) / 2;
    if (bottom - top < 12 || center < 0 || center > w || top < 29 || top > h)
      return true;
    const half =
      w < 720
        ? slug === "jensen-huang"
          ? 45
          : 36
        : slug === "jensen-huang"
          ? 54
          : 44;
    // Slide the label independently of the feet when two visitors are close.
    const offset = [0, -12, 12, -24, 24, -38, 38].find(
      (delta) =>
        center + delta - half >= 0 &&
        center + delta + half <= w &&
        !occupied.some(
          ([u, v, a, b]) =>
            Math.abs(center + delta - u) < half + a &&
            Math.abs(top - 18 - v) < 12 + b,
        ),
    );
    const high = top - 6;
    button.style.setProperty("--tag-shift", (offset ?? 0) + "px");
    button.style.setProperty(
      "--tag-rise",
      offset === undefined ? "-26px" : "0px",
    );
    button.hidden = false;
    button.classList.add("standingPin");
    button.style.setProperty("--hit", Math.round(bottom - high) + "px");
    button.style.transform =
      "translate(" +
      Math.round(center) +
      "px," +
      Math.round(bottom) +
      "px) translate(-50%,-100%)";
    occupied.push([
      center + (offset ?? 0) / 2,
      (high - 24 + bottom) / 2,
      Math.max(half + Math.abs(offset ?? 0) / 2, (maxX - minX) / 2),
      (bottom - high + 24) / 2,
    ]);
    return true;
  }
  function dispose() {
    disposed = true;
    for (const item of figures.values()) {
      item.removeFromParent();
      item.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) m.dispose();
        }
      });
    }
  }
  return { clear, place, dispose };
}
