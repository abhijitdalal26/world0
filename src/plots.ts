import { wind } from "./wind";
import { areasFor } from "./campus";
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
    places.set(j, lot);
    taken.add(lot);
  }
  const project = wind[id];
  if (project) {
    const j = names.indexOf(project.label);
    if (j >= 0) places.set(j, 8);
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
