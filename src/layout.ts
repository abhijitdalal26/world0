import { campusUnits, breadth } from "./campus";
import atlasLayout from "./atlas-layout.json";
export const atlasGeometryDate = atlasLayout.fetched;
export type Metric = "revenue" | "people" | "value";
export interface Company {
  id: string;
  name: string;
  country: string;
  sector: string;
  domain: string;
  about: string;
  divisions: string[];
  products?: string[];
  productSource?: string;
  blurb?: {
    intro: string;
    detail?: string | null;
    title: string;
    url: string;
    checked: string;
  };
  revenue: number | null;
  people: number | null;
  value: number;
  ranking?: {
    globalRank: number;
    globalCount: number;
    countryRank: number;
    countryCount: number;
  };
  earnings: number | null;
  price: number | null;
  private?: boolean;
  source: string;
  aliases?: string[];
  date?: string;
  note?: string;
  filing?: string;
  report?: { form: string; date: string; url: string; source?: "RoboSystems" };
}
export type Supply = { from: string; to: string; label: string; url: string };
export type World = {
  companies: Company[];
  mapLayout?: {
    hintCount: number;
    positions: [id: string, x: number, z: number, r: number, outer: number, siteRadius: number, seed: number][];
  };
  routes: Supply[];
  fetched: string;
  sources: Record<string, string>;
};
export type Pt = [number, number];
// Use extra land for streets and exhibit space instead of inflating buildings.
export const siteUnit = (i: Island) => i.r / (i.siteRadius ?? 5);
export type Island = {
  siteRadius?: number;
  company: Company;
  points: Pt[];
  r: number;
  outer: number;
  x: number;
  z: number;
  seed: number;
};
export const sectors = [
  "Technology",
  "Retail",
  "Energy",
  "Mobility",
  "Industry",
  "Health",
  "Finance",
  "Consumer",
  "Networks",
  "Enterprise",
  "AI labs",
  "Startups",
  "Aerospace",
  "Investments",
  "Chips",
  "Payments",
  "Pharma",
  "Banking",
  "Materials",
  "Hospitality",
  "Infrastructure",
  "Electronics",
  "Transport",
  "Utilities",
  "Insurance",
  "Services",
  "Trading",
  "Agriculture",
];
export const metricNames = {
  revenue: "Revenue",
  people: "Employees",
  value: "Valuation",
};
export const fmt = (n: number | null, people = false) =>
  n == null
    ? "N/A"
    : people
      ? n.toLocaleString("en-US")
      : (n < 0 ? "−" : "") +
        "$" +
        (Math.abs(n) >= 1e12
          ? (Math.abs(n) / 1e12).toFixed(2) + "T"
          : (Math.abs(n) / 1e9).toFixed(2) + "B");
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
}
export function area(p: Pt[]) {
  return Math.abs(
    p.reduce((n, [x, y], i) => {
      const [u, v] = p[(i + 1) % p.length];
      return n + x * v - y * u;
    }, 0) / 2,
  );
}
const anchors = [
  [0, 0],
  [-1, 0],
  [-0.55, -1],
  [1, 0],
  [0.55, 1],
  [-0.55, 1],
  [0.55, -1],
  [-1.6, 1],
  [-1.63, -1],
  [1.57, -1],
];
const capital = [
  [0, -0.3],
  [-10.8, 1],
  [-5.75, -10],
  [11, 1],
  [5.75, -9.4],
  [-5.2, 8.5],
  [-17.6, -10.6],
  [4, 8.5],
  [-14, 9],
  [13, 10],
];
function separate(
  items: { x: number; z: number; outer: number }[],
  gap: number,
) {
  for (let step = 0; step < 130; step++) {
    let max = 0;
    items.forEach((a, i) =>
      items.slice(i + 1).forEach((b) => {
        const x = b.x - a.x,
          z = b.z - a.z,
          dist = Math.hypot(x, z) || 0.01;
        const d = (a.outer + b.outer + gap - dist) / dist / 2;
        if (d > 0) {
          max = Math.max(max, d);
          a.x -= x * d;
          a.z -= z * d;
          b.x += x * d;
          b.z += z * d;
        }
      }),
    );
    if (max < 0.000001) break;
  }
}
function shoreline(rand: () => number, r: number, campus: boolean) {
  const phases = Array.from({ length: 6 }, () => rand() * Math.PI * 2);
  const hull: Pt[] = Array.from({ length: 88 }, (_, k) => {
    const angle = (k * Math.PI) / 44;
    const rho =
      1 +
      [0.084, 0.077, 0.048, 0.039, 0.025, 0.015].reduce(
        (a, f, h) =>
          a + f * Math.sin(angle * [3, 4, 6, 9, 13, 18][h] + phases[h]),
        0,
      ) +
      (rand() - 0.5) * 0.04;
    return [rho * Math.cos(angle), rho * Math.sin(angle)];
  });
  // Keep the pedestrian ring and gallery on dry ground. Fill only
  // deep inlets, then normalize again to preserve the area score.
  if (campus) {
    const floor = 0.925 * Math.sqrt(area(hull) / Math.PI);
    for (const point of hull) {
      const scale = Math.max(1, floor / Math.hypot(...point));
      point[0] *= scale;
      point[1] *= scale;
    }
  }
  const mult = r * Math.sqrt(Math.PI / area(hull));
  return hull.map(([x, z]) => [x * mult, z * mult] as Pt);
}

