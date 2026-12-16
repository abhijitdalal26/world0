import type { Company } from "./layout";

export function revenuePerEmployee(c: Company) {
  if (c.private || !c.people || c.people <= 0 || !c.revenue || c.revenue <= 0)
    return;
  const value = c.revenue / c.people;
  return Number.isFinite(value) ? value : undefined;
}

export function benchmarks(c: Company, companies: Company[]) {
  if (c.private) return;
  const peers = companies
    .filter((p) => !p.private && p.sector === c.sector && p.value > 0)
    .sort((a, b) => b.value - a.value);
  const index = peers.findIndex((p) => p.id === c.id);
  if (index < 0) return;
  const ratios = peers
    .map(revenuePerEmployee)
    .filter((v): v is number => v != null)
    .sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  const median =
    ratios.length < 5
      ? undefined
      : ratios.length % 2
        ? ratios[mid]
        : (ratios[mid - 1] + ratios[mid]) / 2;
  return {
    sectorRank: peers.findIndex((p) => p.value === c.value) + 1,
    sectorCount: peers.length,
    nearby: peers
      .slice(Math.max(index - 1, 0), index + 2)
      .filter((p) => p.id !== c.id)
      .map((peer) => ({
        peer,
        rank: peers.findIndex((p) => p.value === peer.value) + 1,
      })),
    ratio: revenuePerEmployee(c),
    median,
    count: ratios.length,
  };
}
