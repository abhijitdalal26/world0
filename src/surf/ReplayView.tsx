import { useEffect, useRef } from "react";
import type { Clip } from "./replay";
import "./replay.css";

export function Replay({ clip, close }: { clip: Clip; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const box = dialog.current!,
      canvas = screen.current!,
      ctx = canvas.getContext("2d")!;
    box.showModal();
    const frames = clip.frames,
      start = frames[0].at,
      stop = frames[frames.length - 1].at;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let time = start,
      last = 0,
      idx = 0,
      raf = 0,
      disposed = false;
    const image = new Image();
    let url = "";
    function project() {
      if (disposed) return;
      url = URL.createObjectURL(frames[idx].blob);
      image.src = url;
    }
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (disposed) return;
      if (canvas.width !== image.width || canvas.height !== image.height) {
        canvas.width = image.width;
        canvas.height = image.height;
      }
      ctx.drawImage(image, 0, 0);
      raf = requestAnimationFrame(advance);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (!disposed) raf = requestAnimationFrame(advance);
    };
    function advance(now: number) {
      const focus = reduced ? 0 : Math.exp(-(((time - clip.peak) / 0.62) ** 2));
      time += Math.min(0.1, (now - (last || now)) / 1000) * (1 - 0.39 * focus);
      last = now;
      canvas.style.transform = "scale(" + (1 + 0.052 * focus) + ")";
      const old = idx;
      if (time > stop + 0.55) {
        time = start;
        idx = 0;
      }
      while (idx + 1 < frames.length && frames[idx + 1].at <= time) idx++;
      if (idx !== old) project();
      else raf = requestAnimationFrame(advance);
    }
    project();
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      URL.revokeObjectURL(url);
      box.close();
    };
  }, [clip]);
  return (
    <dialog
      ref={dialog}
      aria-label="Instant replay"
      className="surfReplay"
      onCancel={close}
    >
      <canvas ref={screen} />
      <span>Replay · {clip.title}</span>
      <button autoFocus onClick={close}>
        Resume ride
      </button>
    </dialog>
  );
}
