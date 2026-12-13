import { siteUnit } from "./layout";
import { wind } from "./wind";
import { areasFor, groupPlaces } from "./campus";
import { facilities } from "./facilities";
import { cloudSide, isPlant, isSpace } from "./industry";
import { solarSites } from "./solar";
import type { Island, Pt } from "./layout";

// Front street, rear street, landmark and two waterfront annexes.
export const lots: Pt[] = [
  [-1.59, 1.25],
  [1.59, 1.25],
  [0, 1.25],
  [-1.65, -0.87],
  [1.65, -0.87],
  [0, -0.82],
  [-1.18, 2.78],
  [1.18, 2.78],
  [-2.94, 0.66],
];
export const pier: Pt = [0, 3.05];
const plans = new WeakMap<Island, Map<number, number>>();
export function plan(i: Island) {
  const saved = plans.get(i);
  if (saved) return saved;
  const c = i.company,
    id = c.id,
    names = areasFor(c),
    side = cloudSide(id);
  const places = new Map<number, number>([
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 5],
  ]);
  if (isPlant(i)) places.set(2, 6);
  if (solarSites[id]) places.set(0, 3);
  if (side === 1) places.set(1, 4);
  if (["GOOG", "MSFT", "CRWV", "ORCL"].includes(id)) places.set(0, 3);
  if (isSpace(id)) {
    places.set(0, 3);
    places.set(2, 5);
    places.set(3, 4);
  }
  if (id === "AMZN") {
    places.set(0, 3);
    places.set(2, 1);
  }
  if (id === "TSLA") {
    places.set(0, 3);
    places.set(2, 0);
  }
  if (id === "KEP") places.set(0, 3);
  const taken = new Set(places.values());
  if (side) taken.add(side === 1 ? 4 : 3);
  if (id === "PLD") taken.add(3);
  for (const name of facilities(id)) {
    const j = names.indexOf(name);
    const lot =
      name.startsWith("Data center") && side
        ? side === 1
          ? 4
          : 3
        : name.startsWith("Satellite") && isSpace(id)
          ? 1
          : (id === "AMZN" && name.startsWith("Warehouse")) ||
              id === "TSLA" ||
              id === "KEP"
            ? 3
            : [3, 4, 0, 1, 6, 7].find((k) => !taken.has(k))!;
    if (j < 0 || lot === undefined) continue;
    places.set(j, lot);
    taken.add(lot);
  }
  const project = wind[id];
  if (project) {
    const j = names.indexOf(project.label);
    if (j >= 0) places.set(j, 8);
  }
  // Give subsidiaries first choice of unoccupied front-street offices.
  for (const alias of c.aliases ?? []) {
    const part = names.findIndex(
      (n) => n.toLowerCase() === alias.toLowerCase(),
    );
    const office = [0, 1].find((k) => !taken.has(k));
    if (part < 0 || places.has(part) || office === undefined) continue;
    places.set(part, office);
    taken.add(office);
  }
  plans.set(i, places);
  return places;
}
export function plotName(i: Island, j: number) {
  const id = i.company.id;
  return (
    (
      {
        KEP: ["Grid substation", "Grid control", "Maintenance depot"],
        TSLA: ["Vehicle assembly", "Megapack yard", "Supercharger station"],
        AMZN: ["Fulfillment center", "AWS server hall", "Whole Foods market"],
        ANT: ["Claude studio", "Claude Code lab", "Research lab"],
        SPCX: ["Assembly hall", "Starlink ground station", "Launch pad"],
      } as Record<string, string[]>
    )[id]?.[j] ?? areasFor(i.company)[j].split(" · ")[0]
  );
}

// Keep the shopfronts close to the streets, leaving walking space between plots.
// Keep one physical destination for every catalog entry, even on dense sites.
const campuses = new WeakMap<Island, ReturnType<typeof expand>>();
function expand(i: Island) {
  // A department and the facility it operates can share a campus block.
  // Keep the department address and display its detailed model in its own lot.
  const addresses = new Map<number, number>();
  const assigned = new Set<number>();
  for (const [part, k] of plan(i)) {
    if (!assigned.has(k)) addresses.set(part, k);
    assigned.add(k);
  }
  const coords = lots.slice();
  const names = areasFor(i.company);
  const featured = groupPlaces(i.company).map((place) => place.index);
  const extra = names
    .map((_, j) => j)
    .filter((j) => !addresses.has(j))
    .sort(
      (a, b) => Number(featured.includes(b)) - Number(featured.includes(a)),
    );
  // Preserve a clear approach to turbines and the substation.
  const westClosed =
    addresses.has(8) ||
    ["MSFT", "TSM", "005930.KS", "KEP"].includes(i.company.id) ||
    i.company.sector === "Energy";
  const sides = westClosed || extra.length < 2 ? 1 : 2;
  // Reserve the outer edge of the promenade and leave a crosswalk
  // between the north and south banks. Fit the largest square lots
  // that keep the far corners on the grass, including irregular coasts.
  const dryRadius =
    (0.875 * Math.min(...i.points.map((p) => Math.hypot(...p)))) / siteUnit(i);
  const inner = 2.91;
  const perSide = Math.ceil(extra.length / sides);
  const aisle = 0.28;
  let pitch = 0,
    columns = 1,
    rows = 1;
  for (let cols = 1; cols <= Math.max(1, perSide); cols++) {
    const count = Math.max(1, Math.ceil(perSide / cols));
    const gap = count > 1 ? aisle : 0;
    let low = 0,
      high = Math.min(1.24, (3.54 - gap) / count);
    for (let n = 0; n < 20; n++) {
      const trial = (low + high) / 2;
      if (
        Math.hypot(inner + trial * cols, (trial * count + gap) / 2) < dryRadius
      )
        low = trial;
      else high = trial;
    }
    if (low > pitch) {
      pitch = low;
      columns = cols;
      rows = count;
    }
  }
  extra.forEach((j, n) => {
    const side = n % sides ? -1 : 1,
      index = Math.floor(n / sides);
    const row = Math.floor(index / columns);
    const x = side * (inner + ((index % columns) + 0.5) * pitch);
    const z =
      ((rows - 1) / 2 - row) * pitch +
      (rows === 1 ? 0 : row < Math.ceil(rows / 2) ? aisle / 2 : -aisle / 2);
    addresses.set(j, coords.length);
    coords.push([x, z]);
  });
  return {
    addresses,
    coords,
    pitch,
    featured,
    inner,
    columns,
    rows,
    aisle,
    sides,
  };
}
export function campusPlan(i: Island) {
  let result = campuses.get(i);
  if (!result) {
    result = expand(i);
    campuses.set(i, result);
  }
  return result;
}
