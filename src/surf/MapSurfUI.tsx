import { Replay } from "./ReplayView";
import { lastReplay, subscribeReplay } from "./replay";
import { stuntSites } from "./stuntRuns";
import { oceanRegions } from "./oceanRegions";
import { weapons, moves } from "./weapons";
import { den, dens } from "./krakenPath";
import { coastStarts } from "./coastCourses";
import { buoyStart } from "./slalom";
import { dolphinStart } from "./dolphins";
import { airCourseName } from "./airCourses";
import { rampStarts } from "./polar";
import {
  type PointerEvent as PadEvent,
  memo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Camera,
  Play,
  Pause,
  Maximize2,
  Minimize2,
  Globe2,
  Map as MapIcon,
  Menu,
  Snowflake,
  Mountain,
  Rocket,
  TreePalm,
  Anchor,
  Swords,
  Waves,
  Leaf,
  Sailboat,
  Armchair,
  Shield,
  Bomb,
  Crown,
  BookOpen,
  Crosshair,
  ChevronsUp,
  ChevronsDown,
  Wind,
  ChevronUp,
  ChevronDown,
  ArrowUpFromLine,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sun,
  SlidersHorizontal,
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
import { defaultLevels, type Levels } from "./audioLevels";
import { rideHud } from "./rideScore";
import "./mapRide.css";
import "./rideActions.css";
import "./boardRack.css";
import { PhotoMode } from "./PhotoMode";
import "./rideDock.css";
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
      aria-label={riding ? "Return to World Zero" : "Surfboard"}
      title={riding ? "Return to World Zero" : "Surfboard"}
      aria-pressed={riding}
      onClick={toggle}
    >
      {riding ? (
        <Globe2 size={26} color="#137668" />
      ) : (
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
      )}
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
          <b>Tricks &amp; controls</b>{" "}
          <span className="ridePaused">Paused</span>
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
              disabled={hud.peaceful || !!hud.quiet}
              checked={hud.pickups && !hud.peaceful && !hud.quiet}
              onChange={(e) => rideHud.setPickups(e.target.checked)}
            />
            Show ocean pickups
          </label>
          <button
            className="stormRide"
            disabled={hud.storm || hud.peaceful || !!hud.quiet}
            onClick={() => {
              setOpen(false);
              input("Storm", true);
            }}
          >
            {hud.storm ? "Storm in progress" : "Ride a storm"}
          </button>
          <dl>
            <dt>Snowline</dt>
            <dd>
              Press N to visit the snowy coast of ExxonMobil Island or return to
              the tropics.
            </dd>
            <dt>Carving</dt>
            <dd>
              With automatic tricks on, hold forward and steer up the face for
              an off-the-lip turn. Reverse near the crest to snap, or release
              the turn at speed to slide the tail. Hold a deep turn downhill for
              a layback. Link opposite arcs for a roundhouse.
            </dd>
            <dt>Ramps</dt>
            <dd>
              Pick a fresh run from Ramps or search for a course on the surf
              map. Hold forward and line up with the arrows for automatic
              takeoff. Hold Shift for more speed.
            </dd>
            <dt>Relax</dt>
            <dd>
              R to sit and drift, P to paddle, C to cruise at sunset. Drag to
              look around while sitting. Press W to surf again.
            </dd>
            <dt>Storms</dt>
            <dd>
              Storms pass through occasionally. Run with the wind for speed and
              expect steeper launches. As the Kraken weakens, the waves grow
              taller. Aim for the calmer water at the gold tips.
            </dd>
            <dt>Movement</dt>
            <dd>
              <span className="rideKeyboard">
                Use WASD or the arrow keys. S slows the board or walks backward.
                Hold Shift to surf or paddle faster, or run forward on land. M
                opens the surf map. Drag with the mouse to look around while
                riding and release to follow the board. H toggles the controls.
                Escape closes this guide or pauses the ride.
              </span>
              <span className="rideMobile">
                Slide between the arrows to steer. Slide up from Forward to
                sprint. Slide right to Jump to charge at speed. Slide back or
                lift to launch. Hold Brake to slow down. While paddling, hold
                Faster. On land, hold Run to sprint.
              </span>
            </dd>
            <dt>Kraken</dt>
            <dd>
              Follow the red skull on the minimap. After each victory it moves
              to new open water. Choose Kraken in the mobile ride menu or press
              K to travel there. Hold F or the fire button to attack. Use
              Weapons or press V to switch between the gun and trident. Fire up
              close or in the air for a stronger shot. Press G for a heavy
              attack every seven seconds. Hits build charge. Press X at 100% for
              your ultimate. Follow the dashed gold line and ride up the
              shipwreck for a direct crown strike. Turn back when the boundary
              warning appears to keep your progress. Ride into any gold tip or
              land on its slope to climb. Stay on for a crown strike or jump off
              early. Skills and tricks return when you leave the arm. Steer to
              leave the return current or stay on it to surf beneath an arch.
              When the tentacles lift, hold Jump or Space. Release on the jump
              cue to clear the orange crest, or carve through a teal gap for
              speed. Steer through the gaps between purple ink streaks and carve
              across the turquoise undertow before the next slam. At speed,
              start a sharp turn just before a slam or undertow hits for a
              perfect dodge. When the crown is exposed, fire your weapon or ride
              a gold tip to unlock the Abyss Crown board. Ride away to leave.
            </dd>
            <dt>Battle pickups</dt>
            <dd>
              Surf through a bright marker and press E or tap the power. Blue
              Lightning targets the Kraken. Orange Blast sends out a shockwave.
              Green Aegis protects you for five seconds. Dim markers refill in 8
              to 12 seconds.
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
            <dt>Dive</dt>
            <dd>
              Submerge for four seconds. Steer underwater and burst out
              automatically.
            </dd>
            <dt>Glide</dt>
            <dd>
              Steer above the water for a few seconds. Leave room to land.
            </dd>
            <dt>Surge</dt>
            <dd>Accelerate for four seconds, even without paddling.</dd>
            <dt>High jump</dt>
            <dd>Launch high for extra airtime and automatic flips.</dd>
            <dt>Aerials</dt>
            <dd>
              Jump at speed. Straight launches favor backflips, hard carves
              favor rodeo flips and shorter jumps favor air reverses. Small hops
              stay level when there is too little time to rotate.
            </dd>
            <dt>Auto</dt>
            <dd>
              Ride forward. Skim a breaking crest for a floater or hit a steep
              lip at speed for an air. Jump manually any time.
            </dd>
            <dt>Courses</dt>
            <dd>
              Open Ramps to ride through rings, land in an oval, weave along a
              curved trail, or race through both arches. At Spinner Strait
              follow the dolphins east for three leaps.
            </dd>
            <dt>Transfer</dt>
            <dd>
              Use High jump to launch from a crest into the next wave. Carve
              into breaking foam and straighten out for a foam climb.
            </dd>
            <dt>Stunt runs</dt>
            <dd>
              Find a stunt on the surf map or start from Ramps. Hold forward and
              steer toward the crest. Automatic tricks time your jump. Hold Jump
              in the air to grab, then release to line up the landing. In
              Skyhook, jump from the skid and steer after the kite opens.
            </dd>
            <dt>Wave jumps</dt>
            <dd>
              Ride the white crest through Crest Ring or clear both Twin
              Arches in one leap. In Rebound, land the first jump straight
              and keep driving to catch the second wave. On Whitewater Line,
              ride along the foam before you launch. For manual jumps,
              hold Jump on the rise and release at each crest.
            </dd>
            <dt>Wind Bay</dt>
            <dd>
              Ride past the kite at Wind Bay to catch the wind. Build speed for
              an automatic jump or hold and release Jump. Steer left for a back
              roll, right for a kite loop or stay straight for a heli loop. A
              full charge adds a second roll, a loop with a roll or a late roll
              respectively. Hold Jump again in flight to extend your glide and
              steer. Keep jumping anywhere. Tap Release kite or press J to let
              go.
            </dd>
            <dt>Buoys</dt>
            <dd>
              Choose Buoy Bay in Ramps or find it on the surf map. Ride south
              through the gold lines in order for a burst of speed. Hold jump
              after the third pair and release at the fourth for an aerial.
            </dd>
            <dt>Barrel</dt>
            <dd>
              Steer along the opening as the wave curls. Stay under the lip for
              half a second, or 1.5 seconds for a longer boost, then exit. Keep
              moving forward to accelerate out of the barrel.
            </dd>
            <dt>Jump</dt>
            <dd>
              Tap for a hop, or hold <span className="rideKeyboard">Space</span>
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

const skillLabels = {
  abyss: "Crown",
  compass: "Guard",
  manta: "Dash",
  aurora: "Sail",
  daybreak: "Spring",
  vector: "Rush",
} as const;

type RideInput = (key: string, pressed: boolean) => void;

// A second touch may never generate a click while the first thumb is steering.
// Dispatch on press for pointers, keeping click activation for keyboard and AT.
function quickAction(input: RideInput, code: string) {
  return {
    onPointerDown(e: PadEvent<HTMLButtonElement>) {
      if (e.button === 0 && !e.currentTarget.disabled) input(code, true);
    },
    onClick(e: React.MouseEvent) {
      if (e.detail === 0) input(code, true);
    },
  };
}

const RidePads = memo(function RidePads({
  input,
  surfing,
  paddling,
}: {
  input: RideInput;
  surfing: boolean;
  paddling: boolean;
}) {
  // One finger can own both Forward and Jump. Keep each key down until
  // its last owner lifts, even when a second finger lands on the same pad.
  const contacts = useRef(
    new Map<number, { origin: string; keys: string[]; startY: number }>(),
  ).current;
  const [held, setHeld] = useState(new Set<string>());
  const active = useRef(held);
  function sync(cancelJump = false) {
    const next = new Set<string>();
    for (const touch of contacts.values())
      for (const key of touch.keys) next.add(key);
    for (const key of active.current) {
      if (!next.has(key))
        input(cancelJump && key === "Space" ? "CancelJump" : key, false);
    }
    for (const key of next) if (!active.current.has(key)) input(key, true);
    active.current = next;
    setHeld(next);
  }
  function clear() {
    contacts.clear();
    sync(true);
  }
  useEffect(() => {
    window.addEventListener("blur", clear);
    document.addEventListener("visibilitychange", clear);
    return () => {
      window.removeEventListener("blur", clear);
      document.removeEventListener("visibilitychange", clear);
      for (const key of active.current)
        input(key === "Space" ? "CancelJump" : key, false);
    };
  }, []);
  useEffect(() => {
    // Don't carry held jump or sprint across the shoreline.
    for (const [id, touch] of contacts) {
      if (
        touch.origin === "Space" ||
        touch.origin === "ShiftLeft" ||
        touch.origin === "KeyS"
      )
        contacts.delete(id);
      else if (touch.origin === "KeyW") touch.keys = ["KeyW"];
    }
    sync(true);
  }, [surfing]);
  function stop(e: PadEvent) {
    if (contacts.delete(e.pointerId)) sync(e.type !== "pointerup");
  }
  function move(e: PadEvent) {
    const touch = contacts.get(e.pointerId);
    if (!touch || !["KeyA", "KeyD", "KeyW"].includes(touch.origin)) return;
    const over = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLButtonElement>(".travelTouch button")?.dataset.key;
    // Use the captured Forward contact even above the pad. Crossing another
    // action button while sliding should never trigger that action.
    if (
      surfing &&
      touch.origin === "KeyW" &&
      !over &&
      touch.startY - e.clientY >= 30 &&
      !touch.keys.includes("Space")
    ) {
      if (!touch.keys.includes("ShiftLeft")) {
        touch.keys = ["KeyW", "ShiftLeft"];
        sync();
      }
      return;
    }
    if (!over || touch.keys.at(-1) === over) return;
    if (touch.origin === "KeyW") {
      if (over === "KeyW") touch.keys = ["KeyW"];
      else if (over === "Space" || over === "ShiftLeft")
        touch.keys =
          over === "Space" && touch.keys.includes("ShiftLeft")
            ? ["KeyW", "ShiftLeft", "Space"]
            : ["KeyW", over];
      else return;
    } else if (over === "KeyA" || over === "KeyD") touch.keys = [over];
    else return;
    sync();
  }
  function pad(code: string, label: string, icon?: React.ReactNode) {
    return (
      <button
        data-key={code}
        aria-label={label}
        aria-pressed={held.has(code)}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          contacts.set(e.pointerId, {
            origin: code,
            startY: e.clientY,
            keys: code === "ShiftLeft" && !paddling ? ["KeyW", code] : [code],
          });
          sync();
        }}
      >
        {icon ?? label}
      </button>
    );
  }
  return (
    <div
      className="travelTouch"
      onPointerMove={move}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      {pad("KeyA", "Left", <ChevronLeft />)}
      {pad("KeyD", "Right", <ChevronRight />)}
      {paddling ? (
        pad("ShiftLeft", "Faster")
      ) : (
        <>
          {pad(
            "KeyS",
            surfing ? "Brake" : "Back",
            <>
              <ChevronDown />
              {surfing ? "Brake" : "Back"}
            </>,
          )}
          {pad(
            "KeyW",
            "Forward",
            <>
              {surfing && held.has("ShiftLeft") ? (
                <ChevronsUp />
              ) : (
                <ChevronUp />
              )}
              {surfing && held.has("ShiftLeft") ? "Sprint" : "Forward"}
            </>,
          )}
          {surfing
            ? pad(
                "Space",
                "Jump",
                <>
                  <ArrowUpFromLine />
                  Jump
                </>,
              )
            : pad(
                "ShiftLeft",
                "Run",
                <>
                  <ChevronsUp />
                  Run
                </>,
              )}
        </>
      )}
    </div>
  );
});

