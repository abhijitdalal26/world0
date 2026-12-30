import { stuntApproach,stuntSites } from "./surf/stuntRuns";
import { inTideLane } from "./surf/tides";
import { replayCamera } from "./surf/replay";
import { riderScale } from "./surf/mapWater";
import { mobileResolution } from "./surf/mobileResolution";
import { pedestrianScale, streetWalk } from "./surf/streetWalk";
import { den } from "./surf/krakenPath";
import { lighthouse } from "./lighthouse";
import { polarWeight, inRun } from "./surf/polar";
import { updateChannelLabels } from "./surf/channelLabels";
import { photoCamera } from "./surf/photo";
import { coastGuide } from "./surf/coastGuide";
import { mapCamera } from "./surf/mapCamera";
import { oceanSpacing, surfIslands } from "./surf/channels";
import { mapRider, shoreFraction } from "./surf/mapRider";
import { overviewShip } from "./overviewShip";
import { mapBounds, limitStep, wheelGesture } from "./navigation";
import { siteUnit, fmt, metricNames, type Company } from "./layout";
import { spaceView } from "./spaceView";
import { preferredPeriod, showTime, clockTime, mission } from "./mission";
import { areasFor, groupNames } from "./campus";
import { lots, plan, campusPlan, plotName } from "./plots";
import { openBlock } from "./blocks";
import { shelves } from "./regions";
import { staff } from "./staff";
import { standingFigures } from "./standing";
import { teamFor } from "./team";
import {
  closeCampuses,
  fitsName,
  type CrowdCandidate,
  pickWorkers,
} from "./employeeMarkers";

