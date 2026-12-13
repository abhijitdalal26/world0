import { animatedGuests, guestMotion, guestFigure } from "./guestMotion";
import { jointedFigure, leaderMotion, animatedLeaders } from "./leaderMotion";
import { batchFigure } from "./batchFigure";
import * as T from "three";
import { facing, ground } from "./terrain";
import { siteUnit, type Island } from "./layout";
import { clay } from "./cast";
import { people, guestFor } from "./people";

export function waterfrontSpot(index: number): [number, number, number] {
  // Two clear grass verges and the raised timber promenade between them.
  if (index === 3) return [-2.78, 3.02, 0.006];
  if (index === 2) return [0, 3.18, 0.084];
  return [
    (index % 2 ? -1 : 1) * 1.07,
    3.46 + 0.65 * Math.max(0, Math.floor((index - 1) / 2)),
    0.006,
  ];
}

// One fixed waterfront spot per person. The model and contact shadow
// share an origin. The clickable tag follows the projected model bounds.
export function standingFigures(
  scene: T.Scene,
  refresh: () => void,
  reduced = false,
) {
  const motions = new Map<
    T.Group,
    Pick<ReturnType<typeof leaderMotion>, "update">
  >();
  const visible = new Set<T.Group>();
  function animate(t: number, px: number, yaw: number) {
    for (const group of visible)
      motions.get(group)!.update(t, px * group.scale.x, yaw - group.rotation.y);
  }
  const figures = new Map<string, T.Group>();
  const assets = new Map<string, Promise<T.Group>>();
  const lastVisitor = new Map<string, string>();
  let disposed = false;
  const bounds = new T.Box3(),
    point = new T.Vector3();
  function clear() {
    visible.clear();
    for (const item of figures.values()) item.visible = false;
  }
  function place(
    slug: string,
    i: Island,
    button: HTMLButtonElement | undefined,
    index: number,
    guest: boolean,
    camera: T.Camera,
    w: number,
    h: number,
    occupied: number[][],
  ) {
    const key = i.company.id + "/" + slug;
    let group = figures.get(key);
    if (!group) {
      const target = new T.Group();
      target.name = "Standing " + slug;
      figures.set(key, target);
      const move =
        !reduced && (guest ? animatedGuests : animatedLeaders).includes(slug);
      let asset = assets.get(slug);
      if (!asset) {
        asset = import("three/examples/jsm/loaders/GLTFLoader.js")
          .then(({ GLTFLoader }) =>
            new GLTFLoader().loadAsync(
              (move ? "./models/figures/" : "./models/standing/") +
                slug +
                ".glb",
            ),
          )
          .then(({ scene }) => {
            const model = !move
              ? batchFigure(scene)
              : guest
                ? guestFigure(scene, slug)
                : jointedFigure(scene);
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
            return model;
          });
        assets.set(slug, asset);
      }
      asset
        .then((source) => {
          if (disposed) return;
          const model = source.clone();
          bounds.setFromObject(model, true);
          const height = guest ? 0.88 : 0.98;
          const factor = height / (bounds.max.y - bounds.min.y);
          model.scale.multiplyScalar(factor);
          model.position.y = -bounds.min.y * factor;
          if (move) {
            const direction = waterfrontSpot(index)[0] > 0 ? -1 : 1;
            motions.set(
              target,
              guest
                ? guestMotion(model, slug, direction)
                : leaderMotion(model, slug),
            );
          }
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
    const [x, z, floor] = waterfrontSpot(index);
    const angle = facing(i);
    group.position.set(
      i.x + unit * (x * Math.cos(angle) + z * Math.sin(angle)),
      (ground + floor) * unit,
      i.z + unit * (z * Math.cos(angle) - x * Math.sin(angle)),
    );
    group.rotation.y = angle - 0.18;
    group.scale.setScalar(unit);
    group.visible = true;
    if (motions.has(group)) {
      point.copy(group.position).project(camera);
      if (Math.abs(point.x) < 1.08 && Math.abs(point.y) < 1.2)
        visible.add(group);
    }
    if (!button) return true;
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
    if (bottom - top < 10 || maxX < 0 || minX > w || bottom < 0 || top > h)
      return true;
    const half =
      Math.ceil(
        (button.textContent?.trim().length ?? 10) * (w < 720 ? 2.65 : 3.3),
      ) + (w < 720 ? 8 : 12);
    const high = Math.max(32, top - 6);
    let shift = 0,
      rise = 0;
    // Keep the name's true screen rectangle reserved above the figure.
    tags: for (const dy of [0, -26, -52, -78]) {
      if (high + dy < 26) break;
      for (const dx of [0, -12, 12, -24, 24, -38, 38, -56, 56]) {
        if (center + dx - half < 0 || center + dx + half > w) continue;
        if (
          occupied.some(
            ([u, v, a, b]) =>
              Math.abs(center + dx - u) < half + a &&
              Math.abs(high + dy - 12 - v) < 12 + b,
          )
        )
          continue;
        shift = dx;
        rise = dy;
        break tags;
      }
    }
    button.style.setProperty("--tag-shift", shift + "px");
    button.style.setProperty("--tag-rise", rise + "px");
    button.hidden = false;
    button.classList.add("standingPin");
    button.style.setProperty("--hit", Math.round(bottom - high) + "px");
    button.style.transform =
      "translate(" +
      Math.round(center) +
      "px," +
      Math.round(bottom) +
      "px) translate(-50%,-100%)";
    occupied.push(
      [center + shift, high + rise - 12, half, 12],
      [center, (bottom + top) / 2, (maxX - minX) / 2, (bottom - top) / 2],
    );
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
  function show(
    i: Island,
    camera: T.Camera,
    w: number,
    h: number,
    occupied: number[][],
    buttons?: HTMLButtonElement[],
    guestButton?: HTMLButtonElement,
    visitor?: string,
    useModels = true,
  ) {
    const id = i.company.id,
      list = people[id] ?? [];
    if (visitor) lastVisitor.set(id, visitor);
    const guest =
      visitor ?? lastVisitor.get(id) ?? guestFor(id, 1)?.photo.split("/").pop();
    function draw(
      slug: string,
      index: number,
      button: HTMLButtonElement | undefined,
      isGuest: boolean,
    ) {
      if (
        (useModels &&
          place(slug, i, button, index, isGuest, camera, w, h, occupied)) ||
        !button
      )
        return;
      // Keep the portrait in the very same spot while the GLB is arriving.
      const [x, z, floor] = waterfrontSpot(index),
        a = facing(i),
        u = siteUnit(i);
      point
        .set(
          i.x + u * (x * Math.cos(a) + z * Math.sin(a)),
          (ground + floor) * u,
          i.z + u * (z * Math.cos(a) - x * Math.sin(a)),
        )
        .project(camera);
      const px = ((point.x + 1) * w) / 2,
        py = ((1 - point.y) * h) / 2;
      if (py > 0 && py < h && px > 0 && px < w) {
        button.style.transform =
          "translate(" +
          Math.round(px) +
          "px," +
          Math.round(py) +
          "px) translate(-50%,-100%)";
        button.hidden = false;
      }
    }
    list.forEach((p, k) =>
      draw(p.photo.split("/").pop()!, k, buttons?.[k], false),
    );
    if (guest) draw(guest, list.length, guestButton, true);
  }
  return { clear, show, dispose, animate };
}