const styles = {
  ice: ["Ice", Snowflake],
  bamboo: ["Bamboo", TreePalm],
  stone: ["Rock", Mountain],
  neon: ["Open ocean", Zap],
  rocket: ["SpaceX", Rocket],
  wreck: ["Shipwreck", Anchor],
} as const;
function RampMenu({ choose }: { choose: (id: string) => void }) {
  const active = dens.findIndex((d) => d.x === den.x && d.z === den.z);
  return (
    <>
      <strong>Ramps and courses</strong>
      <small>Start a fresh ride. Hold forward to launch.</small>
      <strong>Stunt runs</strong>
      {stuntSites.map((s) => (
        <button key={s.id} data-style="neon" onClick={() => choose(s.id)}>
          <Rocket />
          <span>{s.name}</span>
          <em>{s.tag}</em>
        </button>
      ))}
      <strong>Ocean regions</strong>
      {[...oceanRegions, dolphinStart, buoyStart, ...coastStarts].map((s) => (
        <button key={s.id} data-style="bamboo" onClick={() => choose(s.id)}>
          <Waves />
          <span>{s.name}</span>
          <em>{s.tag}</em>
        </button>
      ))}
      {rampStarts
        .filter((s) => s.style !== "wreck" || s.id === "wreck-" + active)
        .map((s) => {
          const [label, Icon] = styles[s.style];
          return (
            <button
              key={s.id}
              data-style={s.style}
              title={label + " ramp"}
              onClick={() => choose(s.id)}
            >
              <Icon />
              <span>{s.name}</span>
              <em>{airCourseName(s) ?? label}</em>
            </button>
          );
        })}
    </>
  );
}
function Trident() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 22V2m-3 4 3-4 3 4M4 5v5q0 4 8 4t8-4V5M2 8l2-3 2 3m12 0 2-3 2 3" />
    </svg>
  );
}
function RelaxMenu({
  input,
  surfing,
  dismiss,
}: {
  input: RideInput;
  surfing: boolean;
  dismiss: () => void;
}) {
  const hud = useSyncExternalStore(rideHud.subscribe, rideHud.getSnapshot);
  const [open, setOpen] = useState<false | "relax" | "ramps" | "weapons">(
    false,
  );
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    }
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", close, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", close, true);
    };
  }, [open]);
  function choose(key: string) {
    setOpen(false);
    dismiss();
    input(key, true);
  }
  const rest = hud.quiet;
  const label =
    rest === "sit"
      ? "Drifting"
      : rest === "paddle"
        ? "Paddling"
        : rest === "cruise"
          ? "Sunset cruise"
          : hud.peaceful
            ? "Peaceful"
            : "Relax";
  return (
    <div className="relax" ref={box}>
      <button
        aria-expanded={open === "relax"}
        aria-controls="relaxOptions"
        onClick={() => setOpen(open === "relax" ? false : "relax")}
      >
        {rest === "cruise" ? (
          <Sunset />
        ) : hud.peaceful ? (
          <Leaf />
        ) : hud.north ? (
          <Snowflake />
        ) : (
          <Waves />
        )}
        {label}
      </button>
      {!hud.boss && !rest && (
        <button
          className="rampPicker"
          aria-expanded={open === "ramps"}
          aria-controls="relaxOptions"
          onClick={() => setOpen(open === "ramps" ? false : "ramps")}
        >
          <ChevronsUp />
          Ramps
        </button>
      )}
      {!rest && surfing && !hud.peaceful && (
        <button
          className="weaponPicker"
          aria-label="Weapons"
          title="Weapons · V to switch"
          aria-controls="relaxOptions"
          aria-expanded={open === "weapons"}
          onClick={() => setOpen(open === "weapons" ? false : "weapons")}
        >
          {hud.weapon === "gun" ? <Crosshair /> : <Trident />}
          <span>Weapons</span>
        </button>
      )}
      {open === "weapons" && (
        <div id="relaxOptions" className="weaponOptions">
          <strong>Kraken weapons</strong>
          <small>
            <span className="rideKeyboard">Hold F to fire. Switch with V.</span>
            <span className="rideMobile">
              Tap a weapon to equip it. Hold its attack button to fire.
            </span>
          </small>
          {(["gun", "trident"] as const).map((id) => (
            <button
              key={id}
              aria-pressed={hud.weapon === id}
              onClick={() => choose("Weapon:" + id)}
            >
              {id === "gun" ? <Crosshair /> : <Trident />}
              <span>
                {weapons[id].name}
                <small>
                  {id === "gun"
                    ? "Rapid fire · 2 damage per shot"
                    : "Lightning · 4 damage, 6 up close"}
                </small>
              </span>
              {hud.weapon === id && <span aria-label="Equipped">✓</span>}
            </button>
          ))}
          <div className="attackList">
            <strong>{weapons[hud.weapon].name} attacks</strong>
            {(["basic", "close", "air", "heavy", "ultimate"] as const).map(
              (m, i) => (
                <div key={m}>
                  <span>{["F", "Close", "Air", "G", "X"][i]}</span>
                  {moves[hud.weapon][m].name}
                  <b>{moves[hud.weapon][m].damage} dmg</b>
                </div>
              ),
            )}
            <small>
              {hud.weapon === "gun"
                ? "Depth charge explodes on impact. Barrage launches nine shells."
                : "Tidal guard shields you for 2.5s. Tempest restores one health segment."}{" "}
              Hits fill your ultimate.
            </small>
          </div>
        </div>
      )}
      {open === "ramps" && !hud.boss && (
        <div id="relaxOptions" className="rampOptions">
          <RampMenu choose={choose} />
        </div>
      )}
      {open === "relax" && (
        <div id="relaxOptions">
          {surfing && !hud.boss && (
            <>
              {(
                [
                  ["KeyR", "Sit and drift", Armchair, "sit"],
                  ["KeyP", "Paddle", Sailboat, "paddle"],
                  ["KeyC", "Sunset cruise", Sunset, "cruise"],
                ] as const
              ).map(([key, title, Icon, mode]) => (
                <button
                  key={key}
                  disabled={!hud.canRest && !rest}
                  aria-pressed={rest === mode}
                  onClick={() => choose(key)}
                >
                  <Icon />
                  {title}
                  <kbd className="rideKeyboard">{key.slice(-1)}</kbd>
                </button>
              ))}
              {!hud.canRest && !rest && (
                <small>Land on the water to relax.</small>
              )}
            </>
          )}
          {!hud.boss && (
            <button onClick={() => choose("KeyN")}>
              {hud.north ? <Sun /> : <Snowflake />}
              {hud.north ? "Return to tropics" : "Visit Snowline"}
              <kbd className="rideKeyboard">N</kbd>
            </button>
          )}
          <button
            className="peaceToggle"
            role="switch"
            aria-checked={hud.peaceful}
            onClick={() => choose("Peaceful")}
          >
            <Leaf />
            Peaceful mode
            <span />
          </button>
          <small>
            {hud.boss
              ? "Leave the fight and explore calmly."
              : "Explore without battles, storms, power-ups or trick alerts."}
          </small>
        </div>
      )}
    </div>
  );
}

