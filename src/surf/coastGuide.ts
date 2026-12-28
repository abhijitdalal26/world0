import * as T from "three";
import { siteUnit, type Island } from "../layout";
import { riderScale as scale } from "./mapWater";
import { beachPalms } from "./beachPalms";
import { shorePlants } from "./shorePlants";
import { gulls } from "./gulls";
import "./coastGuide.css";

type Position = { x: number; z: number; heading: number; wet: boolean };

// Use the perspective view for these two non-interactive bearings. Atlas
// pins stay attached to the orthographic camera and are restored on exit.
export function coastGuide(root: HTMLElement, scene: T.Scene) {
  const birds = new T.Group();
  const shores: { x: number; z: number; r: number }[] = [];
  const fly = gulls(birds, shores);
  birds.scale.setScalar(scale);
  const palms = beachPalms();
  const strand = shorePlants();
  scene.add(birds, palms.mesh, strand.mesh);
  const labels = Array.from({ length: 2 }, () => {
    const tag = document.createElement("div");
    tag.className = "rideCoast";
    tag.setAttribute("aria-hidden", "true");
    root.append(tag);
    return tag;
  });
  const point = new T.Vector3();
  let time = 0;
  let localIslands: Island[] = [];
  function hide() {
    strand.mesh.visible = palms.mesh.visible = false;
    hideBearings();
  }
  function hideBearings() {
    birds.visible = false;
    labels.forEach((tag) => (tag.hidden = true));
  }
  function update(
    camera: T.Camera,
    nearby: Island[],
    p: Position,
    width: number,
    height: number,
    dt: number,
    reset: boolean,
    reduced: boolean,
  ) {
    if (!reduced) time += dt;
    palms.update(nearby, p.x, p.z, time);
    strand.update(nearby, p.x, p.z);
    if (!p.wet) {
      hideBearings();
      return;
    }
    birds.visible = !reduced;
    if (!reduced) {
      if (localIslands !== nearby) {
        localIslands = nearby;
        shores.length = 0;
        for (const i of nearby)
          shores.push({ x: i.x / scale, z: i.z / scale, r: i.outer / scale });
      }
      fly(p.x / scale, p.z / scale, p.heading, time, dt, reset);
    }
    const visible = [];
    for (const i of nearby) {
      const dx = i.x - p.x,
        dz = i.z - p.z;
      const range = Math.hypot(dx, dz);
      if (
        range > 22 ||
        range < i.r + 0.75 ||
        dx * Math.sin(p.heading) + dz * Math.cos(p.heading) < 1
      )
        continue;
      point.set(i.x, siteUnit(i) * 1.85, i.z).project(camera);
      const x = ((point.x + 1) * width) / 2;
      const projected = ((1 - point.y) * height) / 2 - 28;
      // Keep names below the score and combo rail even on phones.
      const y = Math.max(x < 315 ? 162 : 90, projected);
      if (
        point.z >= 1 ||
        x < 74 ||
        x > width - 74 ||
        projected < -16 ||
        y > height * 0.41
      )
        continue;
      visible.push({ x, y, range, name: i.company.name });
    }
    visible.sort((a, b) => a.range - b.range);
    const first = visible[0];
    const second =
      width > 620 && first
        ? visible.find((v) => Math.abs(v.x - first.x) > 164)
        : undefined;
    for (const [index, tag] of labels.entries()) {
      const coast = index === 0 ? first : second;
      tag.hidden = !coast;
      if (!coast) continue;
      if (tag.textContent !== coast.name) tag.textContent = coast.name;
      tag.style.transform =
        "translate3d(" +
        Math.round(coast.x) +
        "px," +
        Math.round(coast.y) +
        "px,0) translate(-50%,-50%)";
      tag.style.opacity = String(
        Math.min(
          1,
          (22 - coast.range) / 4,
          (Math.min(coast.x, width - coast.x) - 64) / 38,
        ),
      );
    }
  }
  return {
    update,
    hide,
    dispose() {
      labels.forEach((tag) => tag.remove());
    },
  };
}
