import exchanges from "./quoteExchanges.json";

export type PricePoint = [date: string, usd: number];
const venues: Record<string, string> = {
  KS: "KRX",
  L: "LSE",
  AX: "ASX",
  SR: "TADAWUL",
  HK: "HKEX",
  NS: "NSE",
  DE: "XETR",
  SZ: "SZSE",
  PA: "EURONEXT",
  TW: "TWSE",
  CO: "OMXCOP",
  SW: "SIX",
  JO: "JSE",
  MX: "BMV",
  T: "TSE",
  VN: "HOSE",
  JK: "IDX",
  QA: "QSE",
  AE: "ADX",
  AS: "EURONEXT",
  ST: "OMXSTO",
  SI: "SGX",
  IS: "BIST",
  SS: "SSE",
  MI: "MIL",
  MC: "BME",
  F: "FWB",
  ME: "RUS",
  WA: "GPW",
  BK: "SET",
  TO: "TSX",
};
export function listing(id: string) {
  const us = (exchanges as Record<string, string>)[id];
  if (us) return us + ":" + id;
  if (id === "BRK-B") return "NYSE:BRK.B";
  if (id === "ET") return "NYSE:ET";
  if (["XIACF", "SVTMF", "TCEHY", "GLCNF"].includes(id)) return "OTC:" + id;
  const [ticker, suffix] = id.split(".");
  const venue = venues[suffix];
  if (!venue) return null;
  let symbol = ticker.replaceAll("-", "_").replaceAll("&", "_");
  if (suffix === "HK") symbol = symbol.replace(/^0+/, "");
  if (id === "PTT-R.BK") symbol = "PTT.R";
  if (id === "RR.L") symbol = "RR.";
  return venue + ":" + symbol;
}

// Scheduled core trading session only. TradingView supplies actual market status.
// https://www.nyse.com/markets/hours-calendars
const holidays = new Set(
  (
    "20260101 20260119 20260216 20260403 20260525 20260619 20260703 20260907 20261126 20261225 " +
    "20270101 20270118 20270215 20270326 20270531 20270618 20270705 20270906 20271125 20271224 " +
    "20280117 20280221 20280414 20280529 20280619 20280704 20280904 20281123 20281225"
  ).split(" "),
);
const early = new Set([
  "20261127",
  "20261224",
  "20271126",
  "20280703",
  "20281124",
]);
const ny = new Intl.DateTimeFormat("en-GB", {
  timeZone: "America/New_York",
  weekday: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function coreSession(symbol: string, now: Date) {
  if (!/^(NYSE|NASDAQ):/.test(symbol)) return null;
  const t = Object.fromEntries(
    ny.formatToParts(now).map((x) => [x.type, x.value]),
  );
  const day = t.year + t.month + t.day;
  if (+t.year < 2026 || +t.year > 2028) return null;
  const minutes = Number(t.hour) * 60 + Number(t.minute);
  return (
    !["Sat", "Sun"].includes(t.weekday) &&
    !holidays.has(day) &&
    minutes >= 570 &&
    minutes < (early.has(day) ? 780 : 960)
  );
}
export function seriesFor(
  points: PricePoint[],
  months: number,
  price: number,
  date: string,
) {
  const day = date.slice(0, 10);
  const start = new Date(day);
  if (months === 1) start.setUTCDate(start.getUTCDate() - 30);
  else {
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - months);
  }
  const from = start.toISOString().slice(0, 10);
  return [
    ...points.filter(([d]) => d >= from && d < day),
    [day, price] as PricePoint,
  ];
}
export function mapLink(name: string, address: string) {
  return (
    "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(name + " headquarters, " + address)
  );
}
