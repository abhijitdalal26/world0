import { useEffect, useId, useState } from "react";
import { coreSession, listing, seriesFor, type PricePoint } from "./market";
import { stamp } from "./profile";
import type { Company } from "./layout";
import "./stock.css";

let prices: Promise<Record<string, PricePoint[]>> | undefined;
let daily: typeof prices;
let edition = "";
function checkEdition(date: string) {
  if (edition === date) return;
  edition = date;
  daily = prices = undefined;
}
function priceHistory(short = false) {
  if (short)
    return (daily ??= fetch("./closes.json", { cache: "no-cache" })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .catch(() => {
        daily = undefined;
        return {};
      }));
  return (prices ??= fetch("./prices.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    })
    .catch(() => {
      prices = undefined;
      return {};
    }));
}
export function preparePrices(date: string) {
  checkEdition(date);
  void priceHistory(true);
  void priceHistory();
}
const ranges = [
  ["1D", 0],
  ["1M", 1],
  ["6M", 6],
  ["1Y", 12],
  ["5Y", 60],
] as const;
function MarketFeed({ symbol, range }: { symbol: string; range: number }) {
  const interval =
    range === 0
      ? "1d|1"
      : range === 1
        ? "1m|30"
        : range === 60
          ? "60m|1W"
          : range + "m|1D";
  const config = JSON.stringify({
    symbols: [[symbol + "|" + (range === 0 ? "1" : range === 1 ? "30" : "1D")]],
    width: "100%",
    height: 310,
    locale: "en",
    colorTheme: "light",
    hideMarketStatus: false,
    hideDateRanges: true,
    hideSymbolLogo: true,
    chartType: "area",
    dateRanges: [interval],
    isTransparent: true,
    lineColor: "#087d70",
    showVolume: false,
  });
  return (
    <>
      <iframe
        title={symbol + " market chart"}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        referrerPolicy="no-referrer"
        src={
          "https://www.tradingview-widget.com/embed-widget/symbol-overview/?locale=en#" +
          encodeURIComponent(config)
        }
      />
      <a
        target="_blank"
        rel="noopener noreferrer"
        href={
          "https://www.tradingview.com/symbols/" +
          symbol.replace(":", "-") +
          "/"
        }
      >
        {symbol.split(":")[1]} chart by TradingView
      </a>
      <small>
        Exchange currency · Quotes may be delayed. Select 1Y for saved prices.
      </small>
    </>
  );
}

function PriceLine({
  points,
  format,
}: {
  points: PricePoint[];
  format: (v: number) => string;
}) {
  const gradient = useId();
  const [cursor, setCursor] = useState<number>();
  const values = points.map((p) => p[1]);
  const min = Math.min(...values),
    max = Math.max(...values);
  const first = points[0],
    last = points[points.length - 1];
  const time = (d: string) => Date.parse(d);
  const x = (d: string) =>
    (300 * (time(d) - time(first[0]))) / (time(last[0]) - time(first[0]));
  const y = (v: number) =>
    min === max ? 49 : 92 - (86 * (v - min)) / (max - min);
  const path = points.map(([d, v]) => x(d) + "," + y(v)).join(" ");
  const i = cursor ?? points.length - 1;
  const [date, price] = points[i] ?? last;
  const delta = price - first[1];
  const change =
    (delta > 0 ? "+" : "") + ((100 * delta) / first[1]).toFixed(2) + "%";
  return (
    <div
      className="priceLine"
      data-trend={delta < 0 ? "down" : delta > 0 ? "up" : "flat"}
    >
      <div className="returnLine">
        <b>{change}</b>
        <span>
          {cursor == null
            ? "since " + stamp(first[0])
            : stamp(date) + " · " + format(price)}
        </span>
      </div>
      <div className="pricePlot">
        <svg
          viewBox="0 0 300 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradient} x2="0" y2="1">
              <stop stopColor="currentColor" stopOpacity=".22" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".01" />
            </linearGradient>
          </defs>
          <polygon
            points={"0,100 " + path + " 300,100"}
            fill={"url(#" + gradient + ")"}
          />
          <path
            d={"M0 " + y(first[1]) + "H300"}
            stroke="currentColor"
            strokeDasharray="3 4"
            opacity=".4"
          />
          <polyline
            points={path}
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinejoin="round"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
          <circle cx={x(date)} cy={y(price)} r="3.6" fill="currentColor" />
        </svg>
        <input
          type="range"
          min="0"
          max={points.length - 1}
          value={i}
          aria-label="Inspect share price"
          aria-valuetext={stamp(date) + " " + format(price)}
          onChange={(e) => setCursor(Number(e.target.value))}
          onBlur={() => setCursor(undefined)}
          onPointerLeave={() => setCursor(undefined)}
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            const px = (300 * (e.clientX - box.left)) / box.width;
            setCursor(
              points.reduce(
                (best, p, j) =>
                  Math.abs(x(p[0]) - px) < Math.abs(x(points[best][0]) - px)
                    ? j
                    : best,
                0,
              ),
            );
          }}
        />
      </div>
      <div className="priceDates">
        <span>{stamp(first[0])}</span>
        <span>{stamp(last[0])}</span>
      </div>
    </div>
  );
}

