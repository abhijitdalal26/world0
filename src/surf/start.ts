import * as T from "three";
import { coast, sea } from "./coast";
import {
  newRide,
  resolveIslandContact,
  resolveOuterSwell,
  step,
  surface,
} from "./ride";
import { createBarrel } from "./barrel";
import { createSpray } from "./spray";
import { createSurfSound } from "./sound";
import { gulls } from "./gulls";
import { createAmbientCoast } from "./ambientCoast";
import { deckAttitude } from "./trim";
import { createChaseLens, neutralFov } from "./chaseLens";
import { surfer } from "./riptide";
import { launchCue } from "./launchCue";
import { RIDERS, BOARDS, findBoard, type BoardId } from "./loadout";
import {
  advanceLesson,
  beginBarrelLesson,
  lessonPrompt,
  newLesson,
  type Lesson,
} from "./lesson";
import { createDiscoveryRoute, type DiscoveryStop } from "./discovery";
import {
  cards,
  newObjective,
  advanceObjective,
  type CardId,
  type Objective,
} from "./challenges";
import type { World } from "../layout";
import "./surf.css";

document.title = "Free Surf · World0";
const params = new URLSearchParams(location.search);
const owner = params.get("company");
function mapLink(company: string | null, profile = false) {
  const url = new URL("./", location.href);
  if (company) url.searchParams.set("company", company);
  if (company && profile) url.searchParams.set("view", "profile");
  return url.href;
}
const host = document.querySelector<HTMLDivElement>("#root")!;
const railIcon = (direction: "left" | "right") =>
  `<svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 16 16" fill="none"><path d="${direction === "left" ? "m10 3-5 5 5 5" : "m6 3 5 5-5 5"}" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
// Use the same instrument on the keyboard legend and touch pad, never
// another overlay across the waves. Phase text remains readable without color.
const jumpReadout =
  '<span class="jump-readout" data-phase="idle"><span class="jump-hint">Hold + release</span><i aria-hidden="true"></i></span>';
host.innerHTML = `<main class="surf">
<canvas id="water" aria-label="Three-dimensional surfing game"></canvas>
<div class="top"><div><span class="eyeline">WORLD0 &nbsp; / &nbsp; SURF</span><h1 id="zone">Sunlit channel</h1></div><button id="menu" aria-label="Pause surfing">Ⅱ</button></div>
<div class="telemetry"><span><strong id="speed">0</strong> km/h</span><b>/</b><span><strong id="score">0</strong> pts</span><span id="timer"></span></div>
<div id="objective" hidden><small id="objectiveLabel">STUNT CARD</small><strong id="objectiveText"></strong><span id="objectiveHint"></span><progress id="objectiveMeter" aria-label="Activity progress" max="2" value="0" hidden></progress><button id="lessonNext" hidden></button></div>
<div id="notice" role="status"></div>
<aside class="radar"><canvas id="chart" width="160" height="108" aria-label="Nearby islands and rider heading"></canvas><small id="nearest"></small></aside>
<button id="visit" hidden></button>
<dialog id="port" aria-labelledby="portName"><div class="eyeline">WORLD0 / ISLAND STOP</div><h2 id="portName"></h2><p id="portMeta" class="port-meta"></p><p id="portFact"></p><button id="undock" class="gearRide" autofocus>Continue surfing →</button><a id="dock">Open full company profile →</a></dialog>
<div class="keys"><kbd>W</kbd> Drive <kbd>A</kbd><kbd>D</kbd> Carve <kbd>Space</kbd> Jump ${jumpReadout}</div>
<div class="touch"><button data-key="KeyA" aria-label="Carve left">${railIcon("left")}</button><button data-key="KeyD" aria-label="Carve right">${railIcon("right")}</button><button data-key="KeyW">Drive</button><button data-key="Space" aria-label="Jump: hold to charge, release to launch; hold again in the air to grab">Jump${jumpReadout}</button></div>
<dialog id="panel" aria-labelledby="panelTitle"><header class="deskIntro"><div class="eyeline">WORLD0 &nbsp; / &nbsp; SURF CLUB</div><h2 id="panelTitle">Free surf</h2><p id="brief">Pick a line, or just ride between the islands.</p></header>
<nav class="pages" aria-label="Surf menu sections"><button data-page="ride" aria-pressed="true" aria-controls="deskRide">Ride</button><button data-page="stunts" aria-pressed="false" aria-controls="deskStunts">Stunts</button><button data-page="gear" aria-pressed="false" aria-controls="deskGear">Locker</button></nav>
<section id="deskRide"><div class="choices"><button id="resume" autofocus>Ride the swell →</button>
<button id="free" hidden>End activity · keep free surfing</button><button id="guide">Guided ride <small>LEARN CONTROLS</small></button><button id="trial">60-second trick run <small>CHASE THE SCORE</small></button><button id="trail">Island trail <small>EXPLORE COMPANIES</small></button><button id="barrel">Ride the barrel <small>FREE SESSION</small></button><button id="switch">Launch at Snowline</button></div><p id="record" hidden></p></section>
<section id="deskStunts" hidden><div class="sectionHead"><h3>Stunt cards</h3><span id="stampTotal"></span></div><p class="microcopy">Pick a move to practise. Land it to stamp the card. No timer.</p><div class="cards">
${cards.map((c) => `<button data-card="${c.id}"><small>${c.category}</small><b>${c.name}</b><span>${c.target}</span><i aria-label="Completed" hidden>✓</i></button>`).join("")}</div></section>
<section id="deskGear" hidden><div class="sectionHead"><h3>Surf locker</h3><span>KIT / 02</span></div><p class="microcopy">Rider style is cosmetic. Each board has its own feel.</p><label class="locker">Rider<select id="riderStyle">${RIDERS.map((r) => `<option value="${r.id}">${r.label}</option>`).join("")}</select></label><label class="locker">Board<select id="boardStyle">${BOARDS.map((b) => `<option value="${b.id}">${b.label}</option>`).join("")}</select></label><div id="boardProfile"><strong id="boardStyleName"></strong><p id="boardSummary"></p><span id="boardStrength"></span><span id="boardTradeoff"></span><small id="boardLock" hidden></small></div><button class="gearRide" id="gearRide">Ride with this kit →</button></section>
<footer><button id="surfSound" type="button" aria-pressed="false">Surf sound: Off</button><a id="map">Return to the map →</a></footer></dialog></main>`;
function el<E extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as E;
}
el<HTMLAnchorElement>("map").href = mapLink(owner);
const panel = el<HTMLDialogElement>("panel");
async function run() {
  const response = await fetch("./world.json");
  if (!response.ok) throw Error("World data unavailable.");
  const world: World = await response.json();
  const renderer = new T.WebGLRenderer({
    canvas: el<HTMLCanvasElement>("water"),
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0xc9e5e8, 0.007);
  scene.add(new T.HemisphereLight(0xfffbef, 0x88bccc, 2.1));
  const key = new T.DirectionalLight(0xffead2, 2.1);
  key.position.set(-20, 35, 24);
  scene.add(key);
  const ocean = sea(scene),
    islands = coast(scene, world, owner),
    model = surfer();
  scene.add(model.root);
  const barrel = createBarrel(scene, islands);
  let cover = 0;
  const updateGulls = gulls(scene, islands);
  const north = islands.find((i) => i.snow) ?? islands[0];
  let station = islands[0];
  let selectedBoard: BoardId = BOARDS[0].id;
  function spawn() {
    const other = islands
      .filter((i) => i !== station)
      .sort(
        (a, b) =>
          Math.hypot(a.x - station.x, a.z - station.dockZ) -
          Math.hypot(b.x - station.x, b.z - station.dockZ),
      )[0];
    const angle = Math.atan2(other.x - station.x, other.z - station.dockZ);
    return newRide(
      station.x,
      station.dockZ + 3,
      T.MathUtils.clamp(angle, -1.48, 1.48),
      selectedBoard,
    );
  }
  const boundary = Math.max(
    260,
    ...islands.map((i) => Math.hypot(i.x, i.z) + i.r + 65),
  );
  let rider = spawn(),
    trialEnd = 0,
    paused = true,
    pop = false,
    frameTime = performance.now(),
    accrued = 0;
  const camera = new T.PerspectiveCamera(neutralFov, 1, 0.12, 530),
    cameraGoal = new T.Vector3(),
    look = new T.Vector3(),
    lookGoal = new T.Vector3();
  const readAttitude = deckAttitude();
  const readLens = createChaseLens();
  let lensReset = true;
  let eyeAnchorX = rider.x,
    eyeAnchorZ = rider.z;
  let snap = true;
  const keys = new Set<string>();
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  const pointerQuery = matchMedia("(pointer: coarse)");
  let reduced = motionQuery.matches;
  const ambience = createAmbientCoast(scene, islands, barrel.site);
  let layoutDirty = false;
  function resize() {
    reduced = motionQuery.matches;
    ambience.resize(innerWidth, innerHeight, pointerQuery.matches, reduced);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    layoutDirty = true;
  }
  resize();
  window.addEventListener("resize", resize);
  motionQuery.addEventListener("change", resize);
  pointerQuery.addEventListener("change", resize);
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 32;
  const brush = stamp.getContext("2d")!;
  const soft = brush.createRadialGradient(16, 16, 1, 16, 16, 16);
  soft.addColorStop(0, "white");
  soft.addColorStop(0.55, "rgba(255,255,255,.85)");
  soft.addColorStop(1, "transparent");
  brush.fillStyle = soft;
  brush.fillRect(0, 0, 32, 32);
  const particleMap = new T.CanvasTexture(stamp);
  const points = (count: number, size: number, color: number) => {
    const array = new Float32Array(count * 3).fill(-1000);
    const g = new T.BufferGeometry();
    g.setAttribute(
      "position",
      new T.BufferAttribute(array, 3).setUsage(T.DynamicDrawUsage),
    );
    const p = new T.Points(
      g,
      new T.PointsMaterial({
        size,
        color,
        map: particleMap,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
      }),
    );
    p.frustumCulled = false;
    scene.add(p);
    return { p, array };
  };
  const spray = createSpray(scene),
    snow = points(200, 0.095, 0xffffff);
  const flakes = Array.from({ length: 200 }, () => [
    Math.random() * 28 - 14,
    Math.random() * 14,
    Math.random() * 28 - 14,
  ]);
  // One active gate keeps the line readable from a low chase camera.
  const gate = new T.Mesh(
    new T.TorusGeometry(3.3, 0.14, 8, 52, Math.PI),
    new T.MeshStandardMaterial({ color: 0xffa148, emissive: 0x703300 }),
  );
  gate.visible = false;
  scene.add(gate);
  let gates = 0;
  function placeGate() {
    const weave = [0, 0.52, -0.75][gates % 3];
    for (let attempt = 0; attempt < 16; attempt++) {
      const angle = rider.heading + weave + (attempt * Math.PI) / 8;
      const x = rider.x + Math.sin(angle) * 24,
        z = rider.z + Math.cos(angle) * 24;
      if (
        Math.hypot(x, z) > boundary - 4 ||
        islands.some((i) => Math.hypot(x - i.x, z - i.z) < i.r + 6)
      )
        continue;
      gate.position.set(x, 0, z);
      gate.rotation.y = angle;
      gate.visible = true;
      return;
    }
    gate.visible = false;
  }
  function showRecord(score = 0) {
    try {
      const best = Math.max(
        score,
        Number(localStorage.getItem("world0.surfBest")) || 0,
      );
      if (score > 0) localStorage.setItem("world0.surfBest", String(best));
      el("record").hidden = !best;
      el("record").textContent = "Personal best · " + best + " pts";
    } catch {
      /* Free surf also works without storage. */
    }
  }
  showRecord();
  let objective: Objective | null = null;
  let lesson: Lesson | null = null;
  let trail: { stops: readonly DiscoveryStop[]; index: number } | null = null;
  let arrival: { stop: DiscoveryStop; until: number; last: boolean } | null =
    null;
  const trailPreview = () =>
    createDiscoveryRoute(world.companies, islands, station.id);
  const trailButton = el<HTMLButtonElement>("trail");
  trailButton.disabled = !trailPreview().length;
  trailButton.onclick = () => {
    const stops = trailPreview();
    if (!stops.length) return;
    launch(false);
    trail = { stops, index: 0 };
    announce("Island trail · follow the mint marker", 3);
    resume();
  };
  let page = "ride";
  let rerender = true;
  const store = {
    get(key: string) {
      try {
        return localStorage.getItem("world0.surf." + key);
      } catch {
        return null;
      }
    },
    set(key: string, value: string) {
      try {
        localStorage.setItem("world0.surf." + key, value);
      } catch {
        /* Private browsing: session remains playable. */
      }
    },
  };
  const soundButton = el<HTMLButtonElement>("surfSound");
  // Sound effects have a separate opt-in from the map soundtrack.
  const Audio =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  let soundEnabled = Boolean(Audio) && store.get("sound") === "on";
  function showSoundPreference() {
    soundButton.setAttribute("aria-pressed", String(soundEnabled));
    soundButton.textContent = "Surf sound: " + (soundEnabled ? "On" : "Off");
  }
  const sound = createSurfSound({
    enabled: soundEnabled,
    createContext: () => {
      if (!Audio) throw Error("Web Audio unavailable.");
      return new Audio();
    },
    onFailure() {
      soundEnabled = false;
      store.set("sound", "off");
      showSoundPreference();
      soundButton.title = "Could not start audio. You can try enabling it again.";
    },
  });
  showSoundPreference();
  soundButton.disabled = !Audio;
  if (!Audio) soundButton.textContent = "Surf sound unavailable";
  soundButton.onclick = () => {
    soundEnabled = !soundEnabled;
    showSoundPreference();
    store.set("sound", soundEnabled ? "on" : "off");
    sound.setEnabled(soundEnabled);
  };
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) {
      if (!paused) pause();
      else sound.pause();
    } else {
      ambience.dispose();
      motionQuery.removeEventListener("change", resize);
      pointerQuery.removeEventListener("change", resize);
      window.removeEventListener("resize", resize);
      sound.dispose();
    }
  });
  const stamps = new Set(
    (store.get("stamps") || "")
      .split(",")
      .filter((id) => cards.some((c) => c.id === id)),
  );
  function refreshStamps() {
    el("stampTotal").textContent =
      stamps.size + " / " + cards.length + " STAMPED";
    document.querySelectorAll<HTMLButtonElement>("[data-card]").forEach((b) => {
      b.querySelector("i")!.hidden = !stamps.has(b.dataset.card!);
    });
  }
  refreshStamps();
  const riderSelect = el<HTMLSelectElement>("riderStyle"),
    boardSelect = el<HTMLSelectElement>("boardStyle");
  const savedRider = store.get("rider"),
    savedBoard = store.get("board");
  if (RIDERS.some((r) => r.id === savedRider)) riderSelect.value = savedRider!;
  if (BOARDS.some((b) => b.id === savedBoard)) boardSelect.value = savedBoard!;
  function boardLocked() {
    return rider.air > 0 || rider.recovery > 0 || trialEnd > 0;
  }
  function boardInfo() {
    const board = findBoard(selectedBoard);
    el("boardStyleName").textContent = board.style;
    el("boardSummary").textContent = board.description;
    el("boardStrength").textContent = "Strength · " + board.strength;
    el("boardTradeoff").textContent = "Tradeoff · " + board.tradeoff;
    boardSelect.disabled = boardLocked();
    el("boardLock").hidden = !boardSelect.disabled;
    el("boardLock").textContent = trialEnd
      ? "End the timed run to change boards."
      : "Land and recover before changing boards.";
  }
  function equip() {
    selectedBoard = findBoard(boardSelect.value).id;
    rider.boardId = selectedBoard;
    model.setLoadout(riderSelect.value, selectedBoard);
    boardInfo();
    rerender = true;
  }
  equip();
  function changeGear() {
    if (boardLocked()) boardSelect.value = selectedBoard;
    equip();
    store.set("rider", riderSelect.value);
    store.set("board", boardSelect.value);
  }
  riderSelect.onchange = boardSelect.onchange = changeGear;
  function setPage(next: string) {
    page = next;
    for (const id of ["Ride", "Gear", "Stunts"])
      el("desk" + id).hidden = id.toLowerCase() !== page;
    document
      .querySelectorAll<HTMLButtonElement>("[data-page]")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.dataset.page === page)),
      );
    el("panel").dataset.view = next;
    if (next === "gear") boardInfo();
    rerender = true;
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-page]")
    .forEach((b) => (b.onclick = () => setPage(b.dataset.page!)));
  const touchButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>("[data-key]"),
  );
  const pointers = new Map<number, string>(),
    keyboard = new Set<string>();
  function refreshKey(key: string, allowPop: boolean) {
    const down =
      keyboard.has(key) || Array.from(pointers.values()).includes(key);
    if (down) keys.add(key);
    else {
      if (allowPop && !paused && key === "Space" && keys.has(key)) pop = true;
      keys.delete(key);
    }
    for (const button of touchButtons)
      if (button.dataset.key === key) button.classList.toggle("pressed", down);
  }
  function clearKeys() {
    keys.clear();
    pointers.clear();
    keyboard.clear();
    heldCodes.clear();
    for (const button of touchButtons) button.classList.remove("pressed");
    pop = false;
    rider.charge = 0;
    rider.jumpInputConsumed = false;
  }
  function pause(title = "Paused") {
    paused = true;
    sound.pause();
    clearKeys();
    setPage("ride");
    el("panelTitle").textContent = title;
    el("resume").textContent = "Resume surfing →";
    el("brief").textContent =
      "Resume where you left off, or start a new session.";
    el("free").hidden = !objective && !trialEnd && !trail && !lesson;
    el("free").textContent = lesson
      ? "End guided ride · free surf"
      : "End activity · keep free surfing";
    if (!panel.open) panel.showModal();
    el("resume").focus();
  }
  function resume() {
    if (panel.open) panel.close();
    paused = false;
    if (!document.hidden) sound.resume();
    snap = true;
    frameTime = performance.now();
    accrued = 0;
  }
  function clearActivity() {
    objective = null;
    lesson = null;
    trail = null;
    arrival = null;
    trialEnd = 0;
    gate.visible = false;
  }
  function launch(atTube: boolean) {
    clearActivity();
    clearKeys();
    rider = atTube
      ? newRide(
          barrel.approach.x,
          barrel.approach.z,
          barrel.site.angle,
          selectedBoard,
        )
      : spawn();
    lensReset = true;
    snap = true;
    spray.clear();
    cover = 0;
  }
  function announce(msg: string, seconds = 3) {
    rider.message = msg;
    rider.notice = seconds;
  }
  el("resume").onclick = el("gearRide").onclick = resume;
  el("menu").onclick = () => pause();
  el("free").onclick = () => {
    clearActivity();
    announce("Free surf");
    resume();
  };
  el("guide").onclick = () => {
    launch(false);
    lesson = newLesson();
    resume();
  };
  el("lessonNext").onclick = () => {
    if (paused || !lesson || !beginBarrelLesson(lesson)) return;
    const active = lesson,
      earned = rider.score;
    // This checkpoint exists already; only a deliberate choice moves here.
    launch(true);
    lesson = active;
    rider.score = earned;
    resume();
  };
  el("trial").onclick = () => {
    launch(false);
    trialEnd = 60;
    gates = 0;
    placeGate();
    announce("Trick run · aim for amber gates and bank your landings");
    resume();
  };
  el("barrel").onclick = () => {
    launch(true);
    announce("Follow the curling lip · steer toward open water to leave");
    resume();
  };
  el("switch").onclick = () => {
    station = station === north ? islands[0] : north;
    launch(false);
    el("switch").textContent =
      station === north ? "Launch at Sunlit channel" : "Launch at Snowline";
    resume();
  };
  document.querySelectorAll<HTMLButtonElement>("[data-card]").forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.card as CardId;
      launch(id === "tube");
      objective = newObjective(id);
      announce("Stunt card · " + cards.find((c) => c.id === id)!.name, 2);
      resume();
    };
  });
  panel.oncancel = (e) => {
    e.preventDefault();
    resume();
  };
  const bindings: Record<string, string> = {
    KeyW: "KeyW",
    KeyA: "KeyA",
    KeyD: "KeyD",
    Space: "Space",
    ArrowUp: "KeyW",
    ArrowLeft: "KeyA",
    ArrowRight: "KeyD",
  };
  const heldCodes = new Set<string>();
  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !paused) {
      e.preventDefault();
      pause();
      return;
    }
    const key = bindings[e.code];
    if (paused || !key) return;
    e.preventDefault();
    heldCodes.add(e.code);
    keyboard.add(key);
    refreshKey(key, false);
  });
  window.addEventListener("keyup", (e) => {
    const key = bindings[e.code];
    if (!key) return;
    heldCodes.delete(e.code);
    if (!Array.from(heldCodes).some((k) => bindings[k] === key))
      keyboard.delete(key);
    refreshKey(key, true);
  });
  function backgroundPause() {
    heldCodes.clear();
    if (!paused) pause();
  }
  window.addEventListener("blur", backgroundPause);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) backgroundPause();
  });
  for (const b of touchButtons) {
    b.onpointerdown = (e) => {
      if (paused) return;
      const key = b.dataset.key!;
      b.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, key);
      refreshKey(key, false);
    };
    // The thumb that starts on a rail pad may glide to the other rail, or
    // out into neutral. Pointer capture still guarantees a clean release.
    // Other contacts keep their own bindings and cannot accidentally pop.
    if (b.dataset.key === "KeyA" || b.dataset.key === "KeyD") {
      b.onpointermove = (e) => {
        const previous = pointers.get(e.pointerId);
        if (previous === undefined || e.pointerType === "mouse") return;
        const hit = document
          .elementFromPoint(e.clientX, e.clientY)
          ?.closest<HTMLButtonElement>(".touch [data-key]")?.dataset.key;
        const next = hit === "KeyA" || hit === "KeyD" ? hit : "";
        if (next === previous) return;
        pointers.set(e.pointerId, next);
        if (previous) refreshKey(previous, false);
        if (next) refreshKey(next, false);
      };
    }
    const release = (e: PointerEvent, popOnRelease: boolean) => {
      const key = pointers.get(e.pointerId);
      if (key === undefined) return;
      pointers.delete(e.pointerId);
      if (key) refreshKey(key, popOnRelease);
    };
    b.onpointerup = (e) => release(e, true);
    b.onpointercancel = b.onlostpointercapture = (e) => release(e, false);
  }
  const port = el<HTMLDialogElement>("port"),
    visit = el<HTMLButtonElement>("visit");
  let mooring: (typeof islands)[number] | undefined;
  const closePort = () => {
    port.close();
    resume();
    el("menu").focus({ preventScroll: true });
  };
  el("undock").onclick = closePort;
  port.oncancel = (e) => {
    e.preventDefault();
    closePort();
  };
  visit.onclick = () => {
    if (!mooring || paused) return;
    const company = world.companies.find((c) => c.id === mooring!.id);
    if (!company) return;
    paused = true;
    sound.pause();
    clearKeys();
    el("portName").textContent = company.name;
    el("portMeta").textContent = [company.sector, company.country]
      .filter(Boolean)
      .join(" · ");
    const first = company.about?.trim().match(/^.+?[.!?](?=\s|$)/)?.[0];
    const product = company.products?.find((s) => s.trim());
    el("portFact").textContent =
      first && first.length <= 200
        ? first
        : product
          ? "Builds or offers: " + product
          : "";
    el<HTMLAnchorElement>("dock").href = mapLink(company.id, true);
    port.showModal();
  };
  const chart = el<HTMLCanvasElement>("chart").getContext("2d")!;
  const instruments = Array.from(
    document.querySelectorAll<HTMLElement>(".jump-readout"),
    (root) => ({
      root,
      text: root.querySelector<HTMLElement>(".jump-hint")!,
    }),
  );
  let lastPhase = "",
    lastFill = -1;
  function updateHud(crest = 0) {
    const cue = launchCue(rider, crest);
    for (const { root, text } of instruments) {
      if (cue.phase !== lastPhase) {
        text.textContent = cue.label;
        root.dataset.phase = cue.phase;
      }
      if (cue.fill !== lastFill)
        root.style.setProperty("--jump-fill", String(cue.fill));
    }
    lastPhase = cue.phase;
    lastFill = cue.fill;
    let closest = islands[0],
      distance = Infinity;
    for (const island of islands) {
      const d = Math.hypot(rider.x - island.x, rider.z - island.dockZ);
      if (d < distance) {
        closest = island;
        distance = d;
      }
    }
    const cold = islands.some(
      (i) => i.snow && Math.hypot(i.x - rider.x, i.z - rider.z) < i.r + 35,
    );
    snow.p.visible = cold;
    el("zone").textContent =
      cover > 0.6
        ? "Inside the barrel"
        : cold
          ? "Snowline break"
          : "Sunlit channel";
    el("speed").textContent = String(Math.round(rider.speed * 3.6));
    el("score").textContent = String(rider.score);
    el("timer").textContent = trialEnd
      ? " · " + Math.max(0, Math.ceil(trialEnd - rider.elapsed)) + "s"
      : "";
    if (arrival && arrival.until <= rider.elapsed) arrival = null;
    const objectivePanel = el("objective");
    objectivePanel.hidden = !objective && !trail && !arrival && !lesson;
    const meter = el<HTMLProgressElement>("objectiveMeter");
    meter.hidden = objective?.id !== "tube";
    meter.max = 2;
    const lessonNext = el<HTMLButtonElement>("lessonNext");
    const prompt = lesson ? lessonPrompt(lesson, rider.air > 0) : null;
    lessonNext.hidden = !prompt?.action;
    if (lesson && prompt) {
      objectivePanel.dataset.lesson = lesson.stage;
      el("objectiveLabel").textContent =
        "GUIDED RIDE  /  " + prompt.number + " OF 6";
      el("objectiveText").textContent = prompt.title;
      el("objectiveHint").textContent = prompt.hint;
      meter.hidden = prompt.max === undefined;
      if (prompt.max !== undefined) {
        meter.max = prompt.max;
        meter.value = lesson.progress;
      }
      if (prompt.action && lessonNext.textContent !== prompt.action)
        lessonNext.textContent = prompt.action;
    } else delete objectivePanel.dataset.lesson;
    if (objective) {
      const card = cards.find((c) => c.id === objective!.id)!;
      el("objectiveLabel").textContent = "STUNT CARD  /  " + card.name;
      el("objectiveText").textContent = card.target;
      el("objectiveHint").textContent = card.cue;
      if (objective.id === "tube") meter.value = objective.hold;
    }
    if (arrival) {
      el("objectiveLabel").textContent = arrival.last
        ? "TRAIL COMPLETE"
        : "ISLAND DISCOVERED";
      el("objectiveText").textContent = arrival.stop.name;
      el("objectiveHint").textContent = arrival.stop.fact;
    } else if (trail) {
      const stop = trail.stops[trail.index],
        dx = stop.x - rider.x,
        dz = stop.z - rider.z;
      const bearing = Math.atan2(dx, dz) - rider.heading;
      const direction = ["↑", "↖", "←", "↙", "↓", "↘", "→", "↗"][
        ((Math.round(bearing / (Math.PI / 4)) % 8) + 8) % 8
      ];
      el("objectiveLabel").textContent =
        "ISLAND TRAIL  /  " + (trail.index + 1) + " OF " + trail.stops.length;
      el("objectiveText").textContent =
        direction +
        " " +
        stop.name +
        " · " +
        Math.round(Math.hypot(dx, dz)) +
        " m";
      el("objectiveHint").textContent = "Ride within 8 m of its arrival buoy.";
    }
    const message =
      rider.notice > 0
        ? rider.message
        : rider.air > 0
          ? rider.grab
            ? "Board grab"
            : "Airborne"
          : "";
    if (el("notice").textContent !== message)
      el("notice").textContent = message;
    mooring =
      distance <= 8 && rider.air === 0 && !rider.recovery ? closest : undefined;
    visit.hidden = !mooring || !!trialEnd || !!objective || !!lesson;
    if (!visit.hidden) visit.textContent = "Visit " + closest.name + " →";
    el("nearest").textContent =
      closest.name + " · " + Math.round(distance) + " m";
    chart.clearRect(0, 0, 160, 108);
    for (const i of islands) {
      chart.fillStyle = i.snow ? "#e3f1fa" : "#91c8ae";
      chart.beginPath();
      chart.arc(
        80 + (i.x - rider.x) * 0.56,
        54 - (i.z - rider.z) * 0.56,
        i.r * 0.56,
        0,
        Math.PI * 2,
      );
      chart.fill();
    }
    if (gate.visible) {
      chart.fillStyle = "#fd9f44";
      chart.beginPath();
      chart.arc(
        80 + (gate.position.x - rider.x) * 0.56,
        54 - (gate.position.z - rider.z) * 0.56,
        3.2,
        0,
        Math.PI * 2,
      );
      chart.fill();
    }
    if (trail) {
      const stop = trail.stops[trail.index];
      const dx = (stop.x - rider.x) * 0.56,
        dy = -(stop.z - rider.z) * 0.56;
      const scale = Math.min(
        1,
        72 / Math.max(1, Math.abs(dx)),
        46 / Math.max(1, Math.abs(dy)),
      );
      chart.beginPath();
      chart.arc(80 + dx * scale, 54 + dy * scale, 4, 0, Math.PI * 2);
      chart.fillStyle = "#62ffc4";
      chart.fill();
      chart.strokeStyle = "#092f34";
      chart.stroke();
    }
    chart.save();
    chart.translate(80, 54);
    chart.rotate(rider.heading);
    chart.fillStyle = "#ffe5a6";
    chart.beginPath();
    chart.moveTo(0, -6);
    chart.lineTo(4, 5);
    chart.lineTo(0, 3);
    chart.lineTo(-4, 5);
    chart.fill();
    chart.restore();
  }
  function simulate(dt: number) {
    const wasAirborne = rider.air > 0;
    const beforeHeading = rider.heading;
    const steer = Number(keys.has("KeyA")) - Number(keys.has("KeyD"));
    const beforeX = rider.x,
      beforeZ = rider.z;
    let rideEvent = step(
      rider,
      dt,
      keys.has("KeyW"),
      steer,
      keys.has("Space"),
      pop,
    );
    pop = false;
    // Measure only the actual requested rail turn, before shore deflection.
    const carve = Math.max(0, steer * (rider.heading - beforeHeading));
    const pocket = barrel.sample(rider.x, rider.z, rider.elapsed);
    if (
      pocket.along > 14 &&
      pocket.along < 50 &&
      pocket.side < -2.35 &&
      pocket.side > -4 &&
      barrel.sample(beforeX, beforeZ, rider.elapsed - dt).side >= -2.35
    ) {
      const push = -2.32 - pocket.side;
      rider.x += Math.cos(barrel.site.angle) * push;
      rider.z -= Math.sin(barrel.site.angle) * push;
      rider.heading =
        barrel.site.angle +
        (Math.cos(rider.heading - barrel.site.angle) >= 0
          ? 0.2
          : Math.PI - 0.2);
      rider.speed *= 0.86;
    }
    for (const i of islands) {
      if (
        resolveIslandContact(rider, i, rideEvent) &&
        rideEvent?.kind === "landing"
      ) {
        // A shore strike invalidates the same-tick landing once, before
        // a second contact or an optional stunt card can consume it.
        rideEvent = { kind: "wipeout" };
      }
    }
    if (resolveOuterSwell(rider, boundary)) {
      rider.message = "Outer swell · carve back toward the islands";
      rider.notice = 2;
    }
    if (trail) {
      const stop = trail.stops[trail.index];
      if (
        !rider.air &&
        !rider.recovery &&
        Math.hypot(rider.x - stop.x, rider.z - stop.z) <= 8
      ) {
        trail.index++;
        const last = trail.index === trail.stops.length;
        arrival = { stop, until: rider.elapsed + 5.5, last };
        announce(
          last
            ? "Island trail complete · keep free surfing"
            : "Buoy reached · " + trail.index + "/" + trail.stops.length,
          2,
        );
        if (last) trail = null;
      }
    }
    if (
      objective &&
      advanceObjective(
        objective,
        rideEvent,
        pocket.cover > 0.65 && rider.air === 0 && !rider.recovery,
        dt,
      )
    ) {
      const card = cards.find((c) => c.id === objective!.id)!;
      stamps.add(card.id);
      store.set("stamps", Array.from(stamps).join(","));
      refreshStamps();
      announce("Card stamped · " + card.name, 3.5);
      objective = null;
    }
    if (lesson) {
      const onWater = rider.air === 0 && !rider.recovery;
      advanceLesson(
        lesson,
        {
          onWater,
          paddle: keys.has("KeyW"),
          carve: wasAirborne ? 0 : carve,
          airborne: rider.air > 0,
          launched: !wasAirborne && rider.air > 0,
          grabbed: rider.grab,
          insideTube: pocket.cover > 0.65 && onWater,
          event: rideEvent,
        },
        dt,
      );
      if (lesson.stage === "done") {
        lesson = null;
        announce("First ride complete · explore the islands", 3);
      }
    }
    const impact = wasAirborne && rider.air === 0 ? rider.compression : 0;
    spray.update(rider, dt, impact);
    if (impact || rideEvent?.kind === "wipeout")
      sound.cue("splash", rideEvent?.kind === "wipeout" ? 1 : impact);
    else if (!wasAirborne && rider.air > 0) sound.cue("takeoff", 0.7);
    else if (rideEvent?.kind === "cutback")
      sound.cue("cutback", Math.abs(rider.lean));
    if (
      trialEnd &&
      gate.visible &&
      Math.hypot(rider.x - gate.position.x, rider.z - gate.position.z) < 3
    ) {
      gates++;
      rider.score += 75;
      rider.message = "Gate " + gates + "  +75";
      rider.notice = 1.8;
      placeGate();
    }
    if (trialEnd && rider.elapsed >= trialEnd) {
      gate.visible = false;
      showRecord(rider.score);
      trialEnd = 0;
      updateHud();
      pause("Time · " + rider.score + " points");
    }
  }
  let lastHud = -1;
  function draw(now: number) {
    const dt = Math.min(0.08, (now - frameTime) / 1000);
    frameTime = now;
    if (!paused) {
      accrued += dt;
      while (accrued >= 1 / 90 && !paused) {
        simulate(1 / 90);
        accrued -= 1 / 90;
      }
    }
    if (paused && !snap && !rerender && !layoutDirty) {
      requestAnimationFrame(draw);
      return;
    }
    if (layoutDirty || snap || rerender) {
      if (paused && panel.open && page === "gear") {
        const bounds = panel.getBoundingClientRect(),
          bottomSheet =
            innerWidth <= 700 &&
            !(innerWidth > innerHeight && innerHeight <= 540);
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          bottomSheet ? 0 : -bounds.right / 2,
          bottomSheet ? (innerHeight - bounds.top) / 2 : 0,
          innerWidth,
          innerHeight,
        );
      } else if (camera.view?.enabled) camera.clearViewOffset();
      layoutDirty = false;
    }
    rerender = false;
    const r = rider,
      w = surface(r.x, r.z, r.elapsed);
    const vx = Math.sin(r.heading),
      vz = Math.cos(r.heading);
    model.root.position.set(r.x, w.height - 0.026 + r.air, r.z);
    model.root.rotation.order = "YXZ";
    const { yaw, pitch, roll } = readAttitude(
      r,
      w,
      paused ? 0 : dt,
      keys.has("Space"),
    );
    const boardX = Math.sin(yaw),
      boardZ = Math.cos(yaw);
    model.root.rotation.set(pitch, yaw, roll);
    model.root.visible = r.recovery < 0.5;
    const pocket = barrel.sample(r.x, r.z, r.elapsed);
    const contact = pocket.cover * (1 - T.MathUtils.smoothstep(r.air, 0, 0.85));
    cover = snap
      ? contact
      : T.MathUtils.lerp(cover, contact, 1 - Math.exp(-dt * 6));
    const wallSide = -Math.cos(r.heading - barrel.site.angle);
    model.pose(r, keys.has("Space"), dt, cover, wallSide);
    barrel.update(r.elapsed);
    ambience.update(r.x, r.z, r.elapsed, gate.visible ? gate.position : undefined, snap, r.heading);
    updateGulls(r.x, r.z, r.heading, r.elapsed, dt, snap);
    // The board turns with a stunt; the water trail follows its travel instead.
    ocean(
      r.x,
      r.z,
      r.elapsed,
      yaw,
      r.air,
      r.heading,
      r.speed,
      r.lean,
      r.recovery,
    );
    if (gate.visible)
      gate.position.y =
        surface(gate.position.x, gate.position.z, r.elapsed).height + 0.1;
    if (now - lastHud > 80 || snap) {
      updateHud(w.crest);
      if (!paused)
        sound.update({
          speed: r.speed,
          air: r.air,
          lean: r.lean,
          recovery: r.recovery,
          crest: w.crest,
          cover,
        });
      lastHud = now;
    }
    if (snow.p.visible) {
      flakes.forEach(([x, y, z], i) => {
        snow.array[i * 3] = r.x + x + Math.sin(r.elapsed + i) * 0.45;
        snow.array[i * 3 + 1] = (y + 1400 - r.elapsed * 1.35) % 14;
        snow.array[i * 3 + 2] = r.z + z;
      });
      snow.p.geometry.attributes.position.needsUpdate = true;
    }
    // Keep the board clear of the lower-right radar on a narrow screen.
    const wide = T.MathUtils.smoothstep(camera.aspect, 0.55, 1.2);
    const shoulder = 0.62 + 1.33 * wide;
    const chase = 6.45 - 1.55 * wide;
    const horizon = 1.25 + 1.4 * wide;
    cameraGoal.set(
      r.x - vx * chase + vz * shoulder,
      Math.max(
        w.height * 0.53 + 2.52,
        surface(
          r.x - vx * chase + vz * shoulder,
          r.z - vz * chase - vx * shoulder,
          r.elapsed,
        ).height + 1.5,
      ) +
        r.air * 0.25,
      r.z - vz * chase - vx * shoulder,
    );
    // Move behind the rider below the ceiling, leaving the open shoulder in view.
    cameraGoal.x += cover * (vx * (chase - 3.05) - vz * (shoulder - 0.3));
    cameraGoal.z += cover * (vz * (chase - 3.05) + vx * (shoulder - 0.3));
    const floor = surface(cameraGoal.x, cameraGoal.z, r.elapsed).height;
    cameraGoal.y = T.MathUtils.lerp(cameraGoal.y, floor + 1.58, cover);
    // During a carve the chase arm can swing through the hanging lip.
    // Keep its eye within the open channel until the rider has left.
    if (cover > 0.1) {
      const eyeSide = barrel.sample(cameraGoal.x, cameraGoal.z, r.elapsed).side;
      const correction =
        (T.MathUtils.clamp(eyeSide, -1.18, 0.95) - eyeSide) * cover;
      cameraGoal.x += Math.cos(barrel.site.angle) * correction;
      cameraGoal.z -= Math.sin(barrel.site.angle) * correction;
    }
    key.intensity = 2.1 - 0.75 * cover;
    // The close barrel rig has a shorter chase arm. Aim nearer the deck
    // to keep its tail and the rider's feet visible below the wave tunnel.
    const lookAhead = T.MathUtils.lerp(horizon, 0.85, cover);
    lookGoal.set(
      r.x + vx * lookAhead,
      T.MathUtils.lerp(
        w.height * (0.86 - 0.46 * wide) + (0.76 + 0.36 * wide),
        w.height + 0.67,
        cover,
      ) +
        r.air * 0.38,
      r.z + vz * lookAhead,
    );
    if (paused && page === "gear") {
      // A steady broadside look shows the rider and board without orbit controls.
      const fit = Math.max(1, Math.min(1.8, 0.8 / camera.aspect));
      cameraGoal.set(
        r.x + (boardX * 2.8 + boardZ * 2.6) * fit,
        w.height + 1.48 * fit + r.air,
        r.z + (boardZ * 2.8 - boardX * 2.6) * fit,
      );
      const previewFloor = surface(
        cameraGoal.x,
        cameraGoal.z,
        r.elapsed,
      ).height;
      cameraGoal.y = Math.max(cameraGoal.y, previewFloor + 0.8);
      lookGoal.set(r.x, w.height + 0.65 + r.air, r.z);
    }
    const lens = readLens(r.speed, camera.aspect, cover, dt, {
      reduced,
      preview: paused && page === "gear",
      reset: lensReset,
      paused,
    });
    lensReset = false;
    if (
      Math.abs(camera.fov - lens) > 0.02 ||
      (lens === neutralFov && camera.fov !== lens)
    ) {
      camera.fov = lens;
      camera.updateProjectionMatrix();
    }
    if (snap || paused) {
      camera.position.copy(cameraGoal);
      look.copy(lookGoal);
      snap = false;
    } else {
      // Filter orbit, not horizontal travel. Otherwise the camera falls
      // speed/rate metres behind the board, shrinking fast riders on phones.
      camera.position.x += r.x - eyeAnchorX;
      camera.position.z += r.z - eyeAnchorZ;
      look.x += r.x - eyeAnchorX;
      look.z += r.z - eyeAnchorZ;
      camera.position.lerp(
        cameraGoal,
        1 - Math.exp(-dt * (reduced ? 3.3 : 5.7)),
      );
      look.lerp(lookGoal, 1 - Math.exp(-dt * 7));
    }
    eyeAnchorX = r.x;
    eyeAnchorZ = r.z;
    camera.lookAt(look);
    renderer.render(scene, camera);
    requestAnimationFrame(draw);
  }
  panel.showModal();
  requestAnimationFrame(draw);
}
run().catch((err) => {
  panel.innerHTML =
    '<div class="eyeline">WORLD0 / SURF</div><h2 id="panelTitle">Surfing unavailable</h2><p id="surfError"></p><a id="fallbackMap">Return to the map →</a>';
  el("surfError").textContent =
    err instanceof Error && err.message === "World data unavailable."
      ? "The island data could not load. Check your connection and try again."
      : "The 3D surf scene could not start. Try a browser with WebGL enabled, or return to the map.";
  el<HTMLAnchorElement>("fallbackMap").href = mapLink(owner);
  panel.oncancel = (e) => {
    e.preventDefault();
  };
  if (!panel.open) panel.showModal();
});