function RideMixer({
  input,
  last,
  back,
}: {
  input: RideInput;
  last: Levels;
  back: () => void;
}) {
  const hud = useSyncExternalStore(rideHud.subscribe, rideHud.getSnapshot);
  const levels = hud.levels;
  function apply(next: Levels) {
    rideHud.setLevels(next);
    input("Mix", true);
  }
  return (
    <section className="rideMixer" aria-label="Audio settings">
      <div className="mixHeader">
        <button onClick={back} aria-label="Back to ride menu">
          <ChevronLeft />
        </button>
        <strong>Audio</strong>
        <button
          onClick={() => {
            Object.assign(last, defaultLevels);
            apply(defaultLevels);
          }}
        >
          Reset
        </button>
      </div>
      {(
        [
          ["music", "Music", "Background soundtrack", Music2],
          ["surf", "Surf", "Waves, splashes and weather", Waves],
          ["effects", "Effects", "Tricks, pickups and combat", Volume2],
        ] as const
      ).map(([key, name, description, Icon]) => {
        const value = levels[key];
        const active = key === "music" ? hud.music : hud.sound;
        const muted = !active || value === 0;
        function change(n: number) {
          if (value) last[key] = value;
          apply({ ...levels, [key]: n });
        }
        return (
          <div className="mixRow" key={key}>
            <button
              aria-label={(muted ? "Unmute " : "Mute ") + name}
              title={(muted ? "Unmute " : "Mute ") + name}
              onClick={() => change(muted ? value || last[key] : 0)}
            >
              {muted ? <VolumeX /> : <Icon />}
            </button>
            <label>
              <span>
                {name}
                <b>{!active ? "Off" : value + "%"}</b>
              </span>
              <small>{description}</small>
              <input
                type="range"
                aria-label={name + " volume"}
                aria-valuetext={value + "%"}
                min={0}
                max={100}
                step={1}
                value={value}
                onChange={(e) => change(e.currentTarget.valueAsNumber)}
              />
            </label>
          </div>
        );
      })}
    </section>
  );
}
export function RideControls({
  endTravel,
  full,
  openChart,
  status,
  lighting,
  setLighting,
  input,
}: {
  endTravel: () => void;
  full: boolean;
  openChart: () => void;
  status: string;
  lighting: Lighting;
  setLighting: (value: Lighting) => void;
  input: RideInput;
}) {
  const hud = useSyncExternalStore(rideHud.subscribe, rideHud.getSnapshot);
  const surfing = status === "Surfing";
  const power = hud.stored ?? hud.active;
  const skillId = hud.skill ?? hud.board;
  const ability = boardSkills[skillId];
  const boss = hud.boss;
  const canAttack =
    boss && boss.hp > 0 && boss.hearts > 0 && hud.active !== "Dive";
  const Icon =
    power === "Aegis"
      ? Shield
      : power === "Blast"
        ? Bomb
        : power === "Lightning" || power === "Surge"
          ? Zap
          : power === "Glide"
            ? Wind
            : power === "Dive"
              ? ChevronsDown
              : ChevronsUp;
  const phase =
    !boss || !boss.hearts
      ? ""
      : !boss.hp
        ? "Channel clear"
        : boss.vulnerable
          ? "Crown exposed"
          : boss.hp > 70
            ? "Breakwater"
            : boss.hp > 40
              ? "Ink veil"
              : "Maelstrom";
  const clip = useSyncExternalStore(subscribeReplay, lastReplay);
  const [watch, setWatch] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [menu, showMenu] = useState<boolean | "audio">(false);
  const lastMix = useRef({ ...defaultLevels });
  const dock = useRef<HTMLDivElement>(null);
  const [hints, showHints] = useState(true);
  const pauseBox = useRef<HTMLDialogElement>(null);
  const send = useRef(input);
  send.current = input;
  const drawerOpen = !!menu;
  useEffect(() => {
    if (
      !drawerOpen ||
      !matchMedia("(pointer: fine) and (min-width: 701px)").matches
    )
      return;
    send.current("Drawer", true);
    return () => send.current("Drawer", false);
  }, [drawerOpen]);
  useEffect(() => {
    function pause() {
      const box = pauseBox.current;
      if (
        !box ||
        box.open ||
        document.querySelector("dialog[open],#ride-guide") ||
        !matchMedia("(pointer: fine) and (min-width: 701px)").matches
      )
        return;
      showMenu(false);
      send.current("Guide", true);
      box.showModal();
    }
    function visibility() {
      if (document.hidden) pause();
    }
    function key(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.defaultPrevented ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector("dialog[open],#ride-drawer")
      )
        return;
      if (
        e.key !== "Pause" &&
        (e.key !== "Escape" || document.fullscreenElement)
      )
        return;
      if (!matchMedia("(pointer: fine) and (min-width: 701px)").matches) return;
      e.preventDefault();
      e.stopPropagation();
      pause();
    }
    window.addEventListener("keydown", key, true);
    window.addEventListener("blur", pause);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", pause);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const [screenError, setScreenError] = useState(false);
  useEffect(() => {
    showHints(true);
    const timer = window.setTimeout(() => showHints(false), 7500);
    function recall(event: KeyboardEvent) {
      if (
        event.code !== "KeyH" ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        document.querySelector("dialog[open],#ride-guide") ||
        event.target instanceof HTMLInputElement
      )
        return;
      window.clearTimeout(timer);
      showHints((visible) => !visible);
    }
    window.addEventListener("keydown", recall);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", recall);
    };
  }, [surfing, hud.quiet, !!boss]);
  useEffect(() => {
    if (!menu) return;
    function outside(e: PointerEvent) {
      if (!dock.current?.contains(e.target as Node)) showMenu(false);
    }
    function escape(e: KeyboardEvent) {
      if (
        e.key !== "Escape" ||
        document.querySelector("dialog[open],#ride-guide,#relaxOptions")
      )
        return;
      e.stopPropagation();
      showMenu(menu === "audio");
    }
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape, true);
    };
  }, [menu]);
  const kit = moves[hud.weapon];
  const fireName =
    hud.weapon === "trident" && boss?.mode === "basic"
      ? "Trident"
      : kit[boss?.mode ?? "basic"].name;
  const trick = boss?.cast || hud.move || hud.air || hud.barrel || hud.message;
  const next = (
    { Auto: "Night", Night: "Day", Day: "Sunset", Sunset: "Auto" } as const
  )[lighting];
  if (watch && clip) return <Replay clip={clip} close={() => {
    input("Replay", false);
    setWatch(false);
  }} />;
  if (photo) return <PhotoMode input={input} exit={() => setPhoto(false)} />;
  const LightIcon = { Night: Moon, Day: Sun, Auto: Clock3, Sunset }[next];
  return (
    <div
      className="travelHud"
      data-rest={hud.quiet}
      data-peace={hud.peaceful || !!hud.quiet || undefined}
    >
      <dialog
        className="ridePause"
        aria-labelledby="pause-title"
        ref={pauseBox}
        onClose={() => input("Guide", false)}
        onKeyDown={(event) => {
          if (event.key === "Pause" && !event.repeat) pauseBox.current?.close();
        }}
      >
        <div className="pauseBrand">
          <Waves /> World Zero Surf
        </div>
        <h2 id="pause-title">Ride paused</h2>
        <button
          className="resumeRide"
          onClick={() => pauseBox.current?.close()}
        >
          <Play /> Resume
        </button>
        <button onClick={endTravel}>
          <Globe2 /> Return to World Zero
        </button>
      </dialog>
      <div className="rideDock" ref={dock}>
        <button
          aria-label="Ride menu"
          className="rideMenuToggle"
          aria-expanded={!!menu}
          aria-controls="ride-drawer"
          onClick={() => showMenu(!menu)}
        >
          {menu ? <X /> : <Menu />}
        </button>
        {menu && (
          <div
            id="ride-drawer"
            onClick={(e) => {
              if ((e.target as Element).closest(".rackRide,.stormRide"))
                showMenu(false);
            }}
          >
            {menu === "audio" ? (
              <RideMixer
                input={input}
                last={lastMix.current}
                back={() => showMenu(true)}
              />
            ) : (
              <>
                <RelaxMenu
                  input={input}
                  surfing={surfing}
                  dismiss={() => showMenu(false)}
                />
                <div className="rideTools">
                  {(!surfing || hud.quiet === "sit") && (
                    <button
                      title="Center camera"
                      aria-label={
                        surfing
                          ? "Center seated camera"
                          : "Center walking camera"
                      }
                      onClick={() => input("Center", true)}
                    >
                      <Crosshair />
                      Center
                    </button>
                  )}
                  {!boss && !hud.peaceful && !hud.quiet && (
                    <button
                      className="mobileKraken"
                      onClick={() => {
                        showMenu(false);
                        input("KeyK", true);
                      }}
                    >
                      <Swords />
                      Kraken
                    </button>
                  )}
                  <BoardRack
                    trophy={hud.trophy}
                    equipped={hud.board}
                    input={input}
                  />
                  {clip && <button onClick={()=>{
                    showMenu(false);
                    input("Replay",true);
                    setWatch(true);
                  }}>Last replay</button>}
                  <RideGuide input={input} />
                  <button
                    className="ridePauseButton"
                    onClick={() => {
                      showMenu(false);
                      input("Guide", true);
                      pauseBox.current?.showModal();
                    }}
                  >
                    <Pause /> Pause
                  </button>
                  {document.fullscreenEnabled && (
                    <button
                      className="rideFullscreen"
                      onClick={async () => {
                        try {
                          if (document.fullscreenElement)
                            await document.exitFullscreen();
                          else
                            await document.documentElement.requestFullscreen();
                          setScreenError(false);
                          showMenu(false);
                        } catch {
                          setScreenError(true);
                        }
                      }}
                    >
                      {full ? <Minimize2 /> : <Maximize2 />}
                      {screenError
                        ? "Retry fullscreen"
                        : full
                          ? "Exit fullscreen"
                          : "Fullscreen"}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      showMenu(false);
                      input("Photo", true);
                      setPhoto(true);
                    }}
                  >
                    <Camera />
                    Photo
                  </button>
                  <button
                    title="Surf map (M)"
                    onClick={() => {
                      showMenu(false);
                      openChart();
                    }}
                  >
                    <MapIcon />
                    Surf map
                  </button>
                  <button
                    title={`Lighting · ${lighting}. Switch to ${next}`}
                    aria-label={`Switch to ${next}`}
                    onClick={() => setLighting(next)}
                  >
                    <LightIcon />
                    Light · {lighting}
                  </button>
                  <button
                    className="audioToggle"
                    onClick={() => showMenu("audio")}
                  >
                    <SlidersHorizontal />
                    Audio
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
      {hud.kite && !menu && !hud.boss && !hud.quiet && surfing && (
        <button
          className="releaseKite"
          title="Release kite (J)"
          onClick={() => input("KeyJ", true)}
        >
          <Wind size={16} /> Release kite
        </button>
      )}
      <div className="rideRest">
        {hud.quiet && (
          <button className="stand" onClick={() => input("Stand", true)}>
            Resume surfing
          </button>
        )}
        {!hud.quiet &&
          !menu &&
          surfing &&
          !hud.kite &&
          hud.sunset &&
          !hud.boss &&
          hud.canRest && (
            <button className="sunInvite" onClick={() => input("KeyC", true)}>
              <Sunset />
              Enjoy the sunset
            </button>
          )}
      </div>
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
        <div
          className="krakenHealth"
          data-clear={!boss.hp}
          role="status"
          data-phase={phase}
        >
          {phase && (
            <section className="phaseCall" key={phase}>
              <small>
                {!boss.hp
                  ? "Red Kraken defeated"
                  : boss.vulnerable
                    ? "Final strike"
                    : boss.hp > 70
                      ? "The Red Kraken"
                      : boss.hp > 40
                        ? "Phase II"
                        : "Phase III"}
              </small>
              <strong>{phase}</strong>
              {!boss.hp && (
                <em>
                  <Crown /> Abyss Crown unlocked in Boards
                </em>
              )}
            </section>
          )}
          <div>
            <b>
              Red Kraken{" "}
              {boss.hp > 0 && (
                <small>
                  {boss.hp > 70 ? "I" : boss.hp > 40 ? "II" : "III"}
                </small>
              )}
            </b>
            <span
              className="riderVitals"
              role="meter"
              aria-label="Rider health"
              aria-valuenow={boss.hearts}
              aria-valuemin={0}
              aria-valuemax={3}
            >
              You{" "}
              {[1, 2, 3].map((i) => (
                <i key={i} data-full={boss.hearts >= i} />
              ))}
            </span>
            <strong>{boss.seconds}s</strong>
          </div>
          <div
            className="krakenBar"
            role="meter"
            aria-label="Kraken health"
            aria-valuenow={boss.hp}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div style={{ width: boss.hp + "%" }} />
          </div>
          {boss.hp > 0 && boss.cue}
          {(!boss.hp || !boss.hearts) && (
            <button onClick={() => input("KeyK", true)}>
              {boss.hp ? "Retry" : "Rematch"}
            </button>
          )}
        </div>
      ) : (
        !hud.peaceful &&
        !hud.quiet && (
          <button
            className="krakenSail"
            title="Visit the Red Kraken at the red skull in deep water"
            aria-label="Kraken"
            onClick={() => input("KeyK", true)}
          >
            <Swords />
            Kraken <kbd className="rideKeyboard">K</kbd>
          </button>
        )
      )}
      {surfing && !hud.onArm && !hud.peaceful && !hud.quiet && (
        <div className="rideActions">
          {canAttack && (
            <div className="specialMoves">
              <button
                className="heavyMove"
                disabled={boss.casting || !!boss.heavy}
                title={kit.heavy.name}
                aria-label={
                  kit.heavy.name + (boss.heavy ? ", " + boss.heavy + "s" : "")
                }
                {...quickAction(input, "KeyG")}
              >
                {hud.weapon === "gun" ? <Bomb /> : <Shield />}
                <span className="actionName">
                  {boss.ward
                    ? "Guard " + boss.ward + "s"
                    : boss.heavy
                      ? boss.heavy + "s"
                      : kit.heavy.name}
                </span>
                <span className="actionShort" aria-hidden="true">
                  {boss.ward || boss.heavy
                    ? (boss.ward || boss.heavy) + "s"
                    : hud.weapon === "gun"
                      ? "Depth"
                      : "Guard"}
                </span>
                <kbd className="rideKeyboard">G</kbd>
              </button>
              <button
                className="ultimateMove"
                disabled={boss.casting || (boss.energy ?? 0) < 100}
                title={kit.ultimate.name}
                aria-label={
                  kit.ultimate.name +
                  " " +
                  ((boss.energy ?? 0) < 100 ? boss.energy + "%" : "Ready")
                }
                style={{ backgroundSize: (boss.energy ?? 0) + "% 100%" }}
                {...quickAction(input, "KeyX")}
              >
                <Zap />
                <span className="actionName">{kit.ultimate.name}</span>{" "}
                {(boss.energy ?? 0) < 100 ? boss.energy + "%" : "Ready"}
                <kbd className="rideKeyboard">X</kbd>
              </button>
            </div>
          )}
          <div className="rideAbilities">
            {canAttack && (
              <button
                className="harpoon"
                title={"Hold to fire " + weapons[hud.weapon].name}
                aria-label={fireName}
                data-weapon={hud.weapon}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  input("Harpoon", true);
                }}
                onLostPointerCapture={() => input("Harpoon", false)}
                onClick={(e) => {
                  if (!e.detail) {
                    input("Harpoon", true);
                    input("Harpoon", false);
                  }
                }}
              >
                {hud.weapon === "gun" ? <Crosshair /> : <Trident />}
                <span className="actionName">{fireName}</span>
                <span className="actionShort" aria-hidden="true">
                  Fire
                </span>
                <kbd className="rideKeyboard">F</kbd>
              </button>
            )}
            <button
              className="boardSkill"
              title={ability.description}
              aria-label={ability.name}
              disabled={hud.cooldown > 0}
              data-active={!!hud.skill}
              {...quickAction(input, "KeyQ")}
            >
              {skillId === "compass" ? <Shield /> : <Zap />}
              <span className="actionName">
                {hud.blocked && !hud.stored ? "Find open water" : ability.name}
              </span>
              {!hud.cooldown && (
                <span className="actionShort" aria-hidden="true">
                  {hud.blocked && !hud.stored
                    ? "Offshore"
                    : skillLabels[skillId]}
                </span>
              )}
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
                {...quickAction(input, "KeyE")}
              >
                <Icon />
                <span className="actionName">
                  {hud.blocked ? "Find open water" : power}
                </span>
                {(hud.stored || !hud.seconds) && (
                  <span className="actionShort" aria-hidden="true">
                    {hud.blocked
                      ? "Offshore"
                      : power === "High jump"
                        ? "Boost"
                        : power === "Lightning"
                          ? "Bolt"
                          : power}
                  </span>
                )}
                {hud.stored ? (
                  <kbd className="rideKeyboard">E</kbd>
                ) : hud.seconds > 0 ? (
                  <span>{hud.seconds}s</span>
                ) : null}
              </button>
            )}
          </div>
        </div>
      )}
      <div className="rideHints" data-hints={hints}>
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
        {hud.quiet ? (
          <div className="rideKeyboard">
            {hud.quiet === "sit"
              ? "Drag to look around"
              : hud.quiet === "paddle"
                ? "A / D to steer · Shift to paddle faster"
                : "Steer to take control"}{" "}
            <kbd>W</kbd> Surf
          </div>
        ) : boss && boss.hp > 0 && boss.hearts > 0 ? (
          <div className="rideKeyboard">
            {hud.onArm ? (
              <>
                <span>
                  <kbd>A</kbd>
                  <kbd>D</kbd> Steer
                </span>
                <span>
                  <kbd>Space</kbd> Jump off
                </span>
              </>
            ) : (
              <>
                <span>
                  <kbd>F</kbd> Hold to fire
                </span>
                <span>
                  <kbd>V</kbd> Swap
                </span>
                <span>
                  <kbd>Space</kbd> Jump
                </span>
              </>
            )}
          </div>
        ) : (
          <div className="rideKeyboard">
            <span>
              <kbd>W</kbd> {surfing ? "Ride" : "Walk"}
            </span>
            <span>
              <kbd>A</kbd>
              <kbd>D</kbd> Steer
            </span>
            {surfing ? (
              <>
                <span>
                  <kbd>S</kbd> Brake
                </span>
                <span>
                  <kbd>Shift</kbd> Sprint
                </span>
                <span>
                  <kbd>Space</kbd> Jump
                </span>
                <span className="rideExtra">
                  <kbd>Drag</kbd> Look
                </span>
                <span className="rideExtra">
                  <kbd>M</kbd> Map
                </span>
              </>
            ) : (
              <>
                <span>
                  <kbd>S</kbd> Back
                </span>
                <span>
                  <kbd>Shift</kbd> Run
                </span>
                <span>
                  <kbd>Drag</kbd> Look
                </span>
                <span>
                  <kbd>Scroll</kbd> Zoom
                </span>
              </>
            )}
            <span>
              <kbd>H</kbd> Keys
            </span>
          </div>
        )}
      </div>

      <RidePads
        key={hud.quiet ?? "ride"}
        input={input}
        surfing={surfing}
        paddling={hud.quiet === "paddle"}
      />
    </div>
  );
}
