import { aggregate, empty } from "./metrics.js";
import { get, put, BlobPreconditionFailedError } from "@vercel/blob";

export function indiaHour() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 13);
}

async function readMonth(month, folder = "traffic") {
  const path = folder + "/" + month + ".json";
  const result = await get(path, { access: "private", useCache: false });
  const hours = result
    ? await new Response(result.stream).json()
    : folder === "traffic"
      ? empty()
      : {};
  return { path, hours, etag: result?.blob.etag };
}

export async function reportMonth(month) {
  const [old, current] = await Promise.all([
    readMonth(month, "loads"),
    readMonth(month),
  ]);
  const stats = current.hours;
  for (const [hour, n] of Object.entries(old.hours))
    stats.hours[hour] = (stats.hours[hour] ?? 0) + n;
  return stats;
}
export async function increment(event) {
  // Concurrent loads must re-read the winner's count before retrying.
  for (let attempt = 0; ; attempt++) {
    const { path, hours, etag } = await readMonth(
      event.month ?? event.hour.slice(0, 7),
    );
    aggregate(hours, event);
    try {
      await put(path, JSON.stringify(hours), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: !!etag,
        ifMatch: etag,
      });
      return;
    } catch (error) {
      if (
        attempt >= 6 ||
        (etag && !(error instanceof BlobPreconditionFailedError))
      )
        throw error;
      await new Promise((resolve) =>
        setTimeout(resolve, (25 + Math.random() * 80) * (attempt + 1)),
      );
    }
  }
}
