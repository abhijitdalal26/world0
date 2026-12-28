import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  BookOpen,
  Crosshair,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sun,
  Music,
  Music2,
  Clock3,
  Sunset,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import type { Lighting } from "../lighting";
import { rideHud } from "./rideScore";
import "./mapRide.css";
export function SurfboardButton({
  riding,
  withHeader,
  toggle,
}: {
  riding: boolean;
  withHeader: boolean;
  toggle: () => void;
}) {
  return (
    <button
      className={"atlasBoard" + (withHeader && !riding ? " withHeader" : "")}
      aria-label={riding ? "End ride" : "Surfboard"}
      title={riding ? "Return to map controls (Esc)" : "Surfboard"}
      aria-pressed={riding}
      onClick={toggle}
    >
      <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
        <g transform="rotate(37 18 18)">
          <path
            d="M18 2C10 9 10 23 14.5 32L18 30.7 21.5 32C26 23 26 9 18 2Z"
            fill="#ffde9b"
            stroke="#184854"
            strokeWidth="1.7"
          />
          <path d="m12.7 16.5 10.1-5.3 1 3.3-11.7 6.1Z" fill="#198e87" />
          <path d="m12.4 22.2 11.6-6-.1 2.5-10.9 5.7Z" fill="#ee784c" />
          <path d="m15.4 26.5 5.1-2.6-.6 4.3-3.5 1Z" fill="#214750" />
        </g>
      </svg>
    </button>
  );
}
function RideGuide({ input }: { input: RideInput }) {
  const hud = useSyncExternalStore(rideHud.subscribe, rideHud.getSnapshot);
  const [open, setVisible] = useState(false);
  function setOpen(show: boolean) {
    input("Guide", show);
    setVisible(show);
  }
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function closeOutside(e: PointerEvent) {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    }
    function closeGuide(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      // The map otherwise interprets Escape as ending the ride.
      e.stopPropagation();
      setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside, true);
    window.addEventListener("keydown", closeGuide, true);
    return () => {
      document.removeEventListener("pointerdown", closeOutside, true);
      window.removeEventListener("keydown", closeGuide, true);
    };
  }, [open]);
  return (
    <div ref={panel}>
      <button
        aria-expanded={open}
        aria-controls="ride-guide"
        onClick={() => setOpen(!open)}
      >
        {open ? <X /> : <BookOpen />} Tricks
      </button>
      {open && (
        <div id="ride-guide">
          <b>Surf tricks</b> <span className="ridePaused">Paused</span>
          <label className="rideAssist">
            <input
              type="checkbox"
              checked={hud.automatic}
              onChange={(e) => rideHud.setAutomatic(e.target.checked)}
            />
            Automatic tricks
          </label>
          <dl>
            <dt>Auto</dt>
            <dd>
              Ride forward. Skim a breaking crest for a floater or hit a steep
              lip at speed for an air. Jump manually any time.
            </dd>
            <dt>Barrel</dt>
            <dd>
              When a big wave curls, steer along the opening. Stay under the lip
              and ride out.
            </dd>
            <dt>Jump</dt>
            <dd>
              Hold <span className="rideKeyboard">Space</span>
              <span className="rideMobile">Jump</span> and release at the crest.
            </dd>
            <dt>Spin</dt>
            <dd>Steer in the air. Release when 180° or 360° appears.</dd>
            <dt>Grab</dt>
            <dd>
              Hold <span className="rideKeyboard">Space</span>
              <span className="rideMobile">Jump</span> again in the air.
            </dd>
            <dt>Cutback</dt>
            <dd>Carve a wide turn at speed, then turn hard the other way.</dd>
          </dl>
          <p>
            Link three aerial landings or cutbacks less than six seconds apart.
            Keep riding forward for a four-second speed boost.
          </p>
          <details>
            <summary>Ride stats</summary>
            Score {hud.score.toLocaleString()} &middot; Best{" "}
            {hud.best.toLocaleString()}
          </details>
        </div>
      )}
    </div>
  );
}

type RideInput = (key: string, pressed: boolean) => void;

