import { useEffect, useRef, useState } from "react";
import { X, RotateCw, Pause, Play, Bot } from "lucide-react";
import * as T from "three";

export function GuidePortrait() {
  const dialog = useRef<HTMLDialogElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("Loading Volt…");
  const [play, setPlay] = useState(
    !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const animate = useRef(play);
  animate.current = play;
  useEffect(() => {
    if (!open) return;
    const dlg = dialog.current!,
      el = canvas.current!;
    dlg.showModal();
    setStatus("Loading Volt…");
    let done = false,
      frame = 0,
      renderer: T.WebGLRenderer | undefined;
    const dispose = (model: T.Object3D) =>
      model.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
    let model: T.Group | undefined;
    async function start() {
      const { GLTFLoader } =
        await import("three/examples/jsm/loaders/GLTFLoader.js");
      if (done) return;
      const gltf = await new GLTFLoader().loadAsync("./models/Volt.glb");
      if (done) {
        dispose(gltf.scene);
        return;
      }
      model = gltf.scene;
      const scene = new T.Scene(),
        cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 40);
      const r = (renderer = new T.WebGLRenderer({
        canvas: el,
        alpha: true,
        antialias: true,
      }));
      r.setPixelRatio(Math.min(2, devicePixelRatio));
      const key = new T.DirectionalLight(0xffefe2, 2.2),
        rim = new T.DirectionalLight(0xafffff, 2.5);
      key.position.set(2, 4, 4);
      rim.position.set(-3, 3, -2);
      scene.add(
        model,
        key,
        rim,
        new T.HemisphereLight(0xfffaff, 0xd8e8ff, 1.9),
      );
      cam.position.set(0, 1.48, 5);
      cam.lookAt(0, 0.9, 0);
      const mixer = new T.AnimationMixer(model);
      gltf.animations.forEach((clip) => mixer.clipAction(clip).play());
      let last = performance.now(),
        angle = -0.29,
        drag: number | undefined;
      el.onpointerdown = (e) => {
        drag = e.clientX;
        el.setPointerCapture(e.pointerId);
      };
      el.onpointermove = (e) => {
        if (drag === undefined) return;
        angle += (e.clientX - drag) * 0.015;
        drag = e.clientX;
      };
      el.onlostpointercapture = () => {
        drag = undefined;
      };
      el.onkeydown = (e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          angle += e.key === "ArrowLeft" ? -0.25 : 0.25;
        }
      };
      function draw(now: number) {
        if (done) return;
        const w = el.clientWidth,
          h = el.clientHeight;
        if (w && h) {
          if (
            el.width !== Math.floor(w * r.getPixelRatio()) ||
            el.height !== Math.floor(h * r.getPixelRatio())
          ) {
            r.setSize(w, h, false);
            cam.top = Math.max(1.04, (0.87 * h) / w);
            cam.bottom = -cam.top;
            cam.right = (cam.top * w) / h;
            cam.left = -cam.right;
            cam.updateProjectionMatrix();
          }
          if (animate.current)
            mixer.update(Math.min(0.05, (now - last) / 1000));
          gltf.scene.rotation.y = angle;
          r.render(scene, cam);
        }
        last = now;
        frame = requestAnimationFrame(draw);
      }
      draw(last);
      setStatus("");
    }
    start().catch(() => {
      if (!done) setStatus("3D preview unavailable. Try reopening Volt.");
    });
    return () => {
      done = true;
      cancelAnimationFrame(frame);
      el.onpointerdown =
        el.onpointermove =
        el.onlostpointercapture =
        el.onkeydown =
          null;
      if (model) dispose(model);
      renderer?.dispose();
      dlg.close();
    };
  }, [open]);
  return (
    <>
      <button className="meetGuide" onClick={() => setOpen(true)}>
        <Bot />
        Meet Volt in 3D
      </button>
      {open && (
        <dialog
          ref={dialog}
          aria-label="Meet Volt"
          className="voltDialog"
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === dialog.current) setOpen(false);
          }}
        >
          <div>
            <div className="title">
              <h2>Volt</h2>
              <button
                className="icon"
                aria-label="Close Volt"
                onClick={() => setOpen(false)}
              >
                <X />
              </button>
            </div>
            <p>Tesla island · Circuit inspector</p>
            <div className="voltStage">
              <canvas
                ref={canvas}
                tabIndex={0}
                aria-label="Turn Volt with the left and right arrow keys"
              />
              {status && <span role="status">{status}</span>}
            </div>
            <footer>
              <span>
                <RotateCw size={15} />
                Drag to rotate
              </span>
              <button onClick={() => setPlay(!play)}>
                {play ? (
                  <>
                    <Pause />
                    Pause
                  </>
                ) : (
                  <>
                    <Play />
                    Play
                  </>
                )}
              </button>
            </footer>
          </div>
        </dialog>
      )}
    </>
  );
}