import { orbit } from "./orbit";
import { focusScale } from "./focusScale";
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
    if (o instanceof T.Mesh || o instanceof T.Points) {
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
  guest?: boolean;
  guestSlug?: string;
};
export function createView(
  root: HTMLElement,
  atlas: Island[],
  choose: (id: string) => void,
  fail: () => void,
  exitDistrict: () => void,
  showTeam: (id: string) => void,
  inspect: (part: number) => void,
  reportTravel: (state:string)=>void,
) {
  let islands = atlas;
  let riding: Island[] | undefined;
  const canvas = root.querySelector("canvas")!;
  const labels = root.querySelector<HTMLElement>("[data-island-labels]")!;
  // Create each interactive pin once, the first time it fits on screen.
  function islandLabel(c: Company) {
    const button = document.createElement("button");
    button.dataset.island = c.id;
    const value = fmt(c.value);
    button.title = c.name + " · " + value + " " + metricNames.value;
    button.setAttribute("aria-label", "Visit " + c.name);
    button.onclick = () => choose(c.id);
    const logo = document.createElement("img");
    logo.className = "brand";
    logo.alt = "";
    logo.draggable = false;
    logo.src = "./marks/" + c.id + ".png";
    const name = document.createElement("span");
    name.textContent = c.name;
    if (c.divisions.length) {
      const divisions = document.createElement("small");
      divisions.textContent = (groupNames[c.id] ?? c.divisions.slice(0, 3)).join(" · ");
      name.append(divisions);
    }
    const amount = document.createElement("em");
    amount.textContent = value + " " + (c.private ? "private" : metricNames.value.toLowerCase());
    button.append(logo, name, amount);
    labels.append(button);
    return button;
  }
  const sectorLabels = Array.from(
    root.querySelectorAll<HTMLElement>("[data-sector]"),
  );
  const employeeLayer = root.querySelector<HTMLElement>(".employeeLayer")!;
  const guestPin = root.querySelector<HTMLButtonElement>(".guestPin")!;
  const leaders = root.querySelector<HTMLElement>(".leaderLayer")!;
  const hints = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-part]"),
  );
  let hovered = -1;
  const links = Array.from(root.querySelectorAll<SVGGElement>("[data-link]"));
  const pin = root.querySelector<HTMLElement>(".compass svg")!;
  let renderer: T.WebGLRenderer | undefined;
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 2000);
  const satellite = orbit(camera, () => {
    dirty = true;
  });
  const overviewFlight = overviewShip(
    camera,
    islands.find((i) => i.company.id === "SPCX"),
    () => {
      dirty = true;
    },
  );
  const inSpace = spaceView();
  scene.add(camera);
  const sun = new T.DirectionalLight(0xfff5df, 2.15);
  const skyLight = new T.HemisphereLight(0xf5fbff, 0xd7e5f5, 1.84);
  const light = illumination(sun, skyLight);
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
      shallows?: T.Object3D;
      ground?: { mesh: T.Mesh; paint: T.Material | T.Material[] };
      town?: T.Mesh;
      buildings?: T.Mesh;
      animate?: ReturnType<typeof activity>;
      tag?: HTMLElement;
    }
  >();
  const boats: T.Mesh[] = [];
  let overviewMesh: T.Mesh | undefined,
    first = true;
  const mapArea = root.querySelector<SVGSVGElement>(".flatMap")!;
  const lanes = new Map<string, Pt[]>();
  const largestRadius = islands.reduce(
    (largest, i) => Math.max(largest, i.r),
    0,
  );
  const byId = (id: string) => stage.get(id)!.i;
  let w = 0,
    h = 0,
    px = 1,
    raf = 0,
    dirty = true,
    shadowDirty = true;
  const limits = mapBounds(islands);
  const wheel = wheelGesture();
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
  const showcases = new Map<number, ReturnType<typeof exhibit>>();
  function setShowcases(id: string) {
    for (const item of showcases.values()) remove(item.g);
    showcases.clear();
    if (!renderer || !id) return;
    const i = byId(id),
      gallery = campusPlan(i),
      unit = siteUnit(i);
    for (const [part, k] of gallery.addresses) {
      if (k < lots.length) continue;
      const [dx, dz] = turn(gallery.coords[k], facing(i));
      const item = exhibit(i, part);
      item.g.position.set(
        i.x + dx * unit,
        (ground + 0.085) * unit,
        i.z + dz * unit,
      );
      item.g.scale.setScalar(unit * 0.163 * gallery.pitch);
      item.g.rotation.y = facing(i);
      item.update(0);
      scene.add(item.g);
      showcases.set(part, item);
    }
  }
  let workers: ReturnType<typeof staff> | undefined,
    room: ReturnType<typeof exhibit> | undefined,
    anchor: T.Vector3 | undefined;
  let traveller:ReturnType<typeof mapRider>|undefined,travel=false;
  let savedCamera: typeof cam|undefined, detailX=Infinity,detailZ=Infinity;
  const mobile = matchMedia("(pointer: coarse)").matches;
  const replay = replayCamera(mobile);
  let replaying = false;
  const surfResolution = mobileResolution(!mobile);
  const chase = mapCamera();
  const photo = photoCamera(chase.camera, chase.sky, () => renderer?.render(scene, chase.camera));
  const obstacles: T.Object3D[] = [];
  let updateLighthouse: ReturnType<typeof lighthouse> | undefined;
  let guide: ReturnType<typeof coastGuide> | undefined;
  let readingTricks = false, drawerOpen = false;
  let walking = false;
  // Cache a padded, local patch of coastline. Only two paths rotate under
  // the marker, even when the atlas contains hundreds of islands.
  const outlines = new WeakMap<Island, string>();
  let chart: Element | null = null, chartX = Infinity, chartZ = Infinity;
  let chartHeading = 0;
  let waypoint: {x:number; z:number; name:string} | undefined;
  let destinationIsland: Island | undefined, arrivedUntil = 0;
  function updateChannel(x: number, z: number, heading: number) {
    chartHeading = heading;
    const channel = root.querySelector("[data-channel]");
    if (!channel) return;
    if (chart !== channel || Math.hypot(x - chartX, z - chartZ) > 4) {
      const paths = ["", "", ""];
      for (const i of islands) {
        // The furthest rotating corner is hypot(26,20) from the player.
        if (Math.hypot(i.x - x, i.z - z) > i.outer + 38) continue;
        let path = outlines.get(i);
        if (!path) {
          path = "M" + i.points.map(([u,v]) => (i.x + u) + "," + (i.z + v)).join(" ") + "Z";
          outlines.set(i, path);
        }
        paths[polarWeight(i.x,i.z) >= 0.5 ? 2 : Number(i.company.sector === mode.sector)] += path;
      }
      channel.children[0].setAttribute("d", paths[0]);
      channel.children[1].setAttribute("d", paths[1]);
      channel.children[2].setAttribute("d", paths[2]);
      chart = channel;
      chartX = x;
      chartZ = z;
    }
    const pin = channel.parentElement?.querySelector("[data-waypoint]");
    const label = root.querySelector("[data-destination]");
    let destination = "Surf map";
    if (pin && waypoint) {
      const stunt=stuntSites.find(p=>p.name===waypoint?.name && p.x===waypoint.x && p.z===waypoint.z);
      const targetZ=stunt?stuntApproach(stunt,x,z):waypoint.z;
      const dx = waypoint.x - x, dz = targetZ - z;
      const distance = Math.hypot(dx, dz);
      // Use the actual sand outline, including bays, instead of the center.
      const fraction = destinationIsland
        ? shoreFraction(destinationIsland, x, z) : Infinity;
      const remaining = distance * (1 - 1 / Math.max(1, fraction));
      if (stunt ? traveller?.stuntSite?.id===stunt.id : remaining <= (destinationIsland ? 2 : 10) * riderScale) {
        waypoint = destinationIsland = undefined;
        arrivedUntil = performance.now() + 2000;
      } else {
        const u = -dx*Math.cos(heading) + dz*Math.sin(heading);
        const v = -dx*Math.sin(heading) - dz*Math.cos(heading);
        const scale = Math.max(1, Math.abs(u)/22, v/8, -v/16);
        pin.setAttribute("transform", `translate(${u/scale} ${v/scale})`);
        pin.setAttribute("visibility", "visible");
        destination = (stunt ? targetZ===stunt.z?"Entry ":"Line up ":"◆ ") + Math.round(remaining/riderScale) + " m";
      }
    }
    if (!waypoint) {
      if (pin?.getAttribute("visibility")==="visible") pin.setAttribute("visibility","hidden");
      if (performance.now() < arrivedUntil) destination = "Arrived";
    }
    if (label && label.textContent !== destination) {
      label.textContent = destination;
      label.toggleAttribute("data-route", destination !== "Surf map");
    }
    const skull = channel.parentElement?.querySelector("[data-kraken-bearing]");
    if (skull) {
      // Keep the skull upright and pin distant targets to the chart edge.
      const dx = den.x - x, dz = den.z - z;
      const angle = heading - Math.atan2(dx, dz);
      const u = Math.sin(angle), v = -Math.cos(angle);
      const edge = Math.min(21.5 / Math.abs(u), (v < 0 ? 15.5 : 7.5) / Math.abs(v));
      const distance = Math.min(Math.hypot(dx, dz), edge);
      skull.setAttribute("visibility", "visible");
      skull.setAttribute("transform", `translate(${distance*u} ${distance*v})`);
      const arms = channel.querySelector("[data-kraken-arms]");
      const pose = `translate(${den.x} ${den.z}) rotate(${den.yaw*180/Math.PI})`;
      if (arms?.getAttribute("transform") !== pose) arms?.setAttribute("transform", pose);
    }
    const markers = channel.querySelector("[data-beacons]");
    if (markers && traveller) {
      const beacons = traveller.beacons;
      if (beacons.length || markers.hasAttribute("data-active")) {
        markers.toggleAttribute("data-active", !!beacons.length);
        for (let i = 0; i < markers.children.length; i++) {
          const dot = markers.children[i], site = beacons[i];
          const opacity = !site ? "0" : site.ready ? "1" : ".35";
          if (dot.getAttribute("opacity") === opacity) continue;
          dot.setAttribute("opacity", opacity);
          if (!site) continue;
          dot.setAttribute("cx", String(site.x * riderScale));
          dot.setAttribute("cy", String(site.z * riderScale));
          dot.setAttribute("fill", site.kind === "Aegis" ? "#59ffd2" : site.kind === "Blast" ? "#ff8950" : "#86bbff");
        }
      }
    }
    updateChannelLabels(root.querySelector<SVGGElement>("[data-island-names]"), nearby, x, z, heading);
    // North in the rider's rotating frame. The letter stays upright.
    const north = channel.parentElement?.querySelector("[data-north]");
    if (north) {
      const u = -Math.sin(heading), v = Math.cos(heading);
      const edge = Math.min(22 / Math.abs(u), (v < 0 ? 16 : 8) / Math.abs(v));
      north.setAttribute("transform", `translate(${(edge*u).toFixed(2)} ${(edge*v).toFixed(2)})`);
      north.lastElementChild?.setAttribute("transform", `translate(${(-3.35*u).toFixed(2)} ${(-3.35*v).toFixed(2)})`);
      north.firstElementChild?.setAttribute("transform", `rotate(${180 + heading * 180 / Math.PI})`);
    }
    channel.setAttribute("transform", `rotate(${180+heading*180/Math.PI}) translate(${-x} ${-z})`);
  }
  scene.add(chase.sky);
  const streets = streetWalk(
    (i) => stage.get(i.company.id)?.buildings,
    (i) => traveller?.polarTerrain?.getObjectByName("polar:" + i.company.id),
  );
  // The coastline, town and landmarks share an island-local origin.
  // Move their root and the independent crowd cache together on mode changes.
  function placeIslands(layout: Island[]) {
    islands = layout;
    for (const i of islands) {
      const entry = stage.get(i.company.id)!;
      entry.i = i;
      entry.group.position.set(i.x, 0, i.z);
      pool.get(i.company.id)?.g.position.set(i.x, 0, i.z);
    }
    nearby = [];
    shadowDirty = true;
  }
  function stopTravel(){
    replay.reset();
    replaying = false;
    if(!travel)return;
    endGlance();
    photo.close();
    walking = drawerOpen = readingTricks = travel = false;
    waypoint = destinationIsland = undefined;
    arrivedUntil = 0;
    updateBuffer();
    traveller!.release();
    traveller!.stopSound();
    traveller!.root.visible = false;
    traveller!.water.group.visible=false;sea.visible=true;
    scene.fog = null;
    chase.sky.visible = false;
    guide?.hide();
    placeIslands(atlas);
    chart = null;
    touches.clear();
    if(savedCamera) cam = {...savedCamera};
    aim = {...cam};
    dirty=true;reportTravel("");
  }
  function startTravel(id:string){
    if(!renderer||travel)return;
    placeIslands(riding ??= surfIslands(atlas));
    if(!traveller){traveller=mapRider(islands,reportTravel);scene.add(traveller.root,traveller.water.group);
      traveller.water.material.uniforms.haze.value = chase.fog.color;
      traveller.water.material.uniforms.warm=light.warm;}
    traveller.water.group.visible=true;sea.visible=false;
    scene.fog = chase.fog;
    chase.sky.visible = true;
    guide ??= coastGuide(root,scene);
    obstacles.length = 0;
    savedCamera={...cam};travel=true;detailX=Infinity;traveller.start(id,cam.x*oceanSpacing,cam.z*oceanSpacing);
    updateBuffer();
    cam={...cam,x:traveller.root.position.x,z:traveller.root.position.z,angle:.67,span:w<600?4.7:7.8};
    aim={...cam};dirty=true;canvas.focus({preventScroll:true});
  }
  const fallback = () => {
    stopTravel();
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
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFShadowMap;
    renderer.shadowMap.autoUpdate = false;
    sun.castShadow = true;
    const shadowSize = mobile ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.bias = -0.00032;
    sun.shadow.normalBias = 0.009;
    scene.add(sea, sun, sun.target, skyLight);
  } catch {
    fallback();
  }
  canvas.addEventListener("webglcontextlost", fallback);
  islands.forEach((i) => {
    const group = new T.Group();
    stage.set(i.company.id, { i, group });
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
  let flightView = 0;
  let sectorOverviewSpan = 125;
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
        : m.selected === "SPCX" && m.district === 2
          ? 0.52
          : anchor
            ? 0.91
            : selected
              ? 0.8
              : 0.76;
    const topSpace =
      root.dataset.immersive === "true" ? 0 : w < 1100 && !m.chain ? 104 : 62;
    const pad = m.selected === "SPCX" && m.district === 2 && renderer;
    const padX = !pad && m.panel && !narrow ? Math.min(408, w * 0.39) : 0;
    const padY = pad
      ? m.panel
        ? 88
        : 0
      : m.panel && narrow
        ? Math.min(460, h * 0.52)
        : 0;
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
      span = Math.min(span, 35);
    }
    // A wide viewport can fit one sector at a larger span than the world LOD cutoff.
    if (!selected && !m.route && m.sector !== "World") {
      sectorOverviewSpan = Math.max(125, span * 1.15);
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
      // Frame the walkways and the garden between the island labels.
      if (m.district < 0 && !m.chain && m.panel) {
        yaw = facing(selected);
        span =
          (selected.r * w) /
          Math.min((w - padX) * 0.47, (h - padY - topSpace) * 0.64);
        x = selected.x;
        z = selected.z;
      }
      // Preserve differences in scale while keeping even small campuses navigable.
      if (m.district === -1 && !m.chain)
        span /= focusScale(selected.r, largestRadius, narrow);
      if (m.district >= 0) span *= (5 * siteUnit(selected)) / selected.r;
      if (m.selected === "SPCX" && m.district === 2) {
        const unit = siteUnit(selected);
        yaw = facing(selected) + 0.14;
        const [dx, dz] = turn([0.06, -0.73], facing(selected));
        const [u, v] = turn(
          [0, -(ground + 1.89 + 3.05 * flightView) / Math.tan(angle)],
          yaw,
        );
        x = selected.x + (dx + u) * unit;
        z = selected.z + (dz + v) * unit;
        span =
          unit *
          w *
          Math.max(
            (4.12 + 6.93 * flightView) / Math.max(120, h - padY - topSpace),
            (3.52 + 3.58 * flightView) / (w - padX),
          );
      } else if (isSpace(m.selected) && m.district === 2) {
        span *= 0.93;
        z = selected.z - 0.67 * selected.r;
      } else if (m.district === 3) {
        const [dx, dz] = turn(lots[plan(selected).get(3)!], facing(selected));
        span *= 0.54;
        x = selected.x + dx * siteUnit(selected);
        z =
          selected.z +
          dz * siteUnit(selected) -
          (1.75 * siteUnit(selected)) / Math.tan(angle);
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
          span *= room ? 0.18 * campusPlan(selected).pitch : 0.235;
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
          (anchor && selected
            ? (0.24 *
                siteUnit(selected) *
                (room ? campusPlan(selected).pitch : 1)) /
              Math.tan(angle)
            : 0),
      ],
      yaw,
    );
    yaw =
      cam.yaw + Math.atan2(Math.sin(yaw - cam.yaw), Math.cos(yaw - cam.yaw));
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
  let period: number = preferredPeriod(),
    backgroundStart: number | null = reduced ? null : performance.now(),
    pausedAt: number | null = null,
    lastTick = -1;
  let notify: ((t: number) => void) | undefined;
  function finish() {
    if (pausedAt !== null && launchStart !== null)
      backgroundStart = launchStart + performance.now() - pausedAt;
    launchStart = null;
    pausedAt = null;
    flightView = 0;
    notify = undefined;
    lastTick = -1;
    report?.("");
    report = undefined;
    dirty = true;
  }
  let previousIsland: typeof aim | undefined;
  let previousMap: typeof aim | undefined;
  let inspectionSpan = 0;
  let scrollExit = false;
  function set(m: Options) {
    if (!mode.selected && m.selected && !mode.chain && !first)
      previousMap = { ...cam };
    if (mode.selected !== m.selected) {
      previousIsland = undefined;
      scrollExit = false;
    } else if (m.selected && mode.district < 0 && m.district >= 0)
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
      if (mode.selected !== m.selected) setShowcases(m.selected);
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
          gallery = campusPlan(i),
          lot = gallery.addresses.get(m.district)!,
          unit = siteUnit(i);
        const [dx, dz] = turn(gallery.coords[lot], facing(i));
        anchor = new T.Vector3(
          i.x + dx * unit,
          (ground +
            (lot >= lots.length
              ? 0.085
              : lot === 3 || lot === 4 || lot === 8
                ? 0.35
                : 0.07)) *
            unit,
          i.z + dz * unit,
        );
        if (renderer && lot >= lots.length) {
          room = showcases.get(m.district);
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
    if(travel){dirty=true;return;}
    if (backToIsland && scrollExit) {
      scrollExit = false;
      previousIsland = undefined;
    } else if (backToIsland && previousIsland) aim = { ...previousIsland };
    else if (backToMap && previousMap) aim = { ...previousMap };
    else if (change || first) aimAt(m, first);
    if (!m.selected) previousMap = undefined;
    first = false;
    dirty = true;
  }
  function updateBuffer() {
    if (!renderer || !w || !h) return;
    const ratio = travel
      ? surfResolution.ratio(w, h, devicePixelRatio)
      : Math.min(devicePixelRatio, 1.75);
    renderer.setDrawingBufferSize(w, h, ratio);
    renderer.getDrawingBufferSize(sea.material.uniforms.resolution.value);
    surfResolution.reset();
  }
  function resize() {
    const width = root.clientWidth, height = root.clientHeight;
    if (w === width && h === height) return;
    previousIsland = previousMap = undefined;
    w = width;
    h = height;
    if (!w || !h) return;
    updateBuffer();
    if(travel) dirty=true;
    else aimAt(mode, true);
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
  function moveTo(x: number, z: number) {
    const margin = Math.max(6, Math.min(32, aim.span * 0.25));
    aim.x = limitStep(x, aim.x, limits.minX - margin, limits.maxX + margin);
    aim.z = limitStep(z, aim.z, limits.minZ - margin, limits.maxZ + margin);
  }
  function pan(dx: number, dy: number) {
    moveTo(...onPlane(w / 2 - dx, h / 2 - dy));
  }
  function tilt(delta: number) {
    if (renderer && !mode.flat) aim.angle = clip(aim.angle + delta, 0.38, 1.49);
  }
  function zoom(f: number, x = w / 2, y = h / 2) {
    hover(-1);
    if (!Number.isFinite(f) || f <= 0) return;
    const [a, b] = onPlane(x, y);
    const maxSpan = Math.max(
      270,
      (limits.maxX - limits.minX) * 1.18,
      ((limits.maxZ - limits.minZ) * w) / Math.max(160, h - 100),
    );
    aim.span = limitStep(aim.span * f, aim.span, 0.36, maxSpan);
    const [u, v] = onPlane(x, y);
    moveTo(aim.x + a - u, aim.z + b - v);
    if (
      mode.district >= 0 &&
      launchStart === null &&
      f > 1 &&
      !scrollExit &&
      aim.span >= inspectionSpan * 1.65
    ) {
      // Scrolling back out closes detail without restoring a distant saved camera.
      scrollExit = true;
      exitDistrict();
    }
  }
  function pick(x: number, y: number) {
    const [u, v] = onPlane(x, y, cam);
    const dx = Math.sin(cam.yaw) * ground / Math.tan(cam.angle);
    const dz = Math.cos(cam.yaw) * ground / Math.tan(cam.angle);
    return islands.find((i) => {
      const x = u - i.x + dx * siteUnit(i);
      const z = v - i.z + dz * siteUnit(i);
      return Math.abs(x) <= i.outer && Math.abs(z) <= i.outer &&
        inside(i.points, x, z);
    });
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
    if (!id || mode.chain || launchStart !== null) return -1;
    const i = byId(id),
      unit = siteUnit(i);
    if (unit * px < 14) return -1;
    const [a, b] = onPlane(x, y, cam);
    const [dx, dz] = turn([(a - i.x) / unit, (b - i.z) / unit], -cam.yaw);
    const [lx, lz] = turn(
      [dx, dz + (ground + 0.17) / Math.tan(cam.angle)],
      cam.yaw - facing(i),
    );
    const { addresses, coords, pitch } = campusPlan(i);
    for (const [part, k] of addresses) {
      const [u, v] = coords[k];
      if (k >= lots.length) {
        const correction = (0.1 - 0.25 * pitch) / Math.tan(cam.angle);
        const [cx, cz] = turn([0, correction], cam.yaw - facing(i));
        if (
          Math.abs(lx - u - cx) < pitch / 2 &&
          Math.abs(lz - v - cz) < pitch / 2
        )
          return part;
        continue;
      }
      const depth = k === 8 ? 1.05 : k >= 6 ? 0.51 : k >= 3 ? 1.04 : 0.68;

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
  let glancePointer: number | undefined;
  function endGlance(id = glancePointer) {
    if (id === undefined || id !== glancePointer) return;
    touches.delete(id);
    glancePointer = undefined;
    chase.releaseGlance();
    canvas.style.cursor = "default";
  }
  let click: Pt = [0, 0],
    moved = false;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (travel) {
        const glance = !walking && !chase.seated && e.pointerType === "mouse" && e.button === 0;
        if ((walking || chase.seated || glance) && !readingTricks) {
          if (glance) {
            glancePointer = e.pointerId;
            canvas.style.cursor = "grabbing";
          }
          canvas.setPointerCapture(e.pointerId);
          touches.set(e.pointerId, [e.clientX, e.clientY]);
        }
        return;
      }
      if (!touches.size) aim = { ...cam };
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
      if (travel) {
        const last = touches.get(e.pointerId);
        if (last && e.pointerId === glancePointer) {
          if (readingTricks || walking || chase.seated) return endGlance(e.pointerId);
          chase.glanceBy(e.clientX - last[0], e.clientY - last[1]);
          touches.set(e.pointerId, [e.clientX, e.clientY]);
          return;
        }
        if ((walking || chase.seated) && !readingTricks && last) {
          if (touches.size === 1) {
            chase.lookAround(e.clientX - last[0], e.clientY - last[1]);
          } else {
            const pair = [...touches.entries()].find(([id]) => id !== e.pointerId)![1];
            const before = Math.hypot(last[0] - pair[0], last[1] - pair[1]);
            const after = Math.hypot(e.clientX - pair[0], e.clientY - pair[1]);
            if (Math.min(before, after) > 8)
              chase.zoomStreet(1000 * Math.log(before / after));
          }
          touches.set(e.pointerId, [e.clientX, e.clientY]);
        }
        return;
      }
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
        const before = Math.hypot(prev[0] - pair[0], prev[1] - pair[1]);
        const after = Math.hypot(e.clientX - pair[0], e.clientY - pair[1]);
        pan(dx / 2, dy / 2);
        if (Math.min(before, after) > 8)
          zoom(
            clip(before / after, 0.84, 1.19),
            (e.clientX + pair[0]) / 2 - r.left,
            (e.clientY + pair[1]) / 2 - r.top,
          );
      } else if (e.shiftKey || e.buttons === 2) {
        aim.yaw -= dx * 0.008;
        tilt(-dy * 0.005);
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
      endGlance(e.pointerId);
      if (!touches.delete(e.pointerId) || travel) return;
      canvas.style.cursor = "grab";
      if (!moved && e.button === 0) {
        const r = canvas.getBoundingClientRect(),
          i = pick(e.clientX - r.left, e.clientY - r.top);
        const j = lotAt(e.clientX - r.left, e.clientY - r.top);
        if (j >= 0) {
          if (!mode.selected) choose(campusInView());
          inspect(j);
        } else if (i && i.company.id !== mode.selected) choose(i.company.id);
      }
    },
    options,
  );
  canvas.addEventListener(
    "pointercancel",
    (e) => {
      endGlance(e.pointerId);
      touches.delete(e.pointerId);
      moved = true;
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      endGlance(e.pointerId);
      if (touches.delete(e.pointerId)) moved = true;
    },
    options,
  );
  window.addEventListener(
    "blur",
    () => {
      endGlance();
      touches.clear();
      moved = true;
    },
    options,
  );
  canvas.addEventListener("contextmenu", (e) => e.preventDefault(), options);
  root.addEventListener(
    "wheel",
    (e) => {
      if (travel) {
        if ((walking || chase.seated) && !readingTricks && e.target === canvas) {
          e.preventDefault();
          chase.zoomStreet(e.deltaY);
        }
        return;
      }
      // A pointer over an island label is still over the map, unlike a scrolling panel.
      if (
        e.target !== canvas &&
        !(e.target as Element).closest(
          ".pins, .employeeLayer, .founderPin, .guestPin",
        )
      )
        return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      if (
        aim.span > cam.span * 1.42 ||
        aim.span < cam.span * 0.7 ||
        Math.hypot(aim.x - cam.x, aim.z - cam.z) > cam.span * 0.4
      )
        aim = { ...cam };
      const { kind, dx, dy, factor } = wheel(e);
      if (kind === "pan") pan(-dx, -dy);
      else if (kind === "tilt") tilt(-dy * 0.003);
      else {
        // Bound accumulated input before a slow frame can send the camera far away.
        const limited = clip(
          aim.span * factor,
          cam.span * 0.7,
          cam.span * 1.42,
        );
        zoom(limited / aim.span, e.clientX - r.left, e.clientY - r.top);
      }
    },
    { ...options, passive: false },
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      if(travel)return;
      const dirs: Record<string, Pt> = {
        ArrowLeft: [75, 0],
        ArrowRight: [-75, 0],
        ArrowUp: [0, 75],
        ArrowDown: [0, -75],
      };
      if (e.key === "PageUp" || e.key === "PageDown") {
        tilt(e.key === "PageUp" ? 0.1 : -0.1);
        e.preventDefault();
      }
      if (dirs[e.key]) {
        pan(...dirs[e.key]);
        e.preventDefault();
      }
      if (e.key === "+" || e.key === "=") zoom(0.72);
      if (e.key === "-") zoom(1.4);
    },
    options,
  );
  const travelKeys=new Set(["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","KeyJ","KeyE","KeyF","KeyG","KeyX","KeyK","KeyV","KeyQ","KeyR","KeyP","KeyC","KeyN","ShiftLeft","ShiftRight"]);
  function travelKey(e:KeyboardEvent){
    if (!travel || readingTricks || drawerOpen || !travelKeys.has(e.code)) return;
    if (e.type === "keydown" && (e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement)) return;
    e.preventDefault();if(!e.repeat)traveller?.input(e.code,e.type==="keydown");
  }
  window.addEventListener("pointerdown",()=>{
    if(travel && !readingTricks && !drawerOpen) traveller?.resumeSound();
  },options);
  window.addEventListener("keydown",travelKey,options);window.addEventListener("keyup",travelKey,options);
  window.addEventListener("blur",()=>traveller?.release(),options);
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden) traveller?.release();
  },options);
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
  // Each visible waterfront owns its figures, including visiting hosts.
  const standing = standingFigures(scene, () => {
    dirty = true;
  }, reduced);
  const occupied: number[][] = [];
  let shortcuts: number[] = [];
  const localPoint = new T.Vector3();
  function updateWorkers(t: number) {
    if (travel) {
      for (const id of active) {
        const island = byId(id);
        // Staff models are about 0.32 campus units tall at map scale.
        const scale = (1.8 * pedestrianScale(island)) / (0.32 * siteUnit(island));
        pool.get(id)!.update(t, -1, scale);
      }
      return;
    }
    for (const id of active) if (id !== focusId) pool.get(id)!.update(t);
    if (!workers) return;
    if (
      employeeLayer.dataset.team !== focusId ||
      employeeLayer.hidden ||
      !employeeLayer.childElementCount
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
    const visible = workers.targets.map((target) => {
      const v = localPoint.copy(target).applyMatrix4(workers!.g.matrixWorld);
      return project(v.x, v.y, v.z);
    });
    const size = Math.max(
      w < 720 ? 27 : 32,
      Math.min(36, px * workers.g.scale.x * 0.36),
    );
    const edge = !mode.panel || w < 720 ? w : w - Math.min(385, w * 0.38) - 18;
    const bottom = mode.panel && w < 720 ? h * 0.5 - 8 : h;
    const ring = clip(px * workers.g.scale.x * 0.36, 10, 36);
    shortcuts = pickWorkers(
      visible,
      occupied,
      buttons.map((_, i) => shortcuts[i] ?? -1),
      size,
      edge,
      bottom,
      w < 1100 ? 104 : 64,
      held,
    );
    const boxes = occupied.slice();
    for (const i of shortcuts)
      if (i >= 0) boxes.push([...visible[i], size / 2, w < 720 ? 10 : 14]);

    const showNames = byId(focusId).r * px > Math.min(w, h) * 0.62;
    buttons.forEach((button, j) => {
      const k = shortcuts[j];
      button.hidden = k < 0;
      if (k < 0) return;
      const [x, y] = visible[k];
      const label = button.firstElementChild as HTMLElement;
      const halfWidth = 12 + (label.textContent?.length ?? 0) * 3.55;
      const yName = y - Math.max(15, ring * 0.81) - 11;
      // Skip the target directly below this caption.
      const clear =
        showNames &&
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
  function position(cameraOnly=false) {
    // During a ride the perspective camera and the heading-up minimap
    // are both updated in frame(). Reuse the nearby islands between LOD passes.
    if (travel && cameraOnly) return;
    px = w / cam.span;
    nearby = islands.filter(
      (i) =>
        Math.abs(i.x - cam.x) < Math.max(28, cam.span * 0.72) + i.outer &&
        Math.abs(i.z - cam.z) < Math.max(22, cam.span * 0.6) + i.outer,
    );
    const { x, z, angle, yaw } = cam;
    // Keep the near edge of the water in front of the camera on tall displays.
    const distance = Math.max(420, h / (2 * px * Math.tan(angle)) + 32);
    camera.far = Math.max(2000, distance * 2);
    const radius = distance * Math.cos(angle);
    camera.position.set(
      x + radius * Math.sin(yaw),
      distance * Math.sin(angle),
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
    if(cameraOnly)return;
    pin.style.transform = "rotate(" + yaw + "rad)";
    const size = Math.min(55, Math.max(2, cam.span * 0.7));
    // Use the ocean glint bearing for island shadows during a ride.
    if (travel) sun.position.set(x - 12, 30, z + 25.2);
    else sun.position.set(x - 22, 32, z - 14);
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
    const immersive = root.dataset.immersive === "true";
    const boxes: number[][] = [];
    const distant =
      cam.span > (mode.sector === "World" ? 99 : sectorOverviewSpan);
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
        b < (immersive ? 35 : w < 1100 ? 140 : 106) ||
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
    if (travel) obstacles.length = 0;
    for (const entry of sorted) {
      const { i, group } = entry;
      const [sx, sy] = project(i.x, 0, i.z);
      // A turn can reveal either coast. Keep a ring of inexpensive towns
      // out to the fog line and detailed campuses within riding distance.
      const shore = travel ? Math.hypot(x-i.x,z-i.z) - i.outer : Infinity;
      const rad = px * i.outer;
      // Keep the lighthouse visible from the far side of the channel.
      const detailRange = i.company.id === "GOOG" ? 24 : 14;
      const detailed = travel ? shore < detailRange : rad > 34;
      const show = travel ? shore < chase.fog.far + 3 : sx > -rad && sx < w + rad && sy > -rad && sy < h + rad * 1.5;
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
      if (renderer && group.visible && !group.children.length) {
        const land = terrain(i);
        group.position.copy(land.position);
        group.scale.copy(land.scale);
        const mesh = land.children[0] as T.Mesh;
        entry.ground = { mesh, paint: mesh.material };
        entry.shallows = land.children[1];
        group.add(...[...land.children]);
      }
      // The riding shader draws its own shallows.
      if (entry.shallows) entry.shallows.visible = !travel;
      if (entry.ground && group.visible)
        entry.ground.mesh.material = travel ? traveller!.water.beach : entry.ground.paint;
      if (renderer && group.visible && !detailed && !entry.town) {
        entry.town = town(i);
        group.add(entry.town);
      }
      if (!renderer && show)
        path +=
          "M" +
          i.points
            .map(([u, v]) => project(i.x + u, 0, i.z + v).join(","))
            .join("L") +
          "Z";
      if (renderer && group.visible && detailed && !entry.buildings) {
        const hubs: number[][] = [];
        // Cities are cached across atlas and ride views. Use the surfing latitude in both.
        entry.buildings = city(i, hubs, polarWeight(travel ? i.x : i.x * oceanSpacing,travel ? i.z : i.z * oceanSpacing) >= 0.5);
        if (i.company.id === "GOOG") updateLighthouse = lighthouse(entry.buildings);
        entry.buildings.material = light.facades;
        entry.animate = activity(entry.buildings, i, hubs);
        if (i.company.id === "SPCX") {
          const site = entry.buildings;
          import("three/examples/jsm/loaders/GLTFLoader.js")
            .then(({ GLTFLoader }) =>
              new GLTFLoader().loadAsync("./models/Starbase.glb"),
            )
            .then(({ scene: model }) => {
              if (controller.signal.aborted) {
                remove(model);
                return;
              }
              const skins = [
                ["ShipSkin", "Starship"],
                ["BoosterSkin", "Super Heavy"],
              ].map(([skin, part]) => [
                model.getObjectByName(skin),
                site.getObjectByName(part),
              ]);
              const tower = model.getObjectByName("TowerTrim");
              if (
                !tower ||
                !skins.every(
                  ([skin, part]) =>
                    skin instanceof T.Mesh && part instanceof T.Mesh,
                )
              ) {
                remove(model);
                return;
              }
              for (const [skin, part] of skins) {
                if (!(skin instanceof T.Mesh && part instanceof T.Mesh))
                  continue;
                part.geometry.dispose();
                part.geometry = skin.geometry;
                part.material = skin.material;
                part.userData.blender = true;
              }
              site.add(tower);
              dirty = shadowDirty = true;
            })
            .catch(() => console.warn("Using built-in Starbase shapes"));
        }
        group.add(entry.buildings);
      }

      if (entry.town) entry.town.visible = !detailed;
      if (entry.buildings) {
        entry.buildings.visible = detailed;
      }
      if (travel && entry.buildings && shore < 3.5) {
        obstacles.push(entry.buildings);
        const ridge = traveller?.polarTerrain?.getObjectByName("polar:" + i.company.id);
        if (ridge) obstacles.push(ridge);
      }
      const focus = routeIDs.includes(i.company.id);
      const active = mode.selected === i.company.id || (travel && Math.hypot(cam.x-i.x,cam.z-i.z)<i.outer+3);
      const campus = entry.buildings;
      if (campus && (active || campus.userData.open === -2)) {
        openBlock(campus, active && showcases.size ? -2 : -1);
      }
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
      if (travel) continue;
      const [tx, top] = project(
        i.x,
        i.r * (active ? 0.85 : 0.87),
        i.z - i.r * 0.27,
      );
      const ty =
        !immersive && !mode.chain && tx < (w >= 971 ? 430 : 215) && top > 28 && top < 127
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
        ty > (immersive ? 0 : w < 1100 ? 148 : 114) &&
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
          ty < height + 5 ||
          (immersive && tx + width / 2 > w - 68 && ty - height < 68) ||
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
      if (!visible) {
        if (entry.tag) entry.tag.hidden = true;
      } else {
        const tag = entry.tag ??= islandLabel(i.company);
        tag.hidden = false;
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
      travel || !renderer || mode.district !== -1 || launchStart !== null || !focusId;
    occupied.length = 0;
    if (!mode.selected)
      for (const [x, y, width, height] of boxes)
        occupied.push([x, y - height / 2, width / 2, height / 2]);
    standing.clear();
    const pins = Array.from(leaders.children) as HTMLButtonElement[];
    for (const pin of [...pins, guestPin]) {
      pin.hidden = true;
      pin.classList.remove("standingPin");
    }
    // Atlas portrait figures and screen-space labels are intentionally
    // oversized for the overhead view. Keep ordinary workers on the coast.
    if (travel) return;
    // Geometry follows the visible island, not the panel or label layout.
    for (const { i, group } of sorted) {
      const selected = i.company.id === mode.selected;
      // During a flight, avoid fetching figures from islands we pass.
      // At map scale their models are only a few pixels tall.
      if (!selected && (!renderer || mode.selected || siteUnit(i) * px < 24))
        continue;
      if (renderer && !group.visible) continue;
      const labels =
        selected && !mode.chain && launchStart === null && mode.district < 0;
      standing.show(
        i,
        camera,
        w,
        h,
        occupied,
        labels ? pins : undefined,
        labels && mode.guest ? guestPin : undefined,
        selected ? mode.guestSlug : undefined,
        !!renderer,
      );
    }
    // Prioritize brands and departments, then reveal more names as space permits.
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
        unit = siteUnit(i);
      const { addresses, coords, pitch, featured } = campusPlan(i);
      const names = areasFor(i.company);
      const order = new Set([
        hovered,
        2,
        ...featured.filter((j) => addresses.get(j)! < lots.length),
        0,
        1,
        3,
        ...featured,
        ...addresses.keys(),
      ]);
      for (const j of order) {
        const k = addresses.get(j);
        if (
          k === undefined ||
          (phone &&
            j >= 4 &&
            !featured.includes(j) &&
            hovered !== j &&
            unit * px < 50) ||
          shown.has(k) ||
          mode.district === j ||
          (mode.district >= 0 && hovered !== j)
        )
          continue;
        if (
          k >= lots.length &&
          hovered !== j &&
          unit * px * pitch < 51 &&
          (phone ||
            !featured.includes(j) ||
            i.company.divisions.includes(names[j]))
        )
          continue;
        const [u, v] = turn(coords[k], facing(i));
        const height =
          k >= lots.length
            ? 0.08
            : k === 5
              ? 2.45
              : k === 3 || k === 4
                ? 1.13
                : k >= 6
                  ? 0.56
                  : 0.77;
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
        const panelRight =
          mode.panel && !phone ? w - Math.min(408, w * 0.39) : w;
        const panelBottom = mode.panel && phone ? h * 0.5 : h;
        if (mid > panelBottom || x - half < 0 || x + half > panelRight)
          continue;
        const offset = (phone ? [0, -32, -64, 32] : [0, -32, 32]).find(
          (d) =>
            mid + d < panelBottom - 12 &&
            fitsName(x, mid + d, half, panelRight, phone ? 54 : 60, occupied),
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
  let firstRender = true;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    if (!w || !h || document.hidden) return;
    if (replaying) { prev = now; return; }
    if (photo.active) {
      prev = now;
      if (dirty) {
        chase.camera.aspect = w / h;
        chase.camera.updateProjectionMatrix();
        photo.change("PhotoRedraw");
        dirty = false;
      }
      return;
    }
    if (readingTricks || drawerOpen) {
      prev = now;
      if (!dirty) return;
    }
    const star = mode.selected === "SPCX";
    const elapsed =
      launchStart === null
        ? 0
        : Math.max(0, ((pausedAt ?? now) - launchStart) / 1000);
    const time = star ? showTime(elapsed, period) : elapsed;
    const ambient =
      backgroundStart === null || reduced
        ? 0
        : showTime((now - backgroundStart) / 1000, period);
    if (star && launchStart !== null) {
      const shot = mission(time);
      if (shot.view !== flightView) {
        flightView = shot.view;
        aimAt(mode);
      }
      const tick = Math.floor((elapsed % period) * 5);
      if (lastTick !== tick) {
        lastTick = tick;
        report?.(shot.label);
        notify?.(elapsed % period);
      }
    }
    let cameraOnly=false;
    if(travel&&traveller){
      if (!readingTricks && !drawerOpen && surfResolution.sample(now - prev)) updateBuffer();
      const dt=Math.min(.08,Math.max(0,(now-prev)/1000));
      traveller.water.material.uniforms.night.value=Math.max(light.glow.value,traveller.neon);
      const player=traveller.update(dt, streets, reduced);
      if (!readingTricks) replay.update(player, dt);
      // Clear the last footprint from the shadow map when remounting.
      if (walking && player.wet) {
        touches.clear();
        shadowDirty = true;
      }
      walking = !player.wet;
      if(Math.hypot(cam.x-player.x,cam.z-player.z)>40){detailX=Infinity;touches.clear();}
      aim.x=cam.x=player.x;
      aim.z=cam.z=player.z;
      chase.follow(player, w/h, dt, detailX === Infinity, reduced, obstacles, surfResolution.low);
      traveller.root.visible = !walking || !chase.closeUp;
      guide?.update(chase.camera,nearby,player,w,h,dt,detailX===Infinity,reduced);
      updateChannel(player.x, player.z, player.heading);

      cameraOnly=!dirty&&Math.hypot(cam.x-detailX,cam.z-detailZ)<.52;
      if(!cameraOnly){detailX=cam.x;detailZ=cam.z;}
    }
    let changed = travel;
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
      ((reduced && launchStart === null && (!changing || now - prev < 1000)) ||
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
    light.riding.value = travel;
    changing = light.update(
      now / 1000,
      Math.min(0.15, (now - prev) / 1000),
      reduced,
      travel && traveller?.cruising,
    );
    if (travel && traveller) {
      const {strength,flash,darkness}=traveller.weather;
      sun.intensity *= 1 - .76*strength + .24*flash;
      skyLight.intensity *= 1 - .24*strength - .16*darkness + .28*flash;
      sun.color.b += .16*strength;
      skyLight.color.r *= 1-.18*strength;
    }
    prev = now;
    if (changed || dirty) {
      position(cameraOnly);
      dirty = false;
    }
    if (!renderer) return;
    const t = reduced ? 10 : now / 1000;
    updateLighthouse?.(t, light.glow.value);
    sea.material.uniforms.time.value = t;
    sea.material.uniforms.span.value = cam.span;
    regions.material.uniforms.opacity.value = T.MathUtils.smoothstep(
      cam.span,
      45,
      118,
    );
    regions.visible = cam.span > 45;
    satellite(t, cam.span, w, h, !!mode.selected || mode.chain || mode.flat);
    overviewFlight.update(
      w,
      h,
      cam.span,
      ambient,
      t,
      reduced,
      !!mode.selected || mode.flat || mode.chain,
    );

    sky(t, cam, nearby, !!mode.selected || mode.flat || mode.chain);
    boats.forEach((b, k) => {
      b.children[0].visible = light.glow.value > 0.15;
      const dir = k % 2 ? 1 : -1;
      const x =
          ((k * 17.1 + t * 0.36 * dir + 4000) % 40) -
          20 +
          Math.round(cam.x / 40) * 40,
        z = ((k * 9.75) % 28) - 14 + Math.round(cam.z / 28) * 28;
      const stunt=travel?traveller?.stuntSite:undefined;
      b.visible =
        (!stunt || Math.abs(x-stunt.x)>7 || z<stunt.z-7 || z>stunt.z+32) &&
        !(star && launchStart !== null) &&
        (!travel || (Math.hypot(x - den.x, z - den.z) > 52 && !inRun(x,z,0.6) && !inTideLane(x,z))) &&
        !islands.some((i) => {
          const dx = x - i.x, dz = z - i.z, radius = i.outer + 0.51;
          return dx * dx + dz * dz < radius * radius;
        }) &&
        cam.span < 75;
      if (!b.visible) return;
      const sample = travel && traveller ? traveller.water.heightAt : undefined;
      let pitch = 0, roll = 0;
      if (sample && !reduced && Math.hypot(x-cam.x,z-cam.z)<11) {
        const d = .5*b.scale.x;
        pitch = Math.atan2(sample(x+d,z)-sample(x-d,z),2*d);
        roll = Math.atan2(sample(x,z+d)-sample(x,z-d),2*d);
      }
      b.position.set(x, (sample ? sample(x,z) : .018), z);
      b.rotation.set(-dir*roll*.72,dir>0?0:Math.PI,dir*pitch*.91,"YXZ");
    });
    if (!star && launchStart !== null) {
      if (elapsed > 8.3) finish();
      else
        report?.(
          elapsed < 2
            ? "T − " +
                Math.ceil(2 - elapsed)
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
      ) {
        const isPad = entry.i.company.id === "SPCX";
        const inspecting = star && mode.district === 2;
        entry.animate?.(
          t,
          isPad && !inspecting
            ? ambient
            : entry.i.company.id === mode.selected
              ? time
              : 0,
        );
        if (isPad && !inspecting) {
          const sky = entry.buildings.getObjectByName("Starbase sky");
          if (sky) sky.visible = false;
        }
      }
    }
    updateWorkers(t);
    room?.update(t);
    // position() invalidates the shadow map as each new stretch of coast
    // comes into view. Only the walking rider needs a live shadow every frame.
    if (shadowDirty || walking) {
      renderer.shadowMap.enabled = cam.span < 80;
      renderer.shadowMap.needsUpdate = renderer.shadowMap.enabled;
      shadowDirty = false;
    }
    standing.animate(t, px, cam.yaw);
    // Queue shader compilation together before the first draw needs a program.
    if (firstRender) {
      firstRender = false;
      renderer.compile(scene, camera);
    }
    if (travel) chase.light(light.warm.value, Math.max(light.glow.value,traveller?.neon??0));
    renderer.render(scene, travel ? chase.camera : camera);
    if (travel && !readingTricks) replay.capture(canvas, surfResolution.low);
    if (star && mode.district === 2 && launchStart !== null)
      inSpace.render(
        renderer,
        stage.get("SPCX")?.buildings?.getObjectByName("Starship"),
        time,
        elapsed % period,
        w,
        h,
      );
  }
  raf = requestAnimationFrame(frame);
  return {
    set, startTravel, stopTravel,
    surfChart: () => ({ islands, x: cam.x, z: cam.z, heading: chartHeading, waypoint }),
    markDestination(point: typeof waypoint) {
      waypoint = point;
      arrivedUntil = 0;
      destinationIsland = point && islands.find(i => i.x === point.x && i.z === point.z && i.company.name === point.name);
    },
    travelInput(key: string, pressed: boolean) {
      if (!travel) return;
      // The menu can contain another pause owner (guide, chart or rack).
      // Closing either one must not resume the ride under the other.
      if (key === "Drawer") {
        drawerOpen = pressed;
        if (pressed) {
          endGlance();
          traveller?.release();
        } else if (!readingTricks) traveller?.resumeSound();
        return;
      }
      if (pressed && (key === "Photo" || key === "Guide" || key === "Replay")) endGlance();
      if (key === "Photo" && traveller) {
        readingTricks = pressed;
        if (pressed) {traveller.release(); photo.begin(traveller.root);}
        else {photo.close(); traveller.resumeSound();}
      } else if (photo.active) {
        if (!key.startsWith("Photo")) return;
        photo.change(key);
        if (key === "PhotoSave") {
          const link = document.createElement("a");
          link.download = "World-Zero-" + Date.now() + ".png";
          link.href = canvas.toDataURL("image/png");
          link.click();
        }
      } else if (key === "Guide" || key === "Replay") {
        replaying = key === "Replay" && pressed;
        readingTricks = pressed;
        if (pressed) traveller?.release();
        else if (!drawerOpen) traveller?.resumeSound();
      } else if (!readingTricks && key === "Center") {
        if (walking || chase.seated) chase.recenter();
      } else if (!readingTricks) traveller?.input(key, pressed);
    },
    // The opaque full profile completely covers the map. Keep the camera
    // and assets mounted, but don't submit any frames until it closes.
    covered(hidden: boolean) {
      if (hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        prev = performance.now();
        dirty = true;
        raf = requestAnimationFrame(frame);
      }
    },
    lighting: (v: Lighting) => {
      light.choose(v);
      dirty = true;
    },
    stopMission() {
      backgroundStart = null;
      finish();
      aimAt(mode);
    },
    changeInterval(seconds: number) {
      const now = pausedAt ?? performance.now();
      if (launchStart !== null && mode.selected === "SPCX") {
        const phase = showTime((now - launchStart) / 1000, period);
        launchStart = now - clockTime(phase, seconds) * 1000;
        backgroundStart = launchStart;
        lastTick = -1;
      }
      period = seconds;
      dirty = true;
    },
    pauseMission(paused: boolean) {
      if (launchStart === null) return;
      const now = performance.now();
      if (paused) pausedAt = now;
      else if (pausedAt !== null) {
        launchStart += now - pausedAt;
        backgroundStart = launchStart;
        pausedAt = null;
      }
      dirty = true;
    },
    seekMission(seconds: number) {
      if (launchStart === null) return;
      launchStart = (pausedAt ?? performance.now()) - seconds * 1000;
      backgroundStart = launchStart;
      lastTick = -1;
      dirty = true;
    },
    launch(
      cb: (label: string) => void,
      seconds = 300,
      onTick?: (t: number) => void,
    ) {
      if (!renderer || !isSpace(mode.selected) || launchStart !== null) return;
      launchStart = performance.now();
      report = cb;
      if (mode.selected === "SPCX") {
        period = seconds;
        if (backgroundStart !== null && onTick && !reduced)
          launchStart = backgroundStart;
        backgroundStart = launchStart;
      }
      notify = onTick;
      cb(
        mode.selected === "SPCX"
          ? mission(0).label
          : "T − 2",
      );
      dirty = true;
    },
    zoom: (f: number) => zoom(f),
    north: () => {
      aim.yaw = cam.yaw - Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw));
    },
    recenter: () => aimAt(mode),
    rotate: (r: number) => {
      aim.yaw += r;
    },
    dispose() {
      replay.reset();
      finish();
      cancelAnimationFrame(raf);
      controller.abort();
      resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      labels.replaceChildren();
      standing.dispose();
      guide?.dispose();
      chase.dispose();
      traveller?.disposeSound();
      traveller?.water.beach.dispose();
      traveller?.water.dispose();
      for (const crowd of pool.values()) if (!crowd.g.parent) remove(crowd.g);
      teamObserver.disconnect();
      pool.clear();
      overviewFlight.dispose();
      remove(inSpace.scene);
      remove(scene);
      sun.shadow.dispose();
      renderer?.dispose();
    },
  };
}
