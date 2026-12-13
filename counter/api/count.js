import { increment, indiaHour } from "../storage.js";
import { parse } from "../metrics.js";
export default async function count(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (
    process.env.VERCEL_ENV !== "production" ||
    req.method !== "POST" ||
    req.headers.origin !== "https://abhijitdalal26.github.io" ||
    Number(req.headers["content-length"] ?? 0) > 12000
  )
    return res.status(403).end();
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  const event = parse(
    req.body,
    indiaHour(),
    req.headers["x-vercel-ip-country"],
  );
  if (!event) return res.status(400).end();
  await increment(event);
  res.status(204).end();
}