export function StockCard({
  c,
  date,
  format,
  currency,
}: {
  c: Company;
  date: string;
  format: (n: number) => string;
  currency: string;
}) {
  const symbol = listing(c.id);
  const [now, setNow] = useState(() => new Date());
  const session = symbol ? coreSession(symbol, now) : null;
  const [range, choose] = useState<number>();
  const [dailyPrices, setDaily] = useState<PricePoint[]>();
  const [saved, setSaved] = useState<PricePoint[]>();
  useEffect(() => {
    let active = true;
    checkEdition(date);
    priceHistory(true).then((all) => {
      if (active) setDaily(all[c.id] ?? []);
    });
    priceHistory().then((all) => {
      if (active) setSaved(all[c.id] ?? []);
    });
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [c.id, date]);
  if (!c.price || c.private) return null;
  const months = range ?? (session ? 0 : 12);
  const last = dailyPrices?.at(-1);
  const closing =
    !session && last && last[0] >= date.slice(0, 10) ? last : undefined;
  const price = closing?.[1] ?? c.price;
  const asOf = closing?.[0] ?? date;
  const recent =
    months === 1 &&
    dailyPrices &&
    dailyPrices.length >= 2 &&
    last &&
    Date.parse(asOf) - Date.parse(last[0]) < 7 * 86400000;
  const series = seriesFor(
    (recent ? dailyPrices : saved) ?? [],
    months,
    price,
    asOf,
  );
  const feed =
    symbol &&
    (months === 0 ||
      (months === 1 ? dailyPrices && !recent : saved && series.length < 2));
  return (
    <div className="stockCard">
      <div className="stockLabel">
        <strong>{symbol?.replace(":", " · ") ?? c.id}</strong>
        <span>
          {session === null
            ? "Stock price"
            : session
              ? "Scheduled hours"
              : "Outside regular hours"}
        </span>
      </div>
      {!feed && (
        <>
          <div className="stockPrice">
            {format(price)} <span>{currency}</span>
          </div>
          <small>
            {closing ? (
              "Closing price · " + stamp(asOf)
            ) : (
              <>
                Delayed price · Retrieved{" "}
                {new Date(date).toLocaleString("en-GB", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "UTC",
                })}{" "}
                UTC
              </>
            )}
          </small>
        </>
      )}
      <div role="group" aria-label="Stock price range" className="stockRanges">
        {ranges.map(([label, n]) => (
          <button
            key={label}
            disabled={!symbol && n <= 1}
            aria-pressed={months === n}
            onClick={() => choose(n)}
          >
            {label}
          </button>
        ))}
      </div>
      {feed ? (
        <MarketFeed key={months} symbol={symbol} range={months} />
      ) : series.length >= 2 ? (
        <>
          <PriceLine key={months} points={series} format={format} />
          <small>
            {recent ? "Daily closes" : "Monthly prices"} · USD + latest price
          </small>
          <a
            href={
              recent
                ? "https://stockanalysis.com/stocks/" +
                  c.id.toLowerCase() +
                  "/history/"
                : c.source.replace(/[^/]+\/$/, "stock-price-history/")
            }
            target="_blank"
            rel="noreferrer"
          >
            {recent ? "Stock Analysis" : "CompaniesMarketCap.com"}
          </a>
        </>
      ) : (
        <small>
          {!saved || !dailyPrices
            ? "Loading prices…"
            : "Price history unavailable"}
        </small>
      )}
    </div>
  );
}
