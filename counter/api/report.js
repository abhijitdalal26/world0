import { companies } from "../companies.js";
function safe(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
function table(title, data, unit, labels = {}) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const sum = rows.reduce((s, [, n]) => s + n, 0);
  return `<article><h2>${title}</h2><small>${sum} ${sum === 1 ? unit.slice(0,-1) : unit}</small>${rows.length ? '<div class="scroll">' + rows.map(([key, n]) => `<div class="row"><span>${safe(labels[key] ?? key)}</span><b>${n}</b></div><progress max="${rows[0][1]}" value="${n}"></progress>`).join("") + "</div>" : "<p>No data yet</p>"}</article>`;
}
import { indiaHour, reportMonth } from "../storage.js";

// Only deploy preview builds behind Vercel Authentication.
export default async function report(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex");
  if (process.env.VERCEL_ENV !== "preview" || req.method !== "GET")
    return res.status(404).end();
  const now = indiaHour();
  const month = req.query.month ?? now.slice(0, 7);
  if (typeof month !== "string" || !/^20\d\d-(0[1-9]|1[012])$/.test(month))
    return res.status(400).end();
  const stats = await reportMonth(month);
  const { hours } = stats;
  const days = {};
  let total = 0;
  for (const [hour, n] of Object.entries(hours)) {
    const day = hour.slice(0, 10);
    days[day] = (days[day] || 0) + n;
    total += n;
  }
  const dates = Object.keys(days).sort().reverse();
  const max = Math.max(1, ...Object.values(days));
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.end(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>World0 · Traffic</title><style>
  body{font:16px system-ui;background:#f2f7f7;color:#193548;margin:6vh auto;padding:18px;max-width:1080px}
  section,details{background:white;padding:18px;border-radius:15px;margin:10px 0}section{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  strong{display:block;font-size:28px;color:#087d72}input,button{font:inherit;padding:7px;border-radius:8px;border:1px solid #bbc}
  button{background:#087d72;color:white}summary{cursor:pointer}b{float:right}progress{width:100%;accent-color:#087d72;height:8px}
  p{line-height:1.6;color:#526778}
  .grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(270px,100%),1fr));gap:14px;margin:14px 0}
  article{padding:20px;border-radius:16px;background:white;min-width:0}
  .row{display:flex;justify-content:space-between;gap:10px;margin-top:16px}
  .scroll{max-height:350px;overflow:auto;padding-right:10px}
  h2{margin:0 0 6px;font-size:19px}small{color:#526778}
  section{gap:18px}strong{margin-top:6px}progress{width:100%;margin:4px 0}
  </style>
  <h1>World0 · Traffic</h1>
  <form><input type="month" aria-label="Month" name="month" value="${month}"> <button>View month</button></form>
  <section><div>Monthly page loads<strong>${total}</strong></div>${month === now.slice(0, 7) ? `<div>Today<strong>${days[now.slice(0, 10)] || 0}</strong></div><div>This hour<strong>${hours[now] || 0}</strong></div>` : ""}</section>
  <div class="grid">
   <article>Estimated unique browsers<strong>${stats.eligible ? stats.unique : "&mdash;"}</strong><small>Browsers counted once per month</small></article>
   <article>Average active time<strong>${stats.tracked ? Math.round(stats.seconds / stats.tracked) + "s" : "&mdash;"}</strong><small>Per measured page load</small></article>
   <article>Measured page loads<strong>${stats.tracked}</strong><small>${stats.eligible} eligible for browser estimates</small></article>
  </div>
  <div class="grid">
  ${table("Traffic sources", stats.sources, "loads")}
  ${table("Countries", stats.countries, "loads")}
  ${table("Most explored islands", stats.islands, "opens", companies)}
  </div>
  <p>Breakdowns start with the analytics upgrade. Browsers with storage disabled are excluded from the estimate. Clearing storage or using several devices can increase it. Time pauses in hidden tabs and after 60 seconds without input. Activity updates each minute and on leaving. Incomplete visits may undercount time. Country is approximate. Missing referrers appear under Direct or unknown.</p>
  <h2>Page loads by day</h2>
  <details><summary>How privacy works</summary><p>Only totals are saved. World0 stores the last counted month on the device, with no visitor ID. Source categories, country totals and island counts are stored separately. The counter skips browsers with Do Not Track or Global Privacy Control enabled.</p></details>
  <p>India time · Includes repeat visits and reloads. Select a day for hourly totals.</p>
  ${
    dates
      .map(
        (day) =>
          `<details><summary>${day}<b>${days[day]}</b></summary><progress max="${max}" value="${days[day]}"></progress>${Object.keys(
            hours,
          )
            .filter((h) => h.startsWith(day))
            .sort()
            .map((h) => `<p>${h.slice(-2)}:00 <b>${hours[h]}</b></p>`)
            .join("")}</details>`,
      )
      .join("") || "<p>No loads recorded for this month.</p>"
  }</html>`);
}
