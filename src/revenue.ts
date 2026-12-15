import { stamp } from "./profile";

export type Split = [label: string, amount: number][];
export type RevenueYear = {
  currency: string;
  total: number;
  business?: Split;
  regions?: Split;
};
export type Disclosure = { url: string; years: Record<string, RevenueYear> };
export type RevenueArchive = {
  revision: string;
  companies: Record<string, Disclosure>;
};
let archive: Promise<RevenueArchive | undefined> | undefined;
let version = "";
export function loadRevenue(date: string) {
  if (version !== date) {
    version = date;
    archive = undefined;
  }
  return (archive ??= fetch("./segments.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw Error("Missing breakdowns");
      return response.json();
    })
    .catch(() => {
      archive = undefined;
      return undefined;
    }));
}
export function periods(report: Disclosure) {
  return Object.keys(report.years).sort().reverse();
}
export function share(value: number, total: number) {
  const pct = (value / total) * 100;
  return pct < 0.05 ? "<0.1%" : pct.toFixed(1).replace(/\.0$/, "") + "%";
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
