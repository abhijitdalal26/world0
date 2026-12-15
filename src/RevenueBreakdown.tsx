import { useState } from "react";
import { Reference } from "./Financials";
import { stamp } from "./profile";
import { periods, share, type Disclosure, type Split } from "./revenue";
import "./revenue.css";

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
export function RevenueBreakdown({ report }: { report: Disclosure }) {
  const dates = periods(report);
  const [date, setDate] = useState(dates[0]);
  const year = report.years[date];
  const [selection, select] = useState<"business" | "regions">("business");
  const kind = year[selection]
    ? selection
    : year.business
      ? "business"
      : "regions";
  const rows = year[kind]!;
  const fmt = new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  });
  const render = (items: Split) => (
    <ul>
      {items.map(([name, value]) => (
        <li key={name}>
          <span>
            {kind === "regions" && /^[A-Z]{2}$/.test(name)
              ? (regionNames.of(name) ?? name)
              : name}
          </span>
          <span title={value.toLocaleString("en-US") + " " + year.currency}>
            {fmt.format(value)}
          </span>
          <strong>{share(value, year.total)}</strong>
          <i aria-hidden="true">
            <i style={{ width: (value / year.total) * 100 + "%" }} />
          </i>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="revenueMix">
      <div className="chartTop">
        <h3>Revenue breakdown</h3>
        {dates.length > 1 && (
          <select
            aria-label="Revenue year ending"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          >
            {dates.map((d) => (
              <option key={d} value={d}>
                {stamp(d)}
              </option>
            ))}
          </select>
        )}
      </div>
      <small>
        Year ending {stamp(date)} · {fmt.format(year.total)} {year.currency}{" "}
        total
      </small>
      <div className="mixOptions">
        {year.business && year.regions ? (
          (["business", "regions"] as const).map((k) => (
            <button key={k} onClick={() => select(k)} aria-pressed={kind === k}>
              {k === "business" ? "By business" : "By geography"}
            </button>
          ))
        ) : (
          <b>{kind === "business" ? "By business" : "By geography"}</b>
        )}
      </div>
      <div key={date + kind} aria-live="polite">
        {render(rows.slice(0, 5))}
        {rows.length > 5 && (
          <details>
            <summary>
              Show all {rows.length}{" "}
              {kind === "business" ? "categories" : "regions"}
            </summary>
            {render(rows.slice(5))}
          </details>
        )}
      </div>
      <small>
        <Reference url={report.url}>Annual report</Reference> ·{" "}
        {report.provider ? (
          "Calculated from " + report.provider + " disclosures"
        ) : (
          <>
            Calculated from{" "}
            <Reference url="https://huggingface.co/datasets/robosystems/sec-xbrl-knowledge-graphs">
              RoboSystems SEC data
            </Reference>{" "}
            (
            <Reference url="https://creativecommons.org/licenses/by/4.0/">
              CC BY 4.0
            </Reference>
            )
          </>
        )}
      </small>
    </section>
  );
}
