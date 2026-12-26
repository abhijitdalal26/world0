// Build a short, untimed company trail from the islands actually loaded by the coast.
// Coordinates are local game units, not geographic distances or business relationships.
import type { Company } from "../layout";

type Profile = Pick<
  Company,
  "id" | "name" | "country" | "sector" | "about" | "products"
>;
type CoastBuoy = {
  id: string;
  x: number;
  z: number;
  r: number;
  dockX?: number;
  dockZ: number;
};

export type DiscoveryStop = {
  id: string;
  name: string;
  country: string;
  sector: string;
  fact: string;
  /** Arrival buoy, NOT island center. */
  x: number;
  z: number;
};

type Point = Pick<DiscoveryStop, "x" | "z">;
const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z);

// Prefer a clear approach when distances are comparable. A blocked direct line
// is still reachable by carving around the island; don't disqualify that port.
function crossesLand(from: Point, to: Point, coast: readonly CoastBuoy[]) {
  const dx = to.x - from.x,
    dz = to.z - from.z;
  const length2 = dx * dx + dz * dz;
  if (!length2) return false;
  return coast.some((i) => {
    const t = Math.max(
      0,
      Math.min(1, ((i.x - from.x) * dx + (i.z - from.z) * dz) / length2),
    );
    return Math.hypot(from.x + t * dx - i.x, from.z + t * dz - i.z) < i.r + 1;
  });
}

function discoveryFact(p: Profile) {
  const about = p.about.trim(),
    product = p.products?.find((v) => v.trim())?.trim();
  const snippet =
    about && about.length <= 90
      ? about
      : [p.sector, p.country].filter(Boolean).join(" · ");
  if (
    !product ||
    product.length > 48 ||
    snippet.toLowerCase().includes(product.toLowerCase())
  )
    return snippet;
  const example = "Example: " + product;
  return snippet && snippet.length + example.length < 106
    ? snippet + " · " + example
    : snippet || example;
}

export function createDiscoveryRoute(
  companies: readonly Profile[],
  coast: readonly CoastBuoy[],
  startId: string,
): DiscoveryStop[] {
  const profiles = new Map(companies.map((c) => [c.id, c]));
  const shores = coast.filter(
    (i) =>
      Number.isFinite(i.x) &&
      Number.isFinite(i.z) &&
      Number.isFinite(i.r) &&
      i.r >= 0,
  );
  const ports = new Map<string, DiscoveryStop>();
  for (const i of shores) {
    const c = profiles.get(i.id);
    const dock = { x: i.dockX ?? i.x, z: i.dockZ };
    if (
      !c ||
      !Number.isFinite(dock.x) ||
      !Number.isFinite(dock.z) ||
      ports.has(i.id)
    )
      continue;
    // A dock buried inside another shoreline is not a navigable destination.
    if (shores.some((s) => dist(s, dock) <= s.r + 0.65)) continue;
    ports.set(i.id, {
      ...dock,
      id: c.id,
      name: c.name,
      sector: c.sector,
      country: c.country,
      fact: discoveryFact(c),
    });
  }
  let from = ports.get(startId);
  if (!from) return [];
  const sectors = new Set([from.sector]);
  ports.delete(startId);
  const stops: DiscoveryStop[] = [];
  while (stops.length < 3 && ports.size) {
    const last: DiscoveryStop = from;
    // Select among nearby alternatives, favoring new sectors without sending
    // riders on a long detour solely to find a different industry.
    const options = [...ports.values()]
      .map((stop) => ({
        stop,
        cost: dist(last, stop) * (crossesLand(last, stop, shores) ? 1.35 : 1),
      }))
      .sort((a, b) => a.cost - b.cost || (a.stop.id < b.stop.id ? -1 : 1));
    const cap = options[0].cost * 1.4 + 12;
    from = (
      options.find(
        (o) => o.cost <= cap && o.stop.sector && !sectors.has(o.stop.sector),
      ) ?? options[0]
    ).stop;
    stops.push(from);
    sectors.add(from.sector);
    ports.delete(from.id);
  }
  return stops;
}
