import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type GlbClip = "Idle" | "Walk" | "Run" | "Surf";

export interface GlbSurferHandle {
  root: T.Group;
  ready: boolean;
  play(name: GlbClip, fadeSeconds?: number): void;
  update(dt: number): void;
  dispose(): void;
}

/**
 * Loads the Blender-exported rigged SkinnedMesh (`./models/surfer.glb`) with
 * smooth continuous deformation and real crossfading AnimationMixer clips.
 * Gracefully leaves `ready = false` until the GLB finishes loading.
 */
export function loadGlbSurfer(url = "./models/surfer.glb"): GlbSurferHandle {
  const root = new T.Group();
  root.name = "glb:surfer";

  let mixer: T.AnimationMixer | null = null;
  let current: T.AnimationAction | null = null;
  let currentName: GlbClip | null = null;
  let ready = false;
  let disposed = false;
  const actions = new Map<GlbClip, T.AnimationAction>();

  const loader = new GLTFLoader();
  loader.load(
    url,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      model.traverse((obj) => {
        if (obj instanceof T.Mesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });
      root.add(model);

      mixer = new T.AnimationMixer(model);
      for (const clip of gltf.animations) {
        const key = clip.name as GlbClip;
        const action = mixer.clipAction(clip);
        action.loop = T.LoopRepeat;
        actions.set(key, action);
      }
      ready = true;
      play(currentName ?? "Idle", 0);
    },
    undefined,
    (err) => {
      console.warn("Could not load rigged surfer GLB:", err);
    },
  );

  function play(name: GlbClip, fadeSeconds = 0.18) {
    currentName = name;
    if (!ready || !mixer) return;
    const next = actions.get(name);
    if (!next || next === current) return;
    next.reset().setEffectiveWeight(1).play();
    if (current) {
      if (fadeSeconds > 0) current.crossFadeTo(next, fadeSeconds, true);
      else current.stop();
    }
    current = next;
  }

  function update(dt: number) {
    mixer?.update(dt);
  }

  function dispose() {
    disposed = true;
    mixer?.stopAllAction();
    root.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) m.dispose();
    });
  }

  return {
    root,
    get ready() {
      return ready;
    },
    play,
    update,
    dispose,
  };
}
