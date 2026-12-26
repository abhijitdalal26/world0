import * as T from "three";
import { coast, sea } from "./coast";
import { boardYaw, newRide, step, surface } from "./ride";
import { createBarrel } from "./barrel";
import { gulls } from "./gulls";
import { surfer } from "./surfer";
import { RIDERS, BOARDS } from "./loadout";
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
host.innerHTML = `<main class="surf">
<canvas id="water" aria-label="Three-dimensional surfing game"></canvas>
<div class="top"><div><span class="eyeline">WORLD0 &nbsp; / &nbsp; SURF</span><h1 id="zone">Sunlit channel</h1></div><button id="menu" aria-label="Pause surfing">Ⅱ</button></div>
<div class="telemetry"><span><strong id="speed">0</strong> km/h</span><b>/</b><span><strong id="score">0</strong> pts</span><span id="timer"></span></div>
<div id="objective" hidden><small id="objectiveLabel">STUNT CARD</small><strong id="objectiveText"></strong><span id="objectiveHint"></span><progress id="objectiveMeter" max="2" value="0" hidden></progress></div>
<div id="notice" role="status"></div>
<aside class="radar"><canvas id="chart" width="160" height="108" aria-label="Nearby islands and rider heading"></canvas><small id="nearest"></small></aside>
<button id="visit" hidden></button>
<dialog id="port" aria-labelledby="portName"><div class="eyeline">WORLD0 / ISLAND STOP</div><h2 id="portName"></h2><p id="portMeta" class="port-meta"></p><p id="portFact"></p><button id="undock" class="gearRide" autofocus>Continue surfing →</button><a id="dock">Open full company profile →</a></dialog>
<div class="keys"><kbd>W</kbd> Drive <kbd>A</kbd><kbd>D</kbd> Carve <kbd>Space</kbd> Hold &amp; release to jump</div>
<div class="touch"><button data-key="KeyA" aria-label="Carve left">◀</button><button data-key="KeyD" aria-label="Carve right">▶</button><button data-key="KeyW">Drive</button><button data-key="Space">Jump</button></div>
<dialog id="panel" aria-labelledby="panelTitle"><header class="deskIntro"><div class="eyeline">WORLD0 &nbsp; / &nbsp; SURF CLUB</div><h2 id="panelTitle">Free surf</h2><p id="brief">Pick a line, or just ride between the islands.</p></header>
<nav class="pages" aria-label="Surf menu sections"><button data-page="ride" aria-pressed="true" aria-controls="deskRide">Ride</button><button data-page="stunts" aria-pressed="false" aria-controls="deskStunts">Stunts</button><button data-page="gear" aria-pressed="false" aria-controls="deskGear">Locker</button></nav>
<section id="deskRide"><div class="choices"><button id="resume" autofocus>Ride the swell →</button>
<button id="free" hidden>End activity · keep free surfing</button><button id="trial">60-second trick run <small>CHASE THE SCORE</small></button><button id="trail">Island trail <small>EXPLORE COMPANIES</small></button><button id="barrel">Ride the barrel <small>FREE SESSION</small></button><button id="switch">Launch at Snowline</button></div><p id="record" hidden></p></section>
<section id="deskStunts" hidden><div class="sectionHead"><h3>Stunt cards</h3><span id="stampTotal"></span></div><p class="microcopy">Pick a move to practise. Land it to stamp the card. No timer.</p><div class="cards">
${cards.map((c) => `<button data-card="${c.id}"><small>${c.category}</small><b>${c.name}</b><span>${c.target}</span><i aria-label="Completed" hidden>✓</i></button>`).join("")}</div></section>
<section id="deskGear" hidden><div class="sectionHead"><h3>Surf locker</h3><span>KIT / 02</span></div><p class="microcopy">Choose your rider and board. Looks only; handling stays the same.</p><label class="locker">Rider<select id="riderStyle">${RIDERS.map((r) => `<option value="${r.id}">${r.label}</option>`).join("")}</select></label><label class="locker">Board<select id="boardStyle">${BOARDS.map((b) => `<option value="${b.id}">${b.label}</option>`).join("")}</select></label><button class="gearRide" id="gearRide">Ride with this kit →</button></section>
<footer><a id="map">Return to the map →</a></footer></dialog></main>`;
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
  const camera = new T.PerspectiveCamera(54, 1, 0.12, 530),
    cameraGoal = new T.Vector3(),
    look = new T.Vector3(),
    lookGoal = new T.Vector3();
  let snap = true;
  const keys = new Set<string>();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let layoutDirty = false;
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    layoutDirty = true;
  }
  resize();
  window.addEventListener("resize", resize);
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
  const foam = points(160, 0.22, 0xeafff9),
    snow = points(200, 0.095, 0xffffff);
  const drift = new Float32Array(foam.array.length),
    life = new Float32Array(foam.array.length / 3);
  let cursor = 0;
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
  function equip() {
    model.setLoadout(riderSelect.value, boardSelect.value);
    rerender = true;
  }
  equip();
  function changeGear() {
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
  }
  function pause(title = "Paused") {
    paused = true;
    clearKeys();
    setPage("ride");
    el("panelTitle").textContent = title;
    el("resume").textContent = "Resume surfing →";
    el("brief").textContent =
      "Resume where you left off, or start a new session.";
    el("free").hidden = !objective && !trialEnd && !trail;
    if (!panel.open) panel.showModal();
    el("resume").focus();
  }
  function resume() {
    if (panel.open) panel.close();
    paused = false;
    snap = true;
    frameTime = performance.now();
    accrued = 0;
  }
  function clearActivity() {
    objective = null;
    trail = null;
    arrival = null;
    trialEnd = 0;
    gate.visible = false;
  }
  function launch(atTube: boolean) {
    clearActivity();
    clearKeys();
    rider = atTube
      ? newRide(barrel.approach.x, barrel.approach.z, barrel.site.angle)
      : spawn();
    snap = true;
    life.fill(0);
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
    const release = (e: PointerEvent, popOnRelease: boolean) => {
      const key = pointers.get(e.pointerId);
      if (!key) return;
      pointers.delete(e.pointerId);
      refreshKey(key, popOnRelease);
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
  function updateHud() {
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
    el("objective").hidden = !objective && !trail && !arrival;
    const meter = el<HTMLProgressElement>("objectiveMeter");
    meter.hidden = objective?.id !== "tube";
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
          : rider.charge > 0.25 &&
              surface(rider.x, rider.z, rider.elapsed).crest > 0.72
            ? "Release at the lip"
            : "";
    if (el("notice").textContent !== message)
      el("notice").textContent = message;
    mooring =
      distance <= 8 && rider.air === 0 && !rider.recovery ? closest : undefined;
    visit.hidden = !mooring || !!trialEnd || !!objective;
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
    const beforeX = rider.x,
      beforeZ = rider.z;
    const rideEvent = step(
      rider,
      dt,
      keys.has("KeyW"),
      Number(keys.has("KeyA")) - Number(keys.has("KeyD")),
      keys.has("Space"),
      pop,
    );
    pop = false;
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
      const dx = rider.x - i.x,
        dz = rider.z - i.z,
        d = Math.hypot(dx, dz);
      if (d < i.r + 0.65) {
        rider.x = i.x + (dx / (d || 1)) * (i.r + 0.68);
        rider.z = i.z + (dz / (d || 1)) * (i.r + 0.68);
        rider.heading = Math.atan2(dx, dz);
        rider.speed = 3.4;
      }
    }
    if (Math.hypot(rider.x, rider.z) > boundary) {
      rider.x = beforeX;
      rider.z = beforeZ;
      rider.heading = Math.atan2(-beforeX, -beforeZ);
      rider.message = "Outer swell · turning back toward the islands";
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
    const impact = wasAirborne && rider.air === 0 ? rider.compression : 0;
    const drops = impact
      ? Math.ceil(14 + 32 * impact)
      : Number(!rider.air && !rider.recovery && rider.speed > 3);
    const forwardX = Math.sin(rider.heading),
      forwardZ = Math.cos(rider.heading);
    for (let drop = 0; drop < drops; drop++) {
      const j = cursor++ % life.length,
        k = j * 3;
      const side =
        impact || Math.random() > Math.abs(rider.lean)
          ? Math.random() < 0.5
            ? -1
            : 1
          : -Math.sign(rider.lean);
      const rail = side * (0.15 + Math.random() * 0.16);
      const along = impact
        ? Math.random() * 1.85 - 0.98
        : -0.63 - Math.random() * 0.45;
      foam.array[k] = rider.x + forwardX * along + forwardZ * rail;
      foam.array[k + 2] = rider.z + forwardZ * along - forwardX * rail;
      foam.array[k + 1] =
        surface(foam.array[k], foam.array[k + 2], rider.elapsed).height + 0.07;
      const force =
        (impact * 4 + Math.abs(rider.lean) * 2.8 + 0.65) *
        (0.4 + Math.random());
      drift[k] = side * forwardZ * force - forwardX * 0.4;
      drift[k + 2] = -side * forwardX * force - forwardZ * 0.4;
      drift[k + 1] = 0.25 + Math.random() * (1.1 + force * 0.75);
      life[j] = 0.25 + Math.random() * 0.45;
    }
    for (let j = 0; j < life.length; j++) {
      const k = j * 3;
      if (life[j] <= 0) {
        foam.array[k + 1] = -1000;
        continue;
      }
      life[j] -= dt;
      drift[k + 1] -= 4 * dt;
      for (let axis = 0; axis < 3; axis++)
        foam.array[k + axis] += drift[k + axis] * dt;
    }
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
    const yaw = boardYaw(r),
      boardX = Math.sin(yaw),
      boardZ = Math.cos(yaw);
    model.root.rotation.set(
      -Math.atan(w.dx * boardX + w.dz * boardZ),
      yaw,
      -(r.switchStance ? -r.lean : r.lean) * 0.31 +
        Math.atan(w.dx * boardZ - w.dz * boardX),
    );
    model.root.visible = r.recovery < 0.5;
    const pocket = barrel.sample(r.x, r.z, r.elapsed);
    const contact = pocket.cover * (1 - T.MathUtils.smoothstep(r.air, 0, 0.85));
    cover = snap
      ? contact
      : T.MathUtils.lerp(cover, contact, 1 - Math.exp(-dt * 6));
    const wallSide = -Math.cos(r.heading - barrel.site.angle);
    model.pose(r, keys.has("Space"), dt, cover, wallSide);
    barrel.update(r.elapsed);
    updateGulls(r.x, r.z, r.heading, r.elapsed, dt, snap);
    // The board turns with a stunt; the water trail follows its travel instead.
    ocean(r.x, r.z, r.elapsed, yaw, r.air, r.heading);
    if (gate.visible)
      gate.position.y =
        surface(gate.position.x, gate.position.z, r.elapsed).height + 0.1;
    foam.p.geometry.attributes.position.needsUpdate = true;
    if (now - lastHud > 80 || snap) {
      updateHud();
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
    cameraGoal.set(
      r.x - vx * 4.9 + vz * 1.95,
      Math.max(
        w.height * 0.53 + 2.52,
        surface(
          r.x - vx * 4.9 + vz * 1.95,
          r.z - vz * 4.9 - vx * 1.95,
          r.elapsed,
        ).height + 1.5,
      ) +
        r.air * 0.25,
      r.z - vz * 4.9 - vx * 1.95,
    );
    // Move behind the rider below the ceiling, leaving the open shoulder in view.
    cameraGoal.x += cover * (vx * 1.85 - vz * 1.65);
    cameraGoal.z += cover * (vz * 1.85 + vx * 1.65);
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
    lookGoal.set(
      r.x + vx * 2.65,
      T.MathUtils.lerp(w.height * 0.4 + 1.12, w.height + 0.96, cover) +
        r.air * 0.38,
      r.z + vz * 2.65,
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
    if (snap || paused) {
      camera.position.copy(cameraGoal);
      look.copy(lookGoal);
      snap = false;
    } else {
      camera.position.lerp(
        cameraGoal,
        1 - Math.exp(-dt * (reduced ? 3.3 : 5.7)),
      );
      look.lerp(lookGoal, 1 - Math.exp(-dt * 7));
    }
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
