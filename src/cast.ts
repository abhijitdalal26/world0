import * as T from "three";
import { facing, ground } from "./terrain";
import type { Island } from "./layout";

// Animated miniatures of the named leaders and the current visiting guest.
// Models are built in Blender (scripts/animate_figures.py) from the same
// figures as the profile renders, so each person matches their card.
// Leaders and the visiting guest all stand on their shore markers.
// Each person appears once: scene.ts places them on the marker spots and
// hides the flat marker image while the 3D figure is on screen.
export const LEADER_HEIGHT = 1.0, // island-local figure height
  GUEST_HEIGHT = 0.9,
  MODEL_HEIGHT = 3.15; // Blender units

const loader = import("three/examples/jsm/loaders/GLTFLoader.js").then(
  ({ GLTFLoader }) => new GLTFLoader(),
);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const rand = (a: number, b: number) => a + Math.random() * (b - a);

// Blender's render tone-mapping is softer and paler than a browser's. Match it so
// the 3D figures look like the clay renders on the profile cards.
const hsl = { h: 0, s: 0, l: 0 };
export function clay(model: T.Object3D) {
  const seen = new Set<T.Material>();
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (seen.has(m) || !(m instanceof T.MeshStandardMaterial)) continue;
      seen.add(m);
      m.color.getHSL(hsl);
      // Only light colours (skin, white shoes) get paler; dark clothes stay dark.
      const light = T.MathUtils.smoothstep(hsl.l, 0.3, 0.6);
      m.color.setHSL(
        hsl.h,
        hsl.s * (1 - 0.2 * light),
        hsl.l + (1 - hsl.l) * 0.16 * light,
      );
      m.metalness = Math.min(m.metalness, 0.1);
      m.roughness = Math.max(m.roughness, 0.7);
    }
  });
}

type Walker = {
  slug: string;
  guest: boolean;
  index: number;
  root: T.Group;
  model: T.Group;
  mixer: T.AnimationMixer;
  clips: Record<string, T.AnimationAction>;
  current: string;
  head?: T.Object3D;
  headBase: T.Quaternion;
  headYaw: number;
  headTarget: number;
  pitch: number;
  pitchTarget: number;
  materials: T.Material[];
  spot: [number, number] | null;
  yaw: number;
  until: number;
  waveAt: number;
  nextGlance: number;
  glanceUntil: number;
  fade: number;
};

