import * as T from "three";
import { coast, sea } from "./coast";
import { newRide, step, surface } from "./ride";
import { createBarrel } from "./barrel";
import { gulls } from "./gulls";
import { surfer } from "./surfer";
import type { World } from "../layout";
import "./surf.css";

document.title = "Free Surf · World0";
const params = new URLSearchParams(location.search);
const owner = params.get("company");
function mapLink(company: string | null) {
  const url = new URL("./", location.href);
  if (company) url.searchParams.set("company", company);
  return url.href;
}
const host = document.querySelector<HTMLDivElement>("#root")!;
host.innerHTML = `<main class="surf">
<canvas id="water" aria-label="Three-dimensional surfing game"></canvas>
<div class="top"><div><span class="eyeline">WORLD0 &nbsp; / &nbsp; SURF</span><h1 id="zone">Sunlit channel</h1></div><button id="menu" aria-label="Pause surfing">Ⅱ</button></div>
<div class="telemetry"><strong id="speed">0</strong> km/h <b>·</b> <strong id="score">0</strong> pts <span id="timer"></span></div>
<div id="notice" role="status"></div>
<aside class="radar"><canvas id="chart" width="160" height="108" aria-label="Nearby islands and rider heading"></canvas><small id="nearest"></small></aside>
<a id="dock" hidden></a>
<div class="keys"><kbd>W</kbd> Drive <kbd>A</kbd><kbd>D</kbd> Carve <kbd>Space</kbd> Hold &amp; release to jump</div>
<div class="touch"><button data-key="KeyA" aria-label="Carve left">◀</button><button data-key="KeyD" aria-label="Carve right">▶</button><button data-key="KeyW">Drive</button><button data-key="Space">Jump</button></div>
<dialog id="panel"><div class="eyeline">WORLD0 &nbsp; / &nbsp; SURF</div><h2 id="panelTitle">Free surf</h2>
<p id="brief">Ride as long as you like. For a jump, hold Space or Jump as the wave rises and release at its white lip. Steer in the air to spin, or hold Jump again to grab.</p>
<div class="choices"><button id="resume" autofocus>Ride the swell →</button><button id="trial">60-second trick run</button><button id="barrel">Ride the barrel</button><button id="switch">Launch at Snowline</button></div>
<p id="record" hidden></p><a id="map">Return to the map</a></dialog></main>`;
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
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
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
  function clearKeys() {
    keys.clear();
    pop = false;
    rider.charge = 0;
  }
  function pause(title = "Paused") {
    paused = true;
    clearKeys();
    el("panelTitle").textContent = title;
    el("resume").textContent = "Resume surfing →";
    if (!panel.open) panel.showModal();
  }
  function resume() {
    panel.close();
    paused = false;
    frameTime = performance.now();
    accrued = 0;
  }
  el("resume").onclick = resume;
  el("menu").onclick = () => pause();
  el("trial").onclick = () => {
    rider = spawn();
    trialEnd = 60;
    gates = 0;
    placeGate();
    rider.message = "Carve through the amber gates · land tricks for points";
    rider.notice = 3;
    snap = true;
    life.fill(0);
    resume();
  };
  el("barrel").onclick = () => {
    rider = newRide(barrel.approach.x, barrel.approach.z, barrel.site.angle);
    trialEnd = 0;
    gate.visible = false;
    snap = true;
    life.fill(0);
    rider.message = "Follow the curling lip � steer toward open water to leave";
    rider.notice = 2.5;
    resume();
  };
  el("switch").onclick = () => {
    station = station === north ? islands[0] : north;
    rider = spawn();
    trialEnd = 0;
    gate.visible = false;
    snap = true;
    life.fill(0);
    el("switch").textContent =
      station === north ? "Launch at Sunlit channel" : "Launch at Snowline";
    resume();
  };
  panel.oncancel = (e) => {
    e.preventDefault();
    resume();
  };
  function control(key: string, on: boolean) {
    if (paused) return;
    if (on) keys.add(key);
    else {
      if (key === "Space" && keys.has(key)) pop = true;
      keys.delete(key);
    }
  }
  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape" && !paused) {
      e.preventDefault();
      pause();
      return;
    }
    if (!paused && ["KeyW", "KeyA", "KeyD", "Space"].includes(e.code)) {
      e.preventDefault();
      control(e.code, true);
    }
  });
  window.addEventListener("keyup", (e) => control(e.code, false));
  window.addEventListener("blur", () => {
    if (!paused) pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && !paused) pause();
  });
  document.querySelectorAll<HTMLButtonElement>("[data-key]").forEach((b) => {
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      control(b.dataset.key!, true);
    };
    b.onlostpointercapture = () => control(b.dataset.key!, false);
  });
  const dock = el<HTMLAnchorElement>("dock"),
    chart = el<HTMLCanvasElement>("chart").getContext("2d")!;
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
    el("notice").textContent =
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
    dock.hidden = distance > 8;
    if (!dock.hidden) {
      dock.textContent = "Dock at " + closest.name + " →";
      dock.href = mapLink(closest.id);
    }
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
    step(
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
    if (paused && !snap) {
      requestAnimationFrame(draw);
      return;
    }
    const r = rider,
      w = surface(r.x, r.z, r.elapsed);
    const vx = Math.sin(r.heading),
      vz = Math.cos(r.heading);
    model.root.position.set(r.x, w.height - 0.026 + r.air, r.z);
    model.root.rotation.order = "YXZ";
    model.root.rotation.set(
      -Math.atan(w.dx * vx + w.dz * vz),
      r.heading + r.spin,
      -r.lean * 0.31 + Math.atan(w.dx * vz - w.dz * vx),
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
    ocean(r.x, r.z, r.elapsed, r.heading + r.spin, r.air);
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
    if (snap) {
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
  el("panelTitle").textContent = "Surfing unavailable";
  el("brief").textContent = String(err);
  document.querySelector(".choices")?.remove();
  if (!panel.open) panel.showModal();
});
