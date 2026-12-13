import * as T from "three";
import roster from "./leadership.json";
import { MODEL_HEIGHT, clay } from "./cast";

// Review page: every leader and visiting creator on one screen, with names.
// Open /gallery.html while the dev server runs.
type Entry = { name: string; role: string; slug: string; host: boolean; company?: string };
const slug = (photo: string) => photo.split("/").pop()!;
const seen = new Set<string>();
const leaders: Entry[] = [],
  hosts: Entry[] = [];
for (const [company, list] of Object.entries(roster.people))
  for (const p of list)
    if (!seen.has(slug(p.photo))) {
      seen.add(slug(p.photo));
      leaders.push({ name: p.name, role: p.role, slug: slug(p.photo), host: false, company });
    }
for (const p of roster.hosts)
  if (!seen.has(slug(p.photo))) {
    seen.add(slug(p.photo));
    hosts.push({ name: p.name, role: p.role, slug: slug(p.photo), host: true });
  }

const canvas = document.getElementById("c") as HTMLCanvasElement;
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new T.Scene();
scene.add(new T.HemisphereLight(0xfffaff, 0xd8e8ff, 2.2));
const key = new T.DirectionalLight(0xfff0e0, 2);
key.position.set(2, 4, 5);
scene.add(key);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
camera.position.set(0, 0, 1000);
const mixers: T.AnimationMixer[] = [];
const labels: HTMLElement[] = [];
const bands: HTMLElement[] = [];
const all = [...leaders, ...hosts];
document.getElementById("title")!.textContent =
  `World0 | all ${all.length} characters (${leaders.length} leaders, ${hosts.length} visiting creators)`;

const cells: { e: Entry; group: T.Group }[] = [];
const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
const loader = new GLTFLoader();
await Promise.all(
  all.map(async (e) => {
    const gltf = await loader.loadAsync("./models/figures/" + e.slug + ".glb");
    const group = new T.Group();
    const model = gltf.scene;
    clay(model);
    model.scale.setScalar(1 / MODEL_HEIGHT);
    group.add(model);
    const mixer = new T.AnimationMixer(model);
    const clip = gltf.animations.find((a) => a.name === "Idle");
    if (clip) mixer.clipAction(clip).play().time = Math.random() * clip.duration;
    mixers.push(mixer);
    scene.add(group);
    cells.push({ e, group });
    const tag = document.createElement("div");
    tag.className = "tag";
    tag.innerHTML = `<b>${e.name}</b><span>${e.host ? e.role : (e.company ?? "") + " · " + e.role}</span>`;
    document.body.append(tag);
    labels.push(tag);
  }),
);
cells.sort((a, b) => all.indexOf(a.e) - all.indexOf(b.e));
labels.length = 0;
document.querySelectorAll<HTMLElement>(".tag").forEach((t) => t.remove());
for (const c of cells) {
  const tag = document.createElement("div");
  tag.className = "tag";
  tag.innerHTML = `<b>${c.e.name}</b><span>${c.e.host ? c.e.role : (c.e.company ?? "") + " · " + c.e.role}</span>`;
  document.body.append(tag);
  labels.push(tag);
}
for (const text of ["Leaders", "Visiting creators"]) {
  const b = document.createElement("div");
  b.className = "band";
  b.textContent = text;
  document.body.append(b);
  bands.push(b);
}

function layout() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  camera.left = 0;
  camera.right = w;
  camera.top = h;
  camera.bottom = 0;
  camera.updateProjectionMatrix();
  const top = 34,
    gap = 22,
    rowsFor = (n: number, cols: number) => Math.ceil(n / cols);
  // Pick the column count that gives the biggest cells for leaders and creators together.
  let best = { cols: 8, size: 0 };
  for (let cols = 4; cols <= 16; cols++) {
    const rows = rowsFor(leaders.length, cols) + rowsFor(hosts.length, cols);
    const size = Math.min((w - 20) / cols, (h - top - 2 * gap) / rows);
    if (size > best.size) best = { cols, size };
  }
  const { cols, size } = best;
  let y = top;
  [leaders, hosts].forEach((group, g) => {
    bands[g].style.top = y - 24 + "px";
    y += 0;
    const rows = rowsFor(group.length, cols);
    group.forEach((e, k) => {
      const idx = cells.findIndex((c) => c.e === e);
      const col = k % cols,
        row = Math.floor(k / cols);
      const cx = (w - cols * size) / 2 + (col + 0.5) * size;
      const base = y + (row + 1) * size - 38; // feet, in CSS px from the top
      const scale = size * 0.62;
      cells[idx].group.scale.setScalar(scale);
      cells[idx].group.position.set(cx, h - base, 0);
      labels[idx].style.left = cx + "px";
      labels[idx].style.top = base + 4 + "px";
      labels[idx].style.fontSize = Math.max(8, Math.min(12, size / 9)) + "px";
    });
    y += rows * size + gap;
  });
}
layout();
addEventListener("resize", layout);
const clock = new T.Clock();
(function frame() {
  const dt = clock.getDelta();
  for (const m of mixers) m.update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
})();
document.documentElement.dataset.ready = "1";
