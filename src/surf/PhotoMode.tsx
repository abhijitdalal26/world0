import { useRef, useEffect, useState } from "react";
export function PhotoMode({
  input,
  exit,
}: {
  input: (key: string, pressed: boolean) => void;
  exit: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const box = dialog.current!;
    box.showModal();
    const keys = (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") {
        e.preventDefault();
        box.close();
      }
    };
    window.addEventListener("keydown", keys, true);
    return () => {
      window.removeEventListener("keydown", keys, true);
    };
  }, []);
  return (
    <dialog
      className="surfPhoto"
      ref={dialog}
      aria-label="Photo mode"
      onClose={() => {
        input("Photo", false);
        exit();
      }}
    >
      <label>
        Orbit
        <input
          type="range"
          min="-180"
          max="180"
          defaultValue="0"
          onChange={(e) => input("PhotoOrbit:" + e.target.value, true)}
        />
      </label>
      <label>
        Zoom
        <input
          type="range"
          min="70"
          max="220"
          defaultValue="100"
          onChange={(e) => input("PhotoZoom:" + e.target.value, true)}
        />
      </label>
      <button
        onClick={() => {
          try {
            input("PhotoSave", true);
          } catch {
            setFailed(true);
          }
        }}
      >
        {failed ? "Save failed" : "Save photo"}
      </button>
      <button onClick={() => dialog.current?.close()}>Resume</button>
    </dialog>
  );
}
