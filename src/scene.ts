import { areasFor } from "./campus";
import { lots, plan, pier, plotName } from "./plots";
import { openBlock } from "./blocks";
import { shelves } from "./regions";
import { staff } from "./staff";
import { teamFor } from "./team";
import {
  closeCampuses,
  fitsName,
  type CrowdCandidate,
  pickWorkers,
} from "./employeeMarkers";
import { people } from "./people";

import { orbit } from "./orbit";
import { illumination, type Lighting } from "./lighting";
import { exhibit } from "./exhibit";
import { activity } from "./activity";
import { isSpace } from "./industry";
import { passage } from "./shipping";
import { cloudField } from "./clouds";
import * as T from "three";
import { type Island, type Pt, type Supply } from "./layout";

import {
  terrain,
  atlasModel,
  town,
  city,
  ground,
  facing,
  turn,
} from "./terrain";
import { ocean, vessel } from "./ocean";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const toPoint = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
const clip = (a: number, l: number, h: number) => Math.max(l, Math.min(a, h));
const inside = (points: Pt[], x: number, z: number) => {
  let ok = false;
  for (let k = 0, j = points.length - 1; k < points.length; j = k++) {
    const [a, b] = points[k],
      [u, v] = points[j];
    if (b > z !== v > z && x < ((u - a) * (z - b)) / (v - b) + a) ok = !ok;
  }
  return ok;
};
function remove(obj: T.Object3D) {
  obj.removeFromParent();
  obj.traverse((o) => {
    if (o instanceof T.InstancedMesh) o.dispose();
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      o.material.map?.dispose();
      o.material.dispose();
    }
  });
}
type Options = {
  selected: string;
  sector: string;
  flat: boolean;
  chain: boolean;
  air: boolean;
  route?: Supply;
  district: number;
  panel: boolean;
  reset: number;
};
export function createView(
  root: HTMLElement,
  islands: Island[],
  choose: (id: string) => void,
  fail: () => void,
  exitDistrict: () => void,
  showTeam: (id: string) => void,
  inspect: (part: number) => void,
) {
  const canvas = root.querySelector("canvas")!;
  const labels = Array.from(
    root.querySelectorAll<HTMLElement>("[data-island]"),
  );
  const sectorLabels = Array.from(
    root.querySelectorAll<HTMLElement>("[data-sector]"),
  );
  const employeeLayer = root.querySelector<HTMLElement>(".employeeLayer")!;
  const portrait = root.querySelector<HTMLElement>(".founderPin")!;
  const hints = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-part]"),
  );
  let hovered = -1;
  const links = Array.from(root.querySelectorAll<SVGGElement>("[data-link]"));
  const pin = root.querySelector<HTMLElement>(".compass svg")!;
  let renderer: T.WebGLRenderer | undefined;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
  const satellite = orbit(camera);
  scene.add(camera);
  const sun = new T.DirectionalLight(0xfff5df, 2.15);
  const ambient = new T.HemisphereLight(0xf5fbff, 0xd7e5f5, 1.84);
  const light = illumination(sun, ambient);
  const sea = ocean();
  const regions = shelves(islands);
  regions.material.uniforms.night = light.glow;
  scene.add(regions);
  sea.material.uniforms.glow = light.glow;
  sea.material.uniforms.warm = light.warm;
  const sky = cloudField(scene, light.glow, light.warm);
  let nearby: Island[] = [];
  const stage = new Map<
    string,
    {
      i: Island;
      group: T.Group;
      town?: T.Mesh;
      buildings?: T.Mesh;
      animate?: ReturnType<typeof activity>;
      tag: HTMLElement;
    }
  >();
  const boats: T.Mesh[] = [];
  let overviewMesh: T.Mesh | undefined,
    first = true;
  const mapArea = root.querySelector<SVGSVGElement>(".flatMap")!;
  const lanes = new Map<string, Pt[]>();
  const byId = (id: string) => stage.get(id)!.i;
  let w = 0,
    h = 0,
    px = 1,
    raf = 0,
    dirty = true,
    shadowDirty = true;
  const base = { x: 0, z: 0, span: 36, yaw: 0, angle: 0.79 };
  let aim = { ...base },
    cam = { ...base };
  let mode: Options = {
    selected: "",
    sector: "Technology",
    flat: false,
    chain: false,
    air: false,
    district: -1,
    panel: false,
    reset: 0,
  };
  let workers: ReturnType<typeof staff> | undefined,
    room: ReturnType<typeof exhibit> | undefined,
    anchor: T.Vector3 | undefined;
  const fallback = () => {
    renderer = undefined;
    root.classList.add("fallback");
    fail();
    dirty = true;
  };
  try {
    renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.00032;
    sun.shadow.normalBias = 0.009;
    scene.add(sea, sun, sun.target, ambient);
  } catch {
    fallback();
  }
  canvas.addEventListener("webglcontextlost", fallback);
  islands.forEach((i) => {
    const group = new T.Group();
    const tag = labels.find((l) => l.dataset.island === i.company.id)!;
    stage.set(i.company.id, { i, group, tag });
    if (renderer) scene.add(group);
  });
  if (renderer) {
    for (let k = 0; k < 12; k++) {
      const boat = vessel(k % 3 !== 0);
      boat.scale.setScalar(k % 3 ? 0.4 : 0.62);
      const lamp = new T.Mesh(
        new T.SphereGeometry(0.065, 6, 4),
        new T.MeshBasicMaterial({ color: 0xffdc84 }),
      );
      lamp.position.set(-0.42, 0.68, 0);
      boat.add(lamp);
      scene.add(boat);
      boats.push(boat);
    }
  }
  function aimAt(m: Options, instant = false) {
    const narrow = w < 720;
    const selected = m.selected ? byId(m.selected) : null;
    const targets = m.route
      ? [byId(m.route.from), byId(m.route.to)]
      : selected
        ? [selected]
        : islands.filter(
            (i) => m.sector === "World" || i.company.sector === m.sector,
          );
    const angle =
      m.flat || !renderer
        ? Math.PI / 2 - 0.001
        : anchor
          ? 0.91
          : selected?.company.id === "AAPL"
            ? 0.93
            : selected
              ? teamFor(m.selected).length
                ? 0.78
                : 0.657
              : 0.76;
    const topSpace =
      root.dataset.immersive === "true" ? 0 : w < 1100 && !m.chain ? 104 : 62;
    const padX = m.panel && !narrow ? Math.min(408, w * 0.39) : 0;
    const padY = m.panel && narrow ? Math.min(460, h * 0.52) : 0;
    const lo = Math.min(...targets.map((i) => i.x - i.outer)),
      hi = Math.max(...targets.map((i) => i.x + i.outer));
    const back = Math.min(...targets.map((i) => i.z - i.outer)),
      front = Math.max(...targets.map((i) => i.z + i.outer));
    let x = (lo + hi) / 2,
      z = (back + front) / 2;
    let span = Math.max(
      (((hi - lo) * w) / (w - padX)) * 1.09,
      (((front - back) * Math.sin(angle) * w) / Math.max(180, h - padY - 120)) *
        1.12,
    );
    if (
      !selected &&
      !m.route &&
      m.sector === "Technology" &&
      islands[1].x < -8 &&
      !m.panel &&
      narrow
    ) {
      x = 0;
      z = -0.96;
      span = Math.min(28, Math.max(17, (31 * w) / h));
    }
    let yaw = selected && !m.route ? cam.yaw : 0;
    if (selected && !m.route) {
      x = selected.x;
      z = selected.z - 0.33 * selected.r;
      span =
        Math.max(
          ((narrow ? 2.72 : 2.86) * w) / (w - padX),
          ((narrow ? 2.34 : 2.06) * w) / Math.max(120, h - padY - topSpace),
        ) * selected.r;
      // Leave context around smaller islands instead of filling the frame identically.
      if (m.district === -1 && !m.chain)
        span *= clip((6 / selected.r) ** 0.24, 0.98, 1.48);
      // Frame the walkways and the garden between the island labels.
      if (m.district < 0 && !m.chain && m.panel) {
        yaw = facing(selected);
        span =
          (selected.r * w) /
          Math.min((w - padX) * 0.47, (h - padY - topSpace) * 0.64);
        x = selected.x;
        z = selected.z;
      }
      if (isSpace(m.selected) && m.district === 2) {
        span *= 0.93;
        z = selected.z - 0.67 * selected.r;
      } else if (m.district === 3) {
        const [dx, dz] = turn(lots[plan(selected).get(3)!], facing(selected));
        span *= 0.54;
        x = selected.x + (dx * selected.r) / 5;
        z =
          selected.z +
          (dz * selected.r) / 5 -
          (0.35 * selected.r) / Math.tan(angle);
      } else if (m.district >= 0) {
        if (anchor) {
          yaw =
            cam.yaw +
            Math.atan2(
              Math.sin(facing(selected) - cam.yaw),
              Math.cos(facing(selected) - cam.yaw),
            );
          x = anchor.x;
          z = anchor.z;
          span *= room ? 0.18 : 0.235;
        }
      }
    }
    if (m.chain) span *= m.route ? (narrow ? 1.35 : 1.24) : 1.04;
    const leftPanel = m.chain;
    const [shiftX, shiftZ] = turn(
      [
        (((leftPanel ? -1 : 1) * padX * 0.5 + (m.chain && !narrow ? 46 : 0)) *
          span) /
          w,
        (((padY - topSpace) * 0.5 - (m.route && narrow ? 22 : 0)) * span) /
          w /
          Math.sin(angle) -
          (anchor?.y ?? 0) / Math.tan(angle) -
          (anchor && selected ? (0.048 * selected.r) / Math.tan(angle) : 0),
      ],
      yaw,
    );
    aim = { x: x + shiftX, z: z + shiftZ, span, yaw, angle };
    if (m.district >= 0) inspectionSpan = span;
    if (
      instant ||
      reduced ||
      Math.hypot(aim.x - cam.x, aim.z - cam.z) > Math.max(60, aim.span * 1.4)
    )
      cam = { ...aim };
    dirty = true;
  }
  let launchStart: number | null = null;
  let report: ((s: string) => void) | undefined;
  function finish() {
    launchStart = null;
    report?.("");
    report = undefined;
    dirty = true;
  }
  let previousIsland: typeof aim | undefined;
  let previousMap: typeof aim | undefined;
  let inspectionSpan = 0;
  let returningUntil = 0;
  function set(m: Options) {
    if (!mode.selected && m.selected && !mode.chain && !first)
      previousMap = { ...cam };
    if (mode.selected !== m.selected) previousIsland = undefined;
    else if (m.selected && mode.district < 0 && m.district >= 0)
      previousIsland = { ...aim };
    const backToIsland =
      m.selected &&
      mode.selected === m.selected &&
      mode.district >= 0 &&
      m.district < 0;
    const backToMap =
      mode.selected &&
      !m.selected &&
      !m.chain &&
      m.reset === mode.reset &&
      mode.sector === m.sector;

    if (
      mode.flat !== m.flat ||
      (mode.panel !== m.panel && !!mode.selected && !!m.selected)
    )
      previousIsland = previousMap = undefined;
    if (mode.selected !== m.selected || m.district !== mode.district) {
      finish();
      if (room) remove(room.g);
      room = undefined;
      anchor = undefined;
      hovered = -1;
      if (
        m.selected &&
        m.district >= 0 &&
        m.district !== 3 &&
        !(isSpace(m.selected) && m.district === 2)
      ) {
        const i = byId(m.selected),
          lot = plan(i).get(m.district),
          unit = i.r / 5;
        const [dx, dz] = turn(lot === undefined ? pier : lots[lot], facing(i));
        anchor = new T.Vector3(
          i.x + dx * unit,
          (ground +
            (lot === undefined
              ? 0.085
              : lot === 3 || lot === 4 || lot === 8
                ? 0.35
                : 0.07)) *
            unit,
          i.z + dz * unit,
        );
        if (renderer && lot === undefined) {
          room = exhibit(i, m.district);
          room.g.position.copy(anchor);
          room.g.scale.setScalar(unit * 0.214);
          room.g.rotation.y = facing(i);
          scene.add(room.g);
        }
      }
    }
    const change =
      mode.reset !== m.reset ||
      mode.flat !== m.flat ||
      mode.sector !== m.sector ||
      mode.panel !== m.panel ||
      mode.district !== m.district ||
      mode.route !== m.route ||
      mode.selected !== m.selected ||
      mode.chain !== m.chain;
    mode = m;
    if (backToIsland && previousIsland) aim = { ...previousIsland };
    else if (backToMap && previousMap) aim = { ...previousMap };
    else if (change || first) aimAt(m, first);
    if (!m.selected) previousMap = undefined;
    first = false;
    dirty = true;
  }
  function resize() {
    previousIsland = previousMap = undefined;
    w = root.clientWidth;
    h = root.clientHeight;
    if (!w || !h) return;
    renderer?.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    renderer?.setSize(w, h, false);
    renderer?.getDrawingBufferSize(sea.material.uniforms.resolution.value);
    aimAt(mode, true);
  }
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(root);
  resize();
  const vec = new T.Vector3();
  function project(x: number, y: number, z: number): Pt {
    vec.set(x, y, z).project(camera);
    return [((vec.x + 1) * w) / 2, ((1 - vec.y) * h) / 2];
  }
  const onPlane = (x: number, y: number, state = aim): Pt => {
    const u = ((x - w * 0.5) * state.span) / w,
      v = ((y - h * 0.5) * state.span) / w / Math.sin(state.angle);
    return [
      state.x + u * Math.cos(state.yaw) + v * Math.sin(state.yaw),
      state.z - u * Math.sin(state.yaw) + v * Math.cos(state.yaw),
    ];
  };
  function pan(dx: number, dy: number) {
    const [a, b] = onPlane(w / 2 - dx, h / 2 - dy);
    aim.x = clip(a, -150, 150);
    aim.z = clip(b, -135, 135);
  }
  function zoom(f: number, x = w / 2, y = h / 2) {
    // Absorb the tail of the same trackpad/pinch gesture after restoring the island.
    hover(-1);
    const now = performance.now();
    if (f > 1 && now < returningUntil) {
      returningUntil = now + 180;
      return;
    }
    returningUntil = 0;
    if (
      mode.district >= 0 &&
      launchStart === null &&
      f > 1 &&
      aim.span * f >= inspectionSpan * 1.65
    ) {
      returningUntil = now + 280;
      exitDistrict();
      return;
    }
    const [a, b] = onPlane(x, y);
    aim.span = clip(aim.span * f, 0.36, Math.max(270, aim.span));
    const [u, v] = onPlane(x, y);
    aim.x += a - u;
    aim.z += b - v;
  }
  function pick(x: number, y: number) {
    const [u, v] = onPlane(x, y, cam);
    return islands.find((i) =>
      inside(
        i.points,
        u - i.x,
        v - i.z + (ground * i.r) / 5 / Math.tan(cam.angle),
      ),
    );
  }
  // Orthographic hit testing in local street coordinates, only on pointer events.
  function campusInView() {
    if (mode.selected) return mode.selected;
    if (!focusId || mode.chain || mode.panel) return "";
    const radius = byId(focusId).r * px;
    return radius >= Math.min(w, h) * 0.32 ? focusId : "";
  }
  function lotAt(x: number, y: number) {
    const id = campusInView();
    if (
      !id ||
      mode.chain ||
      launchStart !== null ||
      root.dataset.immersive === "true"
    )
      return -1;
    const i = byId(id),
      unit = i.r / 5;
    if (unit * px < 14) return -1;
    const [a, b] = onPlane(x, y, cam);
    const [dx, dz] = turn([(a - i.x) / unit, (b - i.z) / unit], -cam.yaw);
    const [lx, lz] = turn(
      [dx, dz + (ground + 0.17) / Math.tan(cam.angle)],
      cam.yaw - facing(i),
    );
    for (const [part, k] of plan(i)) {
      const [u, v] = lots[k],
        depth = k === 8 ? 1.05 : k >= 6 ? 0.51 : k >= 3 ? 1.04 : 0.68;

      if (Math.abs(lx - u) < (k === 5 ? 0.8 : 0.61) && Math.abs(lz - v) < depth)
        return part;
    }
    // Upper floors project beyond the footprint of tall buildings.
    if (
      lz < -1.85 &&
      lz > -1.86 - 2.9 / Math.tan(cam.angle) &&
      Math.abs(lx) < 0.8
    )
      return isSpace(i.company.id) ? 2 : 3;
    return -1;
  }
  function hover(j: number) {
    if (j !== hovered) {
      hovered = j;
      dirty = true;
    }
  }
  const controller = new AbortController(),
    options = { signal: controller.signal };
  canvas.addEventListener(
    "pointerleave",
    (e) => {
      if (!hints.includes(e.relatedTarget as HTMLButtonElement)) hover(-1);
    },
    options,
  );
  const touches = new Map<number, Pt>();
  let click: Pt = [0, 0],
    moved = false;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      canvas.setPointerCapture(e.pointerId);
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      click = [e.clientX, e.clientY];
      moved = touches.size > 1;
    },
    options,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const prev = touches.get(e.pointerId),
        r = canvas.getBoundingClientRect();
      if (!prev) {
        hover(lotAt(e.clientX - r.left, e.clientY - r.top));
        canvas.style.cursor = pick(e.clientX - r.left, e.clientY - r.top)
          ? "pointer"
          : "grab";
        return;
      }
      hover(-1);
      canvas.style.cursor = "grabbing";
      const dx = e.clientX - prev[0],
        dy = e.clientY - prev[1];
      if (touches.size > 1) {
        const pair = [...touches.entries()].find(
          ([id]) => id !== e.pointerId,
        )![1];
        zoom(
          Math.hypot(prev[0] - pair[0], prev[1] - pair[1]) /
            Math.max(1, Math.hypot(e.clientX - pair[0], e.clientY - pair[1])),
          (e.clientX + pair[0]) / 2 - r.left,
          (e.clientY + pair[1]) / 2 - r.top,
        );
      } else if (e.shiftKey || e.buttons === 2) {
        aim.yaw -= dx * 0.008;
      } else pan(dx, dy);
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (Math.hypot(click[0] - e.clientX, click[1] - e.clientY) > 4)
        moved = true;
    },
    options,
  );
  canvas.addEventListener(
    "pointerup",
    (e) => {
      touches.delete(e.pointerId);
      canvas.style.cursor = "grab";
      if (!moved && e.button === 0 && root.dataset.immersive !== "true") {
        const r = canvas.getBoundingClientRect(),
          i = pick(e.clientX - r.left, e.clientY - r.top);
        const j = lotAt(e.clientX - r.left, e.clientY - r.top);
        if (j >= 0) {
          if (!mode.selected) choose(campusInView());
          inspect(j);
        }
        else if (i && i.company.id !== mode.selected) choose(i.company.id);
      }
    },
    options,
  );
  canvas.addEventListener(
    "pointercancel",
    (e) => touches.delete(e.pointerId),
    options,
  );
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), options);
  root.addEventListener(
    "wheel",
    (e) => {
      // A pointer over an island label is still over the map, unlike a scrolling panel.
      if (
        e.target !== canvas &&
        !(e.target as Element).closest(".pins, .employeeLayer, .founderPin")
      )
        return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      zoom(
        Math.exp(clip(e.deltaY * (e.ctrlKey ? 0.008 : 0.00145), -0.55, 0.55)),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    },
    { ...options, passive: false },
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      const dirs: Record<string, Pt> = {
        ArrowLeft: [75, 0],
        ArrowRight: [-75, 0],
        ArrowUp: [0, 75],
        ArrowDown: [0, -75],
      };
      if (dirs[e.key]) {
        pan(...dirs[e.key]);
        e.preventDefault();
      }
      if (e.key === "+" || e.key === "=") zoom(0.72);
      if (e.key === "-") zoom(1.4);
    },
    options,
  );
  const pool = new Map<string, ReturnType<typeof staff>>();
  let active = new Set<string>();
  let focusId = "";
  let slowFrames = 0,
    constrained = false;
  function syncCrowds(candidates: CrowdCandidate[]) {
    const closest = closeCampuses(candidates, active, w < 720, constrained);
    const wanted = new Set(closest.map((c) => c.id));
    for (const id of active)
      if (!wanted.has(id)) pool.get(id)?.g.removeFromParent();
    for (const id of wanted) {
      let crowd = pool.get(id);
      if (!crowd) {
        crowd = staff(byId(id));
        pool.set(id, crowd);
      }
      if (!active.has(id)) scene.add(crowd.g);
    }
    active = wanted;
    // Retain a small warm cache across the zoom threshold.
    for (const [id, crowd] of pool) {
      if (pool.size <= 5) break;
      if (!active.has(id)) {
        remove(crowd.g);
        pool.delete(id);
      }
    }
    const next = closest[0]?.id ?? "";
    if (next !== focusId) {
      hovered = -1;
      focusId = next;
      shortcuts = [];
      workers = pool.get(next);
      showTeam(teamFor(next).length ? next : "");
    }
    if (root.dataset.crowds !== String(active.size))
      root.dataset.crowds = String(active.size);
  }
  // React commits a different set of shortcut buttons after a focus change.
  // Redraw once even when reduced motion has stopped the frame loop.
  const teamObserver = new MutationObserver(() => {
    dirty = true;
  });
  teamObserver.observe(employeeLayer, { childList: true });
  const occupied: number[][] = [];
  let shortcuts: number[] = [];
  const localPoint = new T.Vector3();
  function updateWorkers(t: number) {
    for (const id of active) if (id !== focusId) pool.get(id)!.update(t);
    if (!workers) return;
    if (
      employeeLayer.dataset.team !== focusId ||
      employeeLayer.hidden ||
      !employeeLayer.childElementCount ||
      root.dataset.immersive === "true"
    ) {
      workers.update(t);
      return;
    }
    const buttons = Array.from(employeeLayer.children) as HTMLButtonElement[];
    const held = buttons.findIndex((el) =>
      el.matches(":hover,:focus-visible,:active"),
    );
    workers.update(t, shortcuts[held]);
    workers.g.updateWorldMatrix(true, false);
    const crowd = workers.targets.length - 2;
    const clearPaths = [0, 1, 2, 3, crowd, crowd + 1];
    const visible = clearPaths.map((k) => {
      const target = workers!.targets[k];
      const v = localPoint.copy(target).applyMatrix4(workers!.g.matrixWorld);
      return project(v.x, v.y, v.z);
    });
    const size = w < 720 ? 27 : 32;
    const edge = !mode.panel || w < 720 ? w : w - Math.min(385, w * 0.38) - 18;
    const bottom = mode.panel && w < 720 ? h * 0.5 - 8 : h;
    const ring = clip(px * workers.g.scale.x * 0.36, 10, 36);
    shortcuts = pickWorkers(
      visible,
      occupied,
      buttons.map((_, i) => clearPaths.indexOf(shortcuts[i])),
      size,
      edge,
      bottom,
      w < 1100 ? 104 : 64,
      held,
    ).map((i) => clearPaths[i] ?? -1);
    const boxes = occupied.slice();
    for (const i of shortcuts)
      if (i >= 0)
        boxes.push([
          ...visible[clearPaths.indexOf(i)],
          size / 2,
          w < 720 ? 10 : 14,
        ]);
    let available = w < 720 ? 2 : 3;
    const showNames =
      byId(focusId).r * px >= (w < 720 ? (mode.selected ? 98 : 150) : 190);
    buttons.forEach((button, j) => {
      const k = shortcuts[j];
      button.hidden = k < 0;
      if (k < 0) return;
      const [x, y] = visible[clearPaths.indexOf(k)];
      const label = button.firstElementChild as HTMLElement;
      const halfWidth = 10 + (label.textContent?.length ?? 0) * 3.35;
      const yName = y - Math.max(15, ring * 0.81) - 11;
      // Skip the target directly below this caption.
      const clear =
        showNames &&
        available > 0 &&
        fitsName(
          x,
          yName,
          halfWidth,
          edge,
          w < 1100 ? 107 : 65,
          boxes.filter(([cx, cy]) => cx !== x || cy !== y),
        );
      if (label.hidden === clear) label.hidden = !clear;
      if (clear) {
        boxes.push([x, yName, halfWidth, 11]);
        available--;
      }
      button.style.transform =
        "translate(" +
        Math.round(x) +
        "px," +
        Math.round(y) +
        "px) translate(-50%,-50%)";
      button.style.setProperty("--hit", Math.max(size, ring) + "px");
      button.style.setProperty("--ring", ring + "px");
      const half = Math.min(122.5, w * 0.425) + 8;
      button.style.setProperty(
        "--tip-shift",
        clip(x, half, edge - half) - x + "px",
      );
      button.toggleAttribute("data-below", y < 262);
    });
  }
  function position() {
    px = w / cam.span;
    nearby = islands.filter(
      (i) =>
        Math.abs(i.x - cam.x) < Math.max(28, cam.span * 0.72) + i.outer &&
        Math.abs(i.z - cam.z) < Math.max(22, cam.span * 0.6) + i.outer,
    );
    const { x, z, angle, yaw } = cam;
    const radius = 420 * Math.cos(angle);
    camera.position.set(
      x + radius * Math.sin(yaw),
      420 * Math.sin(angle),
      z + radius * Math.cos(yaw),
    );
    camera.left = -w / 2 / px;
    camera.right = -camera.left;
    camera.top = h / 2 / px;
    camera.bottom = -camera.top;
    camera.lookAt(x, 0, z);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const mini = root.querySelector("[data-viewport]");
    if (mini) {
      const width = Math.max(15, cam.span),
        height = Math.max(12, h / px / Math.sin(angle));
      mini.setAttribute("width", String(width));
      mini.setAttribute("height", String(height));
      mini.setAttribute("x", String(x - width / 2));
      mini.setAttribute("y", String(z - height / 2));
      mini.setAttribute(
        "transform",
        "rotate(" + (-yaw * 180) / Math.PI + " " + x + " " + z + ")",
      );
    }
    pin.style.transform = "rotate(" + yaw + "rad)";
    const size = Math.min(55, Math.max(2, cam.span * 0.7));
    sun.position.set(x - 22, 32, z - 14);
    sun.target.position.set(x, 0, z);
    Object.assign(sun.shadow.camera, {
      left: -size,
      right: size,
      top: size,
      bottom: -size,
      near: 0.1,
      far: 180,
    });
    sun.shadow.camera.updateProjectionMatrix();
    shadowDirty = true;
    const boxes: number[][] = [];
    const distant =
      cam.span > 125 || (mode.sector === "World" && cam.span > 99);
    const overview = !mode.selected && !mode.chain && distant;
    if (distant && renderer && !overviewMesh) {
      overviewMesh = atlasModel(islands);
      scene.add(overviewMesh);
    }
    if (overviewMesh) overviewMesh.visible = distant;
    for (const el of sectorLabels) {
      el.hidden = !overview;
      if (!overview) continue;
      const region = islands.filter(
        (i) => i.company.sector === el.dataset.sector,
      );
      if (!region.length) {
        el.hidden = true;
        continue;
      }
      const mid = region.reduce((n, i) => n + i.x, 0) / region.length;
      const z = Math.min(...region.map((i) => i.z + i.r * 0.15));
      const [a, b] = project(mid, 0, z);
      if (
        b < (w < 1100 ? 140 : 106) ||
        (w < 720 &&
          boxes.some(([x, y]) => Math.abs(a - x) < 72 && Math.abs(b - y) < 25))
      ) {
        el.hidden = true;
        continue;
      }
      boxes.push([a, b, 80, 28]);
      el.style.transform =
        "translate(" + a + "px," + b + "px) translate(-50%,-90%)";
    }
    const routes = mode.chain
      ? [mode.route ?? { from: "TSM", to: "AAPL" }]
      : [];
    const routeIDs = routes.flatMap((r) => [r.from, r.to]);
    const sorted = [...stage.values()].sort(
      (a, b) =>
        Number(routeIDs.includes(b.i.company.id)) -
          Number(routeIDs.includes(a.i.company.id)) || b.i.r - a.i.r,
    );
    const candidates: CrowdCandidate[] = [];
    let path = "";
    for (const entry of sorted) {
      const { i, group, tag } = entry;
      const [sx, sy] = project(i.x, 0, i.z);
      const rad = px * i.outer;
      const show = sx > -rad && sx < w + rad && sy > -rad && sy < h + rad * 1.5;
      group.visible = show && !distant;
      const radius = px * i.r;
      if (
        renderer &&
        group.visible &&
        !mode.chain &&
        (!mode.selected || i.company.id === mode.selected) &&
        radius > 65 &&
        sx > -radius * 0.55 &&
        sx < w + radius * 0.55 &&
        sy > -radius * 0.55 &&
        sy < h + radius * 0.65
      ) {
        candidates.push({
          id: i.company.id,
          radius,
          distance: Math.hypot(sx - w / 2, sy - h / 2),
        });
      }
      if (renderer && group.visible && !entry.town) {
        const land = terrain(i);
        entry.town = town(i);
        group.position.copy(land.position);
        group.scale.copy(land.scale);
        group.add(...[...land.children], entry.town);
      }
      if (!renderer && show)
        path +=
          "M" +
          i.points
            .map(([u, v]) => project(i.x + u, 0, i.z + v).join(","))
            .join("L") +
          "Z";
      if (renderer && group.visible && rad > 34 && !entry.buildings) {
        const hubs: number[][] = [];
        entry.buildings = city(i, hubs);
        entry.buildings.material = light.facades;
        entry.animate = activity(entry.buildings, i, hubs);
        group.add(entry.buildings);
      }

      if (entry.town) entry.town.visible = rad <= 34;
      if (entry.buildings) {
        entry.buildings.visible = rad > 34;
      }
      const focus = routeIDs.includes(i.company.id);
      const active = mode.selected === i.company.id;
      const campus = entry.buildings;
      if (
        active &&
        campus?.visible &&
        campus.userData.landmark &&
        !campus.userData.requested
      ) {
        campus.userData.requested = true;
        const landmarks: Record<string, [string, number]> = {
          AAPL: ["ApplePark", -0.76],
          NVDA: ["NvidiaCampus", -0.85],
          GOOG: ["BayView", -0.85],
          TSLA: ["GigaTexas", -0.87],
          AMZN: ["AmazonSpheres", -0.8],
          CRM: ["SalesforceTower", -0.85],
        };
        const [asset, zOffset] = landmarks[i.company.id];
        import("three/examples/jsm/loaders/GLTFLoader.js")
          .then(({ GLTFLoader }) =>
            new GLTFLoader().loadAsync("./models/" + asset + ".glb"),
          )
          .then(({ scene: model }) => {
            if (controller.signal.aborted) {
              remove(model);
              return;
            }
            campus.userData.loaded = true;
            openBlock(campus, campus.userData.open ?? -1);
            model.position.z = zOffset;
            model.traverse((node) => {
              if (node instanceof T.Mesh) {
                node.castShadow = node.receiveShadow = true;
              }
            });
            campus.add(model);
            shadowDirty = dirty = true;
          })
          .catch(() => console.warn("Using the built-in campus model"));
      }
      const [tx, top] = project(
        i.x,
        i.r * (active ? 0.85 : 0.87),
        i.z - i.r * 0.27,
      );
      const ty =
        !mode.chain && tx < (w >= 971 ? 430 : 215) && top > 28 && top < 127
          ? Math.max(127, top)
          : top;
      const small =
        rad < (w < 720 ? 45 : 46) &&
        !focus &&
        !(
          ["AI labs", "Startups"].includes(mode.sector) &&
          i.company.sector === mode.sector &&
          cam.span < 45 &&
          w >= 720
        );
      let visible =
        show &&
        !overview &&
        (rad > 14 || focus) &&
        tx > 9 &&
        tx < w - 9 &&
        ty > (w < 1100 ? 148 : 114) &&
        ty < h - 5 &&
        !mode.selected &&
        (!mode.chain || focus);
      const expanded =
        i.company.divisions.length > 0 &&
        rad > Math.max(w < 720 ? 100 : 145, 0.195 * Math.min(w, h)) &&
        !mode.chain;
      if (visible) {
        const width = expanded
            ? 248
            : small
              ? 34
              : Math.max(
                  88,
                  i.company.name.length * (w < 720 ? 6 : 8) +
                    (w < 720 ? 38 : 59),
                ),
          height = expanded ? 56 : small ? 35 : 44;
        if (
          tx < width * 0.37 ||
          tx > w - width * 0.37 ||
          boxes.some(
            ([a, b, c, d]) =>
              Math.abs(tx - a) < (width + c) * 0.5 + 6 &&
              Math.abs(ty - b) < (height + d) * 0.5 + 6,
          )
        )
          visible = false;
        else boxes.push([tx, ty, width, height]);
      }
      tag.hidden = !visible;
      if (visible) {
        tag.classList.toggle("expanded", expanded);
        tag.classList.toggle("mini", small);
        tag.classList.toggle("ghost", mode.chain && !focus);
        tag.style.transform =
          "translate3d(" +
          Math.round(tx) +
          "px," +
          Math.round(ty) +
          "px,0) translate(-50%,-100%)";
      }
    }
    if (!renderer) mapArea.firstElementChild?.setAttribute("d", path);
    syncCrowds(candidates);
    employeeLayer.hidden =
      !renderer || mode.district !== -1 || launchStart !== null || !focusId;
    occupied.length = 0;
    if (!mode.selected)
      for (const [x, y, width, height] of boxes)
        occupied.push([x, y - height / 2, width / 2, height / 2]);
    portrait.hidden =
      launchStart !== null || mode.district !== -1 || !people[mode.selected];
    if (!portrait.hidden) {
      const i = byId(mode.selected);
      const [u, v] = turn(
        employeeLayer.childElementCount
          ? w < 720
            ? [1.92, 3.95]
            : [3.19, 2.78]
          : [2.06, 2.25],
        facing(i),
      );
      const [x, y] = project(
        i.x + (u * i.r) / 5,
        i.r * 0.09,
        i.z + (v * i.r) / 5,
      );
      occupied.push([
        x + (w < 720 ? 16 : 18),
        y - (w < 720 ? 10 : 30),
        w < 720 ? 47 : 59,
        w < 720 ? 33 : 48,
      ]);
      portrait.style.transform =
        "translate(" +
        Math.round(x) +
        "px," +
        Math.round(y) +
        "px) translate(-50%,-100%)";
    }
    // A shared address gets one name, with departments taking priority.
    const campusId = campusInView();
    const selectedCampus = campusId && byId(campusId);
    const phone = w < 720;
    const shown = new Set<number>();
    if (
      selectedCampus &&
      !mode.chain &&
      launchStart === null &&
      selectedCampus.r * px >= (phone ? 65 : 98)
    ) {
      const i = selectedCampus,
        unit = i.r / 5;
      const addresses = plan(i);
      const names = areasFor(i.company);
      const order =
        hovered >= 0 ? [hovered, ...addresses.keys()] : addresses.keys();
      for (const j of order) {
        const k = addresses.get(j);
        if (
          k === undefined ||
          (phone && j >= 4 && hovered !== j && unit * px < 50) ||
          shown.has(k) ||
          mode.district === j ||
          (mode.district >= 0 && hovered !== j)
        )
          continue;
        const [u, v] = turn(lots[k], facing(i));
        const height =
          k === 5 ? 2.45 : k === 3 || k === 4 ? 1.13 : k >= 6 ? 0.56 : 0.77;
        const [x, base] = project(
          i.x + u * unit,
          (ground + height) * unit,
          i.z + v * unit,
        );
        const y =
          base - (k === 2 && unit * px < 65 ? 28 : 0) - (phone ? 4 : 12);
        const hint = hints[k];
        const label = j < 4 ? names[j] : plotName(i, j);
        const half = Math.min(
          phone ? 49 : 85,
          (phone ? 7 : 10) + label.length * (phone ? 2.95 : 3.45),
        );
        const mid = y - (phone ? 14 : 17);
        if (mid > h) continue;
        const offset = [0, -32, 32].find(d =>
          mid + d < h - 12 && fitsName(x, mid + d, half, w, phone ? 54 : 60, occupied)
        );
        if (offset === undefined) continue;
        const cy = mid + offset;
        if (hint.textContent !== label) hint.textContent = label;
        hint.dataset.campus = campusId;
        hint.dataset.part = String(j);
        hint.style.width = 2 * half + "px";
        hint.style.transform =
          "translate(" + x + "px," + (y + offset) + "px) translate(-50%,-100%)";
        shown.add(k);
        occupied.push([x, cy, half, phone ? 13 : 16]);
      }
    }
    hints.forEach((hint, k) => {
      hint.hidden = !shown.has(k);
    });
    links.forEach((g) => {
      const from = g.dataset.from!,
        to = g.dataset.to!;
      const featured = mode.route?.from === from && mode.route?.to === to;
      const show =
        mode.chain &&
        (mode.route ? featured : from === "TSM" && to === "AAPL") &&
        stage.has(from) &&
        stage.has(to);
      g.style.display = show ? "" : "none";
      if (!show) return;
      const a = byId(from),
        b = byId(to);
      const [u, v] = project(a.x, a.r * 0.17, a.z),
        [p, q] = project(b.x, b.r * 0.17, b.z);
      const l = Math.hypot(u - p, v - q);
      let curve =
        "M" +
        u +
        " " +
        v +
        " Q" +
        ((u + p) / 2 + (v - q) * 0.17) +
        " " +
        ((v + q) / 2 - l * 0.34) +
        " " +
        p +
        " " +
        q;
      if (!mode.air) {
        const key = from + ":" + to;
        if (!lanes.has(key)) lanes.set(key, passage(a, b, islands));
        const points = lanes.get(key)!;
        if (points.length)
          curve =
            "M" + points.map(([x, z]) => project(x, 0, z).join(",")).join(" L");
      }
      g.querySelectorAll(":scope > path").forEach((s) =>
        s.setAttribute("d", curve),
      );
      g.querySelector("animateMotion")?.setAttribute("path", curve);
    });
  }
  let prev = 0,
    changing = false;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!w || !h || document.hidden) return;
    let changed = false;
    const speed = reduced ? 1 : 1 - Math.exp(-Math.min(now - prev, 55) * 0.013);
    for (const key of Object.keys(aim) as (keyof typeof aim)[]) {
      const diff = aim[key] - cam[key];
      if (diff) {
        cam[key] += diff * speed;
        if (Math.abs(diff) < 0.0005 || reduced) cam[key] = aim[key];
        changed = true;
      }
    }
    if (
      !changed &&
      !dirty &&
      ((reduced && !changing && launchStart === null) ||
        now - prev < (cam.span > 115 ? 120 : 40) ||
        !renderer)
    )
      return;
    if (!reduced && active.size > 1 && !constrained) {
      slowFrames = now - prev > 85 ? slowFrames + 1 : 0;
      if (slowFrames >= 8) {
        constrained = true;
        dirty = true;
      }
    }
    changing = light.update(
      now / 1000,
      Math.min(0.15, (now - prev) / 1000),
      reduced,
    );
    prev = now;
    if (changed || dirty) {
      position();
      dirty = false;
    }
    if (!renderer) return;
    const t = reduced ? 10 : now / 1000;
    sea.material.uniforms.time.value = t;
    sea.material.uniforms.span.value = cam.span;
    regions.material.uniforms.opacity.value = T.MathUtils.smoothstep(
      cam.span,
      45,
      118,
    );
    regions.visible = cam.span > 45;
    satellite(t, cam.span, w, h, !!mode.selected || mode.chain || mode.flat);
    sky(t, cam, nearby, !!mode.selected || mode.flat || mode.chain);
    boats.forEach((b, k) => {
      b.children[0].visible = light.glow.value > 0.15;
      const dir = k % 2 ? 1 : -1;
      const x =
          ((k * 17.1 + t * 0.36 * dir + 4000) % 40) -
          20 +
          Math.round(cam.x / 40) * 40,
        z = ((k * 9.75) % 28) - 14 + Math.round(cam.z / 28) * 28;
      b.visible =
        !islands.some((i) => Math.hypot(x - i.x, z - i.z) < i.outer + 0.51) &&
        cam.span < 75;
      b.position.set(x, 0.018, z);
      b.rotation.y = dir > 0 ? 0 : Math.PI;
    });
    const elapsed = launchStart === null ? 0 : (now - launchStart) / 1000;
    if (launchStart !== null) {
      if (elapsed > 8.3) finish();
      else
        report?.(
          elapsed < 2
            ? "T − " + Math.ceil(2 - elapsed)
            : elapsed < 5.5
              ? "Liftoff"
              : "Resetting pad",
        );
    }
    for (const entry of stage.values()) {
      if (
        entry.group.visible &&
        entry.buildings?.visible &&
        (entry.i.r * px > 37 || entry.i.company.id === mode.selected)
      )
        entry.animate?.(t, entry.i.company.id === mode.selected ? elapsed : 0);
    }
    updateWorkers(t);
    room?.update(t);
    if (shadowDirty) {
      renderer.shadowMap.enabled = cam.span < 80;
      renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
      shadowDirty = false;
    }
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  return {
    set,
    lighting: (v: Lighting) => {
      light.choose(v);
      dirty = true;
    },
    launch(cb: (label: string) => void) {
      if (!renderer || !isSpace(mode.selected) || launchStart !== null) return;
      launchStart = performance.now();
      report = cb;
      cb("T − 2");
      dirty = true;
    },
    zoom: (f: number) => zoom(f),
    north: () => {
      aim.yaw = 0;
    },
    recenter: () => aimAt(mode),
    rotate: (r: number) => {
      aim.yaw += r;
    },
    dispose() {
      finish();
      cancelAnimationFrame(raf);
      controller.abort();
      resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      for (const crowd of pool.values()) if (!crowd.g.parent) remove(crowd.g);
      teamObserver.disconnect();
      pool.clear();
      remove(scene);
      sun.shadow.dispose();
      renderer?.dispose();
    },
  };
}
