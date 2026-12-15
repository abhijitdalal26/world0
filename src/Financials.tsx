import { useEffect, useState } from "react";
import type { Company } from "./layout";
import exchanges from "./quoteExchanges.json";
import {
  bounds,
  change,
  money,
  stamp,
  type History,
  type Row,
} from "./profile";

const labels = ["Fiscal year", "Revenue", "Net income", "Free cash flow"];
export function Reference({
  url,
  children,
}: {
  url: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title="Opens in a new tab"
    >
      {children}
      <span className="profileSr"> (opens in a new tab)</span>
    </a>
  );
}

export function Performance({ history }: { history: History }) {
  const { rows } = history;
  const [selected, select] = useState(rows.length - 1);
  const [comparison, compare] = useState(
    rows.some((r) => r[2] != null) ? 2 : 3,
  );
  const hasMetric = (i: number) => rows.some((r) => r[i] != null);
  const metrics = hasMetric(comparison) ? [1, comparison] : [1];
  const [min, max] = bounds(rows.flatMap((row) => metrics.map((m) => row[m])));
  const pct = (amount: number) => (100 * amount) / (max - min);
  const row = rows[selected],
    prev = rows[selected - 1];
  const growth = (m: number) =>
    prev ? change(prev[0], row[0], prev[m], row[m]) : null;
  return (
    <section className="performance">
      <div className="chartTop">
        <h3>Financial performance</h3>
        {hasMetric(2) && hasMetric(3) && (
          <select
            aria-label="Compare revenue with"
            value={comparison}
            onChange={(e) => compare(Number(e.target.value))}
          >
            <option value={2}>vs net income</option>
            <option value={3}>vs free cash flow</option>
          </select>
        )}
      </div>
      <small>Fiscal years · USD · Select a year to inspect</small>
      <div className="chartReadout" aria-live="polite">
        {metrics.map((m) => (
          <div key={m}>
            <small>
              <i />
              {labels[m]} · FY {row[0]}
            </small>
            <b>{money(row[m])}</b>
            {growth(m) && <span>{growth(m)} YoY</span>}
          </div>
        ))}
      </div>
      <div className="chartPlot">
        <div className="chartAxis">
          {pct(max) > 16 && (
            <small style={{ bottom: "100%" }}>{money(max)}</small>
          )}
          <small style={{ bottom: pct(-min) + "%" }}>$0</small>
          {pct(-min) > 16 && <small style={{ bottom: 0 }}>{money(min)}</small>}
        </div>
        <div className="yearGroups">
          <div className="chartZero" style={{ bottom: pct(-min) + "%" }} />
          {rows.map((r, i) => (
            <button
              key={r[0]}
              aria-pressed={i === selected}
              aria-label={
                "FY " +
                r[0] +
                ", " +
                metrics
                  .map(
                    (m) =>
                      labels[m] +
                      " " +
                      (r[m] === null ? "unavailable" : money(r[m])),
                  )
                  .join(", ")
              }
              onClick={() => select(i)}
              onFocus={() => select(i)}
            >
              {metrics.map((m) => {
                const v = r[m];
                return (
                  <i
                    key={m}
                    style={{
                      height: v === null ? 0 : pct(Math.abs(v)) + "%",
                      bottom: pct(Math.min(0, v ?? 0) - min) + "%",
                    }}
                  />
                );
              })}
              <small>{r[0]}</small>
            </button>
          ))}
        </div>
      </div>
      <div className="chartFoot">
        <details>
          <summary>Annual figures</summary>
          <table>
            <caption>Reported fiscal years · USD</caption>
            <thead>
              <tr>
                {labels.map((l) => (
                  <th key={l}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r[0]}>
                  <th>{r[0]}</th>
                  {r.slice(1).map((v, i) => (
                    <td key={i}>{money(v)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            Net income is profit after tax. Free cash flow measures cash left
            after capital spending. Year-over-year changes use consecutive years
            with a positive starting value. A dash means unavailable.
          </small>
        </details>
        <Reference url={history.url}>
          CompaniesMarketCap.com · {stamp(history.checked)}
        </Reference>
      </div>
    </section>
  );
}

// Load one public reference-rate table only on request. No ticker or user data
// is sent. Historical charts stay in their original currency.
function MarketValue({ price, cap }: { price?: number | null; cap: number }) {
  const [currency, pick] = useState("USD");
  const [rates, setRates] = useState<{
    date: string;
    rates: Record<string, number>;
  }>();
  const [error, setError] = useState(false);
  useEffect(() => {
    if (currency === "USD" || rates) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    let current = true;
    setError(false);
    fetch("https://api.frankfurter.dev/v1/latest?base=USD", {
      signal: controller.signal,
      referrerPolicy: "no-referrer",
    })
      .then(async (response) => {
        if (!response.ok) throw Error();
        const data = await response.json();
        if (
          data.base !== "USD" ||
          !data.rates ||
          !Number.isFinite(Date.parse(data.date))
        )
          throw Error();
        if (current) setRates(data);
      })
      .catch(() => {
        if (current) setError(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      current = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [currency, rates]);
  const rate = rates?.rates[currency];
  const converting = currency !== "USD";
  const valid = rate != null && Number.isFinite(rate) && rate > 0;
  function display(v: number, compact: boolean) {
    const value = valid ? v * rate : v;
    return value.toLocaleString("en-US", {
      style: "currency",
      currency: valid ? currency : "USD",
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: !compact && value < 1 ? 4 : 2,
    });
  }
  return (
    <>
      <div className="statLine">
        <span>Market cap</span>
        <strong>{display(cap, true)}</strong>
      </div>
      {price != null && price > 0 && (
        <div className="statLine">
          <span>Share price · delayed</span>
          <strong>{display(price, false)}</strong>
        </div>
      )}
      <div className="statLine exchangeRate">
        <label htmlFor="marketCurrency">Market values in</label>
        <select
          id="marketCurrency"
          value={currency}
          onChange={(e) => pick(e.target.value)}
        >
          {[
            "USD",
            "INR",
            "EUR",
            "GBP",
            "JPY",
            "CAD",
            "AUD",
            "CHF",
            "CNY",
            "KRW",
            "BRL",
          ].map((code) => (
            <option key={code}>{code}</option>
          ))}
        </select>
      </div>
      {converting && (
        <small role="status">
          {valid && rates ? (
            <Reference url="https://frankfurter.dev/">
              FX estimate · {stamp(rates.date)} · Frankfurter
            </Reference>
          ) : error || rates ? (
            "Exchange rate unavailable. Showing USD."
          ) : (
            "Getting exchange rate… Showing USD."
          )}
        </small>
      )}
    </>
  );
}

function Quote({ id }: { id: string }) {
  const [load, setLoad] = useState(false);
  const exchange = (exchanges as Record<string, string>)[id];
  if (!exchange || !/^[A-Z]+$/.test(id)) return null;
  // Only the opt-in sandbox contacts the provider. No application credentials or storage.
  const config = JSON.stringify({
    symbol: exchange + ":" + id,
    width: "100%",
    isTransparent: true,
    colorTheme: "light",
    locale: "en",
  });
  return (
    <div className="quote">
      <button onClick={() => setLoad(!load)} aria-expanded={load}>
        {load ? "Hide quote" : "Load TradingView quote"}
      </button>
      {load && (
        <>
          <iframe
            title={id + " market quote"}
            loading="lazy"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
            srcDoc={
              '<!doctype html><style>body{margin:0}</style><div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div><script src="https://s3.tradingview.com/external-embedding/embed-widget-single-quote.js" async>' +
              config +
              "</script></div>"
            }
          />
          <Reference
            url={
              "https://www.tradingview.com/symbols/" + exchange + "-" + id + "/"
            }
          >
            {id} on TradingView
          </Reference>
          <small>Exchange data may be delayed.</small>
        </>
      )}
    </div>
  );
}

export function Snapshot({
  c,
  date,
  history,
}: {
  c: Company;
  date: string;
  history?: History;
}) {
  const latest: Row | undefined = history?.rows.at(-1);
  const figure = (name: string, value: string) => (
    <div className="statLine">
      <span>{name}</span>
      <strong>{value}</strong>
    </div>
  );
  return (
    <section>
      <h3>{c.private ? "Private company" : "At a glance"}</h3>
      {c.private ? (
        <>
          {figure("Estimated valuation", money(c.value))}
          <small>{c.date} · USD</small>
          <Reference url={c.source}>Funding source</Reference>
        </>
      ) : (
        <>
          {latest &&
            latest[2] != null &&
            figure(
              "FY " + latest[0] + " net margin",
              ((latest[2] / latest[1]) * 100).toFixed(1) + "%",
            )}
          {c.revenue != null &&
            figure("Revenue · trailing 12 months", money(c.revenue))}
          {c.people != null &&
            figure(
              "Employees",
              (c.note ? "≈ " : "") + c.people.toLocaleString("en-US"),
            )}
          <MarketValue cap={c.value} price={c.price} />
          <small>
            Snapshot ·{" "}
            {new Date(date).toLocaleString("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
              timeZone: "UTC",
            })}{" "}
            UTC. Revenue in USD. Reporting periods vary.
          </small>
          <Reference url={c.source}>CompaniesMarketCap.com</Reference>
          {c.note && <small>{c.note}</small>}
          {c.filing && <Reference url={c.filing}>Company disclosure</Reference>}
          {c.report ? (
            <Reference url={c.report.url}>
              {c.report.form} · Filed {stamp(c.report.date)}
            </Reference>
          ) : (
            Object.hasOwn(exchanges, c.id) && (
              <Reference
                url={
                  "https://www.sec.gov/edgar/browse/?CIK=" +
                  encodeURIComponent(c.id)
                }
              >
                SEC filings
              </Reference>
            )
          )}
          <Quote id={c.id} />
        </>
      )}
    </section>
  );
}
