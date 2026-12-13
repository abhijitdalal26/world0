import { indiaHour, readMonth } from "../storage.js";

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
  const { hours } = await readMonth(month);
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
  body{font:16px system-ui;background:#f2f7f7;color:#193548;margin:6vh auto;padding:18px;max-width:680px}
  section,details{background:white;padding:18px;border-radius:15px;margin:10px 0}section{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap}
  strong{display:block;font-size:28px;color:#087d72}input,button{font:inherit;padding:7px;border-radius:8px;border:1px solid #bbc}
  button{background:#087d72;color:white}summary{cursor:pointer}b{float:right}progress{width:100%;accent-color:#087d72;height:8px}
  p{line-height:1.6;color:#526778}</style>
  <h1>World0 · Page loads</h1>
  <form><input type="month" aria-label="Month" name="month" value="${month}"> <button>View month</button></form>
  <section><div>Selected month<strong>${total}</strong></div>${month === now.slice(0, 7) ? `<div>Today<strong>${days[now.slice(0, 10)] || 0}</strong></div><div>This hour<strong>${hours[now] || 0}</strong></div>` : ""}</section>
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
