const endpoint = "https://world0-count.vercel.app/api/count";

export function sourceGroup(referrer: string, tag: string | null) {
  const sites = [
    ["X", "x.com", "t.co", "twitter.com", "twitter"],
    ["LinkedIn", "linkedin.com", "lnkd.in"],
    ["Reddit", "reddit.com", "redd.it"],
    ["GitHub", "github.com"],
    ["YouTube", "youtube.com", "youtu.be"],
    ["Instagram", "instagram.com"],
    ["Facebook", "facebook.com", "fb.com"],
    [
      "Search",
      "google.com",
      "google.co.in",
      "bing.com",
      "duckduckgo.com",
      "google",
    ],
  ];
  for (const [group, ...domains] of sites) {
    const key = tag?.toLowerCase();
    if (key === group.toLowerCase() || (key && domains.includes(key)))
      return group;
  }
  if (!referrer) return "Direct or unknown";
  try {
    const host = new URL(referrer).hostname;
    for (const [group, ...domains] of sites) {
      if (
        domains.some(
          (d) => d.includes(".") && (host === d || host.endsWith("." + d)),
        )
      )
        return group;
    }
  } catch {}
  return "Other";
}

export function startTraffic() {
  if (
    (navigator as Navigator & { globalPrivacyControl?: boolean })
      .globalPrivacyControl ||
    navigator.doNotTrack === "1"
  )
    return;
  const month = () => new Date(Date.now() + 19800000).toISOString().slice(0, 7);
  const started = month();
  let first: boolean | null = null;
  try {
    const key = "world0.lastCountMonth";
    const seen = localStorage.getItem(key);
    if (seen !== started) localStorage.setItem(key, started);
    first = seen !== started;
  } catch {
    /* Storage disabled. Omit this browser from the estimate. */
  }
  function send(data: object) {
    void fetch(endpoint, {
      method: "POST",
      body: JSON.stringify(data),
      credentials: "omit",
      referrerPolicy: "no-referrer",
      keepalive: true,
    }).catch(() => {});
  }
  send({
    source: sourceGroup(
      document.referrer,
      new URLSearchParams(location.search).get("utm_source"),
    ),
    first,
  });
  const opens = new Map<string, number>();
  let since = document.hidden ? null : performance.now(),
    last = since ?? 0,
    ms = 0;
  function settle(now: number) {
    if (since !== null) ms += Math.max(0, Math.min(now, last + 60000) - since);
    since = document.hidden ? null : now;
  }
  function activity() {
    const now = performance.now();
    if (now - last < 1000) return;
    settle(now);
    last = now;
  }
  function flush() {
    settle(performance.now());
    const seconds = Math.floor(ms / 1000);
    if (!seconds && !opens.size) return;
    ms -= seconds * 1000;
    send({ month: started, seconds, islands: Object.fromEntries(opens) });
    opens.clear();
  }
  for (const event of ["pointerdown", "wheel", "keydown"])
    window.addEventListener(event, activity, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flush();
    else since = last = performance.now();
  });
  window.addEventListener("pagehide", flush);
  window.addEventListener("pageshow", () => {
    if (since === null && !document.hidden) since = last = performance.now();
  });
  setInterval(() => {
    if (!document.hidden) flush();
  }, 60000);
  return (id: string) => {
    if (id) opens.set(id, (opens.get(id) ?? 0) + 1);
  };
}
