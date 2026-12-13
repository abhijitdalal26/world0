import { get, put, BlobPreconditionFailedError } from "@vercel/blob";

export function indiaHour() {
  return new Date(Date.now() + 330 * 60000).toISOString().slice(0, 13);
}

export async function readMonth(month) {
  const path = "loads/" + month + ".json";
  const result = await get(path, { access: "private", useCache: false });
  const hours = result ? await new Response(result.stream).json() : {};
  return { path, hours, etag: result?.blob.etag };
}

export async function increment(hour) {
  // Concurrent loads must re-read the winner's count before retrying.
  for (let attempt = 0; ; attempt++) {
    const { path, hours, etag } = await readMonth(hour.slice(0, 7));
    hours[hour] = (hours[hour] || 0) + 1;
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
