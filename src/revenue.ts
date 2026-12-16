import { stamp } from "./profile";

export type Split = [label: string, amount: number][];
export type RevenueYear = {
  currency: string;
  total: number;
  business?: Split;
  regions?: Split;
};
export type Disclosure = {
  provider?: "ESEF" | "EDINET" | "OPENDART";
  url: string;
  years: Record<string, RevenueYear>;
};
export type RevenueArchive = {
  revision?: string;
  companies: Record<string, Disclosure>;
};
let archive: Promise<RevenueArchive | undefined> | undefined;
let version = "";
export function loadRevenue(date: string) {
  if (version !== date) {
    version = date;
    archive = undefined;
  }
  const read = async (file: string): Promise<RevenueArchive | undefined> => {
    try {
      const response = await fetch("./" + file, { cache: "no-cache" });
      if (response.ok) return await response.json();
    } catch {
      /* Other regulatory sources can still render independently. */
    }
  };
  return (archive ??= Promise.all([
    read("segments.json"),
    read("international.json"),
  ]).then(([sec, local]) => {
    if (!sec || !local) archive = undefined;
    return combineReports(sec, local);
  }));
}

export function combineReports(sec?: RevenueArchive, local?: RevenueArchive) {
  const companies = { ...sec?.companies };
  for (const [id, candidate] of Object.entries(local?.companies ?? {})) {
    const old = companies[id];
    const end = periods(candidate)[0];
    if (
      !old ||
      end > periods(old)[0] ||
      (end === periods(old)[0] &&
        candidate.years[end].business &&
        !old.years[end].business)
    ) {
      companies[id] = candidate;
    }
  }
  return { companies, revision: sec?.revision };
}
export function periods(report: Disclosure) {
  return Object.keys(report.years).sort().reverse();
}
export function share(value: number, total: number) {
  const pct = (value / total) * 100;
  return pct < 0.05 ? "<0.1%" : pct.toFixed(1).replace(/\.0$/, "") + "%";
}
const regions = new Intl.DisplayNames(["en"], { type: "region" });
export function regionName(name: string) {
  return /^[A-Z]{2}$/.test(name) ? (regions.of(name) ?? name) : name;
}
export function historical(end: string, now = Date.now()) {
  return now - Date.parse(end) > 548 * 86400000;
}
export function geographyInsight(report?: Disclosure) {
  if (!report) return;
  const end = periods(report)[0];
  const year = report.years[end];
  const rows = year.regions;
  if (!rows || rows.length < 2 || year.business) return;
  const [raw, amount] = rows[0];
  if (raw.length > 50 || /^(other|rest of|country of domicile)/i.test(raw))
    return;
  return {
    question: "Which market leads sales?",
    answer:
      regionName(raw) +
      " accounted for " +
      share(amount, year.total) +
      " of revenue in the year ending " +
      stamp(end) +
      ".",
    source: report.url,
    link: "Annual report",
  };
}
export function revenueInsight(report?: Disclosure) {
  if (!report) return;
  const end = periods(report)[0];
  const year = report.years[end];
  const top = year?.business?.[0];
  if (!top || top[0].length > 55 || /^other\b/i.test(top[0])) return;
  return {
    question: "Where does the money come from?",
    answer: `${top[0]} accounted for ${share(top[1], year.total)} of revenue in the year ending ${stamp(end)}.`,
    source: report.url,
    link: "Annual report",
  };
}
