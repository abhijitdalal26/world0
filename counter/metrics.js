import { companies } from "./companies.js";
const sources = new Set([
  "X",
  "LinkedIn",
  "Reddit",
  "GitHub",
  "YouTube",
  "Instagram",
  "Facebook",
  "Search",
  "Direct or unknown",
  "Other",
]);
const regions = new Intl.DisplayNames(["en"], {
  type: "region",
  fallback: "none",
});
export function country(code) {
  if (typeof code !== "string" || !/^[A-Z]{2}$/.test(code)) return "Unknown";
  return regions.of(code) || "Unknown";
}
export function parse(input, now, region) {
  if (input == null || input === "") return { hour: now };
  if (Buffer.isBuffer(input)) input = input.toString("utf8");
  if (typeof input !== "string" || input.length > 12000) return;
  let data;
  try {
    data = JSON.parse(input);
  } catch {
    return;
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  const { source, first, month, seconds, islands } = data;
  if (
    Object.keys(data).length === 2 &&
    sources.has(source) &&
    (first === null || typeof first === "boolean")
  )
    return { hour: now, source, first, country: country(region) };
  const date = new Date(now.slice(0, 7) + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() - 1);
  if (
    Object.keys(data).length !== 3 ||
    (month !== now.slice(0, 7) && month !== date.toISOString().slice(0, 7)) ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 3600 ||
    !islands ||
    typeof islands !== "object" ||
    Array.isArray(islands)
  )
    return;
  for (const [id, n] of Object.entries(islands))
    if (
      !Object.hasOwn(companies, id) ||
      !Number.isInteger(n) ||
      n < 1 ||
      n > 1000
    )
      return;
  return { month, seconds, islands };
}
export function empty() {
  return {
    hours: {},
    sources: {},
    countries: {},
    islands: {},
    tracked: 0,
    eligible: 0,
    unique: 0,
    seconds: 0,
  };
}
export function aggregate(stats, event) {
  function add(group, label, n = 1) {
    group[label] = (group[label] ?? 0) + n;
  }
  if (event.hour) {
    add(stats.hours, event.hour);
    if (event.source) {
      stats.tracked++;
      add(stats.sources, event.source);
      add(stats.countries, event.country);
      if (event.first !== null) stats.eligible++;
      if (event.first) stats.unique++;
    }
  } else {
    stats.seconds += event.seconds;
    for (const [id, n] of Object.entries(event.islands))
      add(stats.islands, id, n);
  }
  return stats;
}
