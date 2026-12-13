import { increment, indiaHour } from "../storage.js";

export default async function count(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (
    process.env.VERCEL_ENV !== "production" ||
    req.method !== "POST" ||
    req.headers.origin !== "https://abhijitdalal26.github.io" ||
    Number(req.headers["content-length"] ?? 0) !== 0
  )
    return res.status(403).end();
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
  await increment(indiaHour());
  res.status(204).end();
}