function RidePad({
  code,
  label,
  input,
}: {
  code: string;
  label: string;
  input: RideInput;
}) {
  // Changing from Jump to Back can unmount a held button before capture ends.
  const release = useRef<(() => void) | null>(null);
  function stop() {
    release.current?.();
    release.current = null;
  }
  useEffect(() => stop, []);
  return (
    <button
      aria-label={label}
      onPointerDown={(e) => {
        if (release.current || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        input(code, true);
        release.current = () => input(code, false);
      }}
      onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      {code === "KeyA" ? (
        <ChevronLeft />
      ) : code === "KeyD" ? (
        <ChevronRight />
      ) : (
        label
      )}
    </button>
  );
}

export function RideControls({
  status,
  lighting,
  setLighting,
  input,
}: {
  status: string;
  lighting: Lighting;
  setLighting: (value: Lighting) => void;
  input: RideInput;
}) {
  const hud = useSyncExternalStore(rideHud.subscribe, rideHud.getSnapshot);
  const surfing = status === "Surfing";
  const trick = hud.move || hud.air || hud.barrel || hud.message;
  const next = (
    { Auto: "Night", Night: "Day", Day: "Sunset", Sunset: "Auto" } as const
  )[lighting];
  const LightIcon = { Night: Moon, Day: Sun, Auto: Clock3, Sunset }[next];
  return (
    <div className="travelHud">
      <div className="rideReadout">
        <div className="rideFeedback" role="status" aria-atomic="true">
          {trick && (
            <div
              key={hud.air ? "air" : trick}
              className={
                hud.offAxis || (hud.wipeout && !hud.air) ? "rideMiss" : ""
              }
            >
              {trick}
            </div>
          )}
        </div>
        {hud.boost > 0 && (
          <div className="rideCombo">
            <Zap /> Boost {hud.boost}s
          </div>
        )}
      </div>

      <div className="rideTools">
        {!surfing && (
          <button title="Center walking camera" aria-label="Center walking camera" onClick={() => input("Center", true)}>
            <Crosshair />
          </button>
        )}
        <RideGuide input={input} />
        <button
          title={`Lighting · ${lighting}. Switch to ${next}`}
          aria-label={`Switch to ${next}`}
          onClick={() => setLighting(next)}
        >
          <LightIcon />
        </button>
        <button
          title="Island Current · Music"
          aria-label="Surf music"
          aria-pressed={hud.music}
          onClick={() => input("Music", true)}
        >
          {hud.music ? <Music2 /> : <Music />}
        </button>
        <button
          title="Surf sounds"
          aria-label="Surf sounds"
          aria-pressed={hud.sound}
          onClick={() => input("Sound", true)}
        >
          {hud.sound ? <Volume2 /> : <VolumeX />}
        </button>
      </div>

      <div className="rideHints">
        <strong role="status" hidden={surfing}>
          {status}
        </strong>
        {surfing && hud.charge > 0 && (
          <div
            className="rideCharge"
            aria-label="Jump charge"
            role="meter"
            aria-valuenow={Math.round(hud.charge * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ transform: "scaleX(" + hud.charge + ")" }} />
          </div>
        )}
        <div className="rideKeyboard">
          <kbd>W</kbd> {surfing ? "Ride" : "Walk"}
          <kbd>A</kbd>
          <kbd>D</kbd> Steer
          {surfing ? (
            <>
              <kbd>Space</kbd> Hold, release to jump
            </>
          ) : (
            <>
              <kbd>S</kbd> Back <kbd>Drag</kbd> Look <kbd>Scroll</kbd> Zoom
            </>
          )}
        </div>
      </div>

      <div className="travelTouch">
        <RidePad code="KeyA" label="Left" input={input} />
        <RidePad code="KeyD" label="Right" input={input} />
        <RidePad code="KeyW" label="Forward" input={input} />
        {surfing ? (
          <RidePad key="jump" code="Space" label="Jump" input={input} />
        ) : (
          <RidePad key="back" code="KeyS" label="Back" input={input} />
        )}
      </div>
    </div>
  );
}
