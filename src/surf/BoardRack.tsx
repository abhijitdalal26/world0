import { useEffect, useRef, useState } from "react";
import { Check, Layers, X } from "lucide-react";
import * as T from "three";
import { boardSkills } from "./powers";
import { atlasLivery, shortboard } from "./board";
import { trophyBoard, BOARDS, findBoard, type BoardId } from "./loadout";

// Render the same geometry and artwork as the playable boards. Do this once,
// only when the rack is opened, with no extra render loop during a ride.
const portraits = new Map<BoardId, string>();
function shootBoards(lineup: readonly ReturnType<typeof findBoard>[]) {
  if (lineup.every((b) => portraits.has(b.id))) return;
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  try {
    renderer.setSize(220, 660, false);
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-0.6, 0.6, 1.8, -1.8, 0.1, 10);
    camera.up.set(0, 0, 1);
    camera.position.set(0.88, 5, 0);
    camera.lookAt(0, 0, 0);
    const sun = new T.DirectionalLight(0xfff8ef, 2.1);
    sun.position.set(-3, 4, 3);
    scene.add(sun, new T.HemisphereLight(0xf6fdff, 0xafd9ff, 1.95));
    for (const preset of lineup) {
      if (portraits.has(preset.id)) continue;
      const board = shortboard(preset.id);
      atlasLivery(board);
      const center = new T.Box3()
        .setFromObject(board)
        .getCenter(new T.Vector3());
      board.position.z = -center.z;
      scene.add(board);
      renderer.render(scene, camera);
      portraits.set(preset.id, renderer.domElement.toDataURL("image/png"));
      scene.remove(board);
      board.traverse((p) => {
        if (p instanceof T.Mesh) {
          p.geometry.dispose();
          p.material.map?.dispose();
          p.material.dispose();
        }
      });
    }
  } finally {
    renderer.dispose();
    renderer.forceContextLoss();
  }
}

type Input = (key: string, down: boolean) => void;
export function BoardRack({
  equipped,
  trophy,
  input,
}: {
  equipped: BoardId;
  trophy: boolean;
  input: Input;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selection, select] = useState(equipped);
  const [open, setOpen] = useState(false);
  const board = findBoard(selection);
  const lineup = trophy ? [...BOARDS, trophyBoard] : BOARDS;
  const toggle = useRef<HTMLButtonElement>(null);
  function show() {
    try {
      shootBoards(lineup);
    } catch {
      /* Keep the text picker usable on low-memory GPUs. */
    }
    select(equipped);
    input("Guide", true);
    setOpen(true);
    dialog.current?.showModal();
  }
  function close(save: boolean) {
    dialog.current?.close();
    input("Guide", false);
    if (save) input("Board:" + selection, true);
    setOpen(false);
    toggle.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        e.preventDefault();
        close(false);
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [open]);
  return (
    <>
      <button
        ref={toggle}
        className="rackToggle"
        aria-label="Boards"
        title={"Boards · " + findBoard(equipped).label}
        onClick={show}
      >
        <Layers />
        <span>Boards</span>
      </button>
      <dialog
        className="boardRack"
        aria-labelledby="rackTitle"
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault();
          close(false);
        }}
        onClick={(e) => {
          if (e.target === dialog.current) close(false);
        }}
      >
        {open && (
          <section>
            <div className="rackHeader">
              <h2 id="rackTitle">Choose your board</h2>
              <button aria-label="Close boards" onClick={() => close(false)}>
                <X />
              </button>
            </div>
            <div
              className="rackLineup"
              style={{
                gridTemplateColumns: "repeat(" + lineup.length + ",1fr)",
              }}
            >
              {lineup.map((b) => (
                <button
                  key={b.id}
                  aria-label={b.label}
                  aria-pressed={selection === b.id}
                  onClick={() => select(b.id)}
                  style={{ borderBottomColor: b.accent }}
                >
                  {b.id === equipped && <Check aria-label="Equipped" />}
                  {portraits.has(b.id) && (
                    <img src={portraits.get(b.id)} alt="" draggable="false" />
                  )}
                  {b.label.split(" ")[0]}
                </button>
              ))}
            </div>
            <div className="rackInfo" aria-live="polite">
              <h3>{board.label}</h3>
              <span style={{ color: board.accent }}>{board.style}</span>
              <p>
                <b>{boardSkills[board.id].name}</b> &middot;{" "}
                {boardSkills[board.id].description}
              </p>
              <p>{board.description}</p>
              <p>{board.tradeoff}</p>
            </div>
            <button className="rackRide" onClick={() => close(true)}>
              {selection === equipped
                ? "Keep riding"
                : "Ride " + board.label.split(" ")[0]}
            </button>
          </section>
        )}
      </dialog>
    </>
  );
}
