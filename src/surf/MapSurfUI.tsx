import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Swords,
  Heart,
  BookOpen,
  Crosshair,
  ChevronsUp,
  Wind,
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
import { boardSkills } from "./powers";
import { BoardRack } from "./BoardRack";
import { rideHud } from "./rideScore";
import "./mapRide.css";
import "./rideActions.css";
import "./boardRack.css";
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
          <label className="rideAssist">
            <input
              type="checkbox"
              checked={hud.pickups}
              onChange={(e) => rideHud.setPickups(e.target.checked)}
            />
            Show ocean pickups
          </label>
          <button
            className="stormRide"
            disabled={hud.storm}
            onClick={() => {
              setOpen(false);
              input("Storm", true);
            }}
          >
            {hud.storm ? "Storm in progress" : "Ride a storm"}
          </button>
          <dl>
            <dt>Storms</dt>
            <dd>
              Storms pass through occasionally. Run with the wind for speed and
              expect steeper launches. The Kraken basin stays sheltered from the
              bigger waves.
            </dd>
            <dt>Movement</dt>
            <dd>
              Use WASD or the arrow keys. S slows the board or walks backward.
              Hold Shift to run forward on land. Escape closes this guide or
              exits the ride.
            </dd>
            <dt>Kraken</dt>
            <dd>
              K brings you to the red kraken beyond Alphabet. Aim at its head
              and fire a board skill or ocean power. Hold Ride into a gold tip
              to surf up the arm. Steer to leave the return current or stay on
              it to surf beneath an arch. Jump orange rings, steer through the
              gaps between purple ink streaks and carve across the turquoise
              undertow before the next slam. Ride away to leave.
            </dd>
            <dt>Board</dt>
            <dd>
              Press Q or tap your board skill. It recharges in 10 seconds.{" "}
              {boardSkills[hud.board].description}
            </dd>
            <dt>Power</dt>
            <dd>
              Ride through a glowing token. Press E or tap its name to use it.
              Carry one at a time.
            </dd>
            <dt>Glide</dt>
            <dd>
              Steer above the water for a few seconds. Leave room to land.
            </dd>
            <dt>Surge</dt>
            <dd>Accelerate for four seconds, even without paddling.</dd>
            <dt>High jump</dt>
            <dd>Launch off the water. Try selecting a flip before takeoff.</dd>
            <dt>Aerials</dt>
            <dd>
              Choose 1 for a backflip, 2 for a rodeo flip or 3 for an air
              reverse. On touch, tap the trick name. Charge a full jump at
              speed. Tap again to cancel.
            </dd>
            <dt>Auto</dt>
            <dd>
              Ride forward. Skim a breaking crest for a floater or hit a steep
              lip at speed for an air. Jump manually any time.
            </dd>
            <dt>Barrel</dt>
            <dd>
              Steer along the opening as the wave curls. Stay under the lip for
              half a second, then ride out into deep water. Keep moving forward
              to accelerate out of the barrel.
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
  const power = hud.stored ?? hud.active;
  const ability = boardSkills[hud.skill ?? hud.board];
  const boss = hud.boss;
  const Icon = power === "Surge" ? Zap : power === "Glide" ? Wind : ChevronsUp;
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

      {boss ? (
        <div className="krakenHealth" role="status">
          <div>
            <b>
              Red Kraken{" "}
              {boss.hp > 0 && (
                <small>
                  {boss.hp > 70 ? "I" : boss.hp > 40 ? "II" : "III"}
                </small>
              )}
            </b>
            <span>
              {[1, 2, 3].map((i) => (
                <Heart key={i} fill={boss.hearts >= i ? "#ff775d" : "none"} />
              ))}
            </span>
            <strong>{boss.seconds}s</strong>
          </div>
          <div className="krakenBar">
            <div style={{ width: boss.hp + "%" }} />
          </div>
          {boss.cue}
          {(!boss.hp || !boss.hearts) && (
            <button onClick={() => input("KeyK", true)}>
              {boss.hp ? "Retry" : "Replay"}
            </button>
          )}
        </div>
      ) : (
        <button
          className="krakenSail"
          title="Visit the Red Kraken beyond Alphabet"
          aria-label="Kraken"
          onClick={() => input("KeyK", true)}
        >
          <Swords />
          Kraken <kbd className="rideKeyboard">K</kbd>
        </button>
      )}
      <div className="rideTools">
        {!surfing && (
          <button
            title="Center walking camera"
            aria-label="Center walking camera"
            onClick={() => input("Center", true)}
          >
            <Crosshair />
          </button>
        )}
        <BoardRack equipped={hud.board} input={input} />
        <RideGuide input={input} />
        <button
          title={`Lighting · ${lighting}. Switch to ${next}`}
          aria-label={`Switch to ${next}`}
          onClick={() => setLighting(next)}
        >
          <LightIcon />
        </button>
        <button
          title="Adaptive soundtrack · Music"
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

      {surfing && (
        <div className="rideActions">
          <div className="rideAbilities">
            <button
              className="boardSkill"
              title={ability.description}
              aria-label={ability.name}
              disabled={hud.cooldown > 0}
              data-active={!!hud.skill}
              onClick={() => input("KeyQ", true)}
            >
              <Zap />{" "}
              {hud.blocked && !hud.stored ? "Find open water" : ability.name}
              {hud.cooldown > 0 ? (
                <span>{hud.cooldown}s</span>
              ) : (
                <kbd className="rideKeyboard">Q</kbd>
              )}
            </button>
            {power && (
              <button
                className="ridePower"
                data-power={power}
                aria-label={hud.stored ? "Use " + power : power + " active"}
                disabled={!hud.stored}
                onClick={() => input("KeyE", true)}
              >
                <Icon /> {hud.blocked ? "Find open water" : power}
                {hud.stored ? (
                  <kbd className="rideKeyboard">E</kbd>
                ) : hud.seconds > 0 ? (
                  <span>{hud.seconds}s</span>
                ) : null}
              </button>
            )}
          </div>
          <div className="rideAerials">
            {(["Backflip", "Rodeo flip", "Air reverse"] as const).map(
              (move, i) => (
                <button
                  key={move}
                  aria-label={move}
                  aria-pressed={hud.armed === move}
                  onClick={() => input("Digit" + (i + 1), true)}
                >
                  <kbd className="rideKeyboard">{i + 1}</kbd>
                  {move}
                </button>
              ),
            )}
          </div>
          {hud.armed && (
            <span className="rideArmed">
              {hud.armed} ready · Hold{" "}
              <span className="rideKeyboard">Space</span>
              <span className="rideMobile">Jump</span>
            </span>
          )}
        </div>
      )}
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
              <kbd>S</kbd> Brake <kbd>Space</kbd> Charge jump
            </>
          ) : (
            <>
              <kbd>S</kbd> Back <kbd>Shift</kbd> Run <kbd>Drag</kbd> Look{" "}
              <kbd>Scroll</kbd> Zoom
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