export function layout(
  companies: Company[],
  metric: Metric,
  campus = false,
): Island[] {
  const unit = { revenue: 3e11, people: 180000, value: 1.8e12 }[metric];
  const groups = sectors
    .map((sector, index) => {
      const set = companies.filter(
        (c) => c.sector === sector && Number(c[metric]) > 0,
      );
      if (index) set.sort((a, b) => Number(b[metric]) - Number(a[metric]));
      const islands = set.map((company, j) => {
        const seed = Array.from(company.id).reduce(
          (s, c) => (s * 31 + c.charCodeAt(0)) | 0,
          42,
        );
        const rand = random(seed);
        const r =
          4.2 *
          Math.sqrt(
            campus ? campusUnits(company) : Number(company[metric]) / unit,
          );
        const points = shoreline(rand, r, campus);
        let [x, z] = capital[j] ?? [0, 0];
        if (index || (!campus && metric !== "revenue")) {
          const angle = j * 2.39996 + index,
            dist = Math.sqrt(j) * (metric === "value" ? 2.38 : 4.68);
          x = Math.cos(angle) * dist;
          z = Math.sin(angle) * dist * 0.83;
        }
        return {
          x,
          z,
          points,
          siteRadius: campus ? 5 * Math.sqrt(breadth(company)) : 5,
          company,
          r,
          seed,
          outer: Math.max(...points.map((p) => Math.hypot(...p))),
        };
      });
      separate(islands, 1.48);
      const a = ((index - 10) * 2 * Math.PI) / (sectors.length - 10);
      const [x, z] = anchors[index] ?? [Math.cos(a) * 2.68, Math.sin(a) * 2.68];
      return {
        x: x * 37,
        z: z * 32,
        islands,
        outer: Math.max(...islands.map((i) => Math.hypot(i.x, i.z) + i.outer)),
      };
    })
    .filter((g) => g.islands.length);
  separate(groups, 4);
  return groups.flatMap((g) =>
    g.islands.map((i) => ({
      ...i,
      x: i.x + g.x - groups[0].x,
      z: i.z + g.z - groups[0].z,
    })),
  );
}
export function mapPositions(islands: Island[]): NonNullable<World["mapLayout"]>["positions"] {
  return islands.map(i => [
    i.company.id, i.x, i.z, i.r, i.outer, i.siteRadius!, i.seed,
  ]);
}

// The atlas is an authored map, with static surf landmarks, ice and courses.
// Financial refreshes update the company objects, not the collision geometry.
// Explicit atlas releases repin the coordinates and run the geometry tests.
// Recreate the original coastlines from seeds instead of transferring vertices.
export function mapIslands(world: World): Island[] {
  const positions = world.mapLayout?.positions ??
    atlasLayout.positions as NonNullable<World["mapLayout"]>["positions"];
  const companies = new Map(world.companies.map(c => [c.id, c]));
  const ids = new Set(positions.map(p => p[0]));
  if (companies.size !== world.companies.length ||
    ids.size !== positions.length || ids.size !== companies.size ||
    positions.some(p => !companies.has(p[0]))) {
    throw new Error("Atlas company IDs changed: repin the map and validate the authored surf routes before publishing.");
  }
  return positions.map(
    ([id, x, z, r, outer, siteRadius, seed]) => ({
      company: companies.get(id)!, x, z, r, outer, siteRadius, seed,
      points: shoreline(random(seed), r, true),
    }),
  );
}

export function match(c: Company, q: string) {
  return [
    c.name,
    c.id,
    c.country,
    c.sector,
    c.about,
    ...c.divisions,
    ...(c.products ?? []),
    ...(c.aliases ?? []),
  ]
    .join(" ")
    .toLocaleLowerCase()
    .includes(q.trim().toLocaleLowerCase());
}