export function cast(
  i: Island,
  slugs: { slug: string; guest: boolean }[],
  reduced: boolean,
  narrow: boolean,
  onLoad: () => void,
) {
  const g = new T.Group();
  g.name = "Cast";
  g.rotation.y = facing(i);
  g.scale.setScalar(i.r / 5);
  g.position.set(i.x, 0, i.z);
  g.visible = false;
  const walkers = new Map<string, Walker>();
  const zoom = narrow ? 1.5 : 1;
  let disposed = false,
    last = -1,
    greeted = -1e9;
  const axis = new T.Vector3(0, 1, 0);
  const turned = new T.Quaternion(),
    tilted = new T.Quaternion();
  const across = new T.Vector3(1, 0, 0);

  function play(w: Walker, name: string, fade = 0.3) {
    const next = w.clips[name];
    if (!next || w.current === name) return;
    next.reset().fadeIn(fade).play();
    w.clips[w.current]?.fadeOut(fade);
    w.current = name;
  }
  function release(obj: T.Object3D) {
    obj.removeFromParent();
    obj.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) m.dispose();
      }
    });
  }

  let leaderIndex = 0;
  slugs.slice(0, 4).forEach(({ slug, guest }) => {
    const index = guest ? -1 : leaderIndex++;
    loader
      .then((l) => l.loadAsync("./models/figures/" + slug + ".glb"))
      .then((gltf) => {
        if (disposed) return release(gltf.scene);
        const model = gltf.scene;
        const height = (guest ? GUEST_HEIGHT : LEADER_HEIGHT) * zoom;
        model.scale.setScalar(height / MODEL_HEIGHT);
        const root = new T.Group();
        root.add(model);
        clay(model);
        const materials: T.Material[] = [];
        model.traverse((o) => {
          if (!(o instanceof T.Mesh)) return;
          o.frustumCulled = false;
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            m.transparent = true;
            materials.push(m);
          }
        });
        const head = model.getObjectByName("Face") ?? undefined;
        const mixer = new T.AnimationMixer(model);
        const clips: Record<string, T.AnimationAction> = {};
        for (const clip of gltf.animations) clips[clip.name] = mixer.clipAction(clip);
        for (const once of ["Wave", "Nod"]) {
          clips[once]?.setLoop(T.LoopOnce, 1);
          if (clips[once]) clips[once].clampWhenFinished = true;
        }
        const w: Walker = {
          slug, guest, index, root, model, mixer, clips, current: "", head,
          headBase: head ? head.quaternion.clone() : new T.Quaternion(),
          headYaw: 0, headTarget: 0, pitch: 0, pitchTarget: 0, materials, spot: null, yaw: 0, until: 0,
          waveAt: 0, nextGlance: last + rand(6, 14), glanceUntil: 0, fade: 0,
        };
        play(w, "Idle", 0);
        if (reduced) mixer.setTime(0);
        root.visible = false;
        g.add(root);
        walkers.set(slug, w);
        onLoad();
      })
      .catch(() => console.warn("Figure unavailable: " + slug));
  });

  return {
    g,
    ready: () => walkers.size,
    has: (slug: string) => walkers.has(slug),
    // The scene says where each marker is, in island-local units; null hides it.
    place(slug: string, spot: [number, number] | null) {
      const w = walkers.get(slug);
      if (w) w.spot = spot;
    },
    // The first leader waves at the visitor; everyone else nods.
    greet(t: number) {
      if (reduced || t - greeted < 10) return;
      greeted = t;
      for (const w of walkers.values()) {
        w.until = t + 2.8;
        w.waveAt = t + 0.35 + Math.max(0, w.index) * 0.25;
      }
    },
    update(t: number, camYaw: number, show: number) {
      const dt = last < 0 ? 0 : Math.min(0.1, Math.max(0, t - last));
      last = t;
      g.visible = show > 0.01 && walkers.size > 0;
      if (!g.visible) return;
      const toCamera = wrap(camYaw - g.rotation.y);
      for (const w of walkers.values()) {
        w.root.visible = !!w.spot;
        if (!w.spot) continue;
        w.fade = Math.min(1, w.fade + dt * 1.8);
        const opacity = Math.min(w.fade, show);
        for (const m of w.materials) {
          m.opacity = opacity;
          m.depthWrite = opacity > 0.98;
        }
        w.root.position.set(w.spot[0], ground, w.spot[1]);
        if (!reduced) {
          // Mostly looking out over the island; every so often turn and look up at the visitor.
          const greeting = t < w.until;
          if (t > w.nextGlance && !greeting) {
            w.glanceUntil = t + rand(1.6, 2.4);
            w.nextGlance = t + rand(8, 15);
          }
          const looking = greeting || t < w.glanceUntil;
          const away = [0.55, -0.5, 0.4, -0.35][(w.index + 1) % 4];
          w.yaw += wrap(toCamera + (looking ? 0 : away) - w.yaw) * Math.min(1, dt * (looking ? 4 : 1.6));
          w.headTarget = looking ? T.MathUtils.clamp(wrap(toCamera - w.yaw), -1, 1) : -away * 0.35;
          w.pitchTarget = looking ? -0.2 : 0.04;
          if (w.waveAt && t >= w.waveAt) {
            w.waveAt = 0;
            play(w, !w.guest && w.index === 0 ? "Wave" : "Nod", 0.2);
          } else if (!greeting && (w.current === "Wave" || w.current === "Nod")) {
            play(w, "Idle", 0.35);
          }
        }
        w.root.rotation.y = w.yaw;
        w.headYaw += (w.headTarget - w.headYaw) * Math.min(1, dt * 6);
        w.pitch += (w.pitchTarget - w.pitch) * Math.min(1, dt * 5);
        if (w.head) {
          turned.setFromAxisAngle(axis, w.headYaw);
          tilted.setFromAxisAngle(across, w.pitch);
          w.head.quaternion.copy(turned).multiply(w.headBase).multiply(tilted);
        }
        w.mixer.update(reduced ? 0 : dt);
      }
    },
    dispose() {
      disposed = true;
      for (const w of walkers.values()) {
        w.mixer.stopAllAction();
        w.mixer.uncacheRoot(w.model);
        release(w.root);
      }
      walkers.clear();
      g.removeFromParent();
    },
  };
}
