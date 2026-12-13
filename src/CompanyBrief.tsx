import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { type Company, fmt } from "./layout";
import { areasFor } from "./campus";
import { overview, hasStory } from "./overview";
import "./brief.css";

type Report = {
  period: string;
  currency: string;
  total: number;
  net: number | null;
  parts?: [string, number][];
  url: string;
  checked: string;
};
type Facts = {
  founders?: string;
  year?: string;
  wiki?: string;
  history?: string;
  profile?: string;
  annual?: Report;
};
type Catalog = Record<string, Facts>;
let cache: Catalog | undefined;
function useFacts(id: string) {
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (data) return;
    let current = true;
    import("../scripts/company-facts.json")
      .then(({ default: json }) => {
        cache = json as unknown as Catalog;
        if (current) setData(cache);
      })
      .catch(() => {
        /* The base catalog is always available offline. */
      });
    return () => {
      current = false;
    };
  }, [data, id]);
  return data?.[id];
}
const colors = [
  "#007c78",
  "#4b88c1",
  "#e8a337",
  "#916eb9",
  "#d56c56",
  "#69ada1",
  "#698193",
];
const amount = (report: Report, n: number) =>
  new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(n * 1e6);
function Revenue({ report: r }: { report: Report }) {
  const parts = r.parts ?? [];
  const positive = parts.filter(([, v]) => v > 0);
  const adjusted = parts.some(([, v]) => v < 0);
  return (
    <details className="mix">
      <summary>
        {parts.length ? "Revenue breakdown" : "Annual results"}{" "}
        <small>{r.period}</small>
        <ChevronDown size={16} />
      </summary>
      <div className="mixBody">
        <div className="mixTotal">
          <span>Revenue · {r.currency}</span>
          <strong>{amount(r, r.total)}</strong>
        </div>
        {!adjusted && parts.length > 0 && (
          <div className="mixBar" aria-hidden="true">
            {positive.map(([name, n], j) => (
              <i
                key={name}
                style={{ flexGrow: n, background: colors[j % colors.length] }}
              />
            ))}
          </div>
        )}
        {parts.map(([name, value], j) => (
          <div key={name} className="mixLine">
            {!adjusted && (
              <i style={{ background: colors[j % colors.length] }} />
            )}
            <span>{name.replace(/ Segment$/, "")}</span>
            <b>{amount(r, value)}</b>
            {!adjusted && (
              <small>
                {value / r.total < 0.001
                  ? "<0.1"
                  : ((value * 100) / r.total).toFixed(1)}
                %
              </small>
            )}
          </div>
        ))}
        {r.net != null && (
          <div className="mixTotal bottom">
            <span>
              {r.net < 0 ? "Net loss" : "Net income"} · {r.currency}
            </span>
            <strong>{amount(r, r.net)}</strong>
          </div>
        )}
        <a href={r.url} target="_blank" rel="noreferrer">
          Annual figures · Stock Analysis <ArrowUpRight size={13} />
        </a>
      </div>
    </details>
  );
}
export function CompanyBrief({
  company: c,
  pick,
  fetched,
}: {
  company: Company;
  pick: (j: number) => void;
  fetched: string;
}) {
  const data = useFacts(c.id);
  const [intro] = overview(c);
  const year = data?.year;
  const founders = data?.founders;
  const labels = areasFor(c);
  const examples = Array.from(new Set([...c.divisions, ...(c.products ?? [])]))
    .map((name) => ({ name, index: labels.indexOf(name) }))
    .filter(
      ({ index, name }) =>
        index >= 0 &&
        index !== 3 &&
        ![
          "Operations",
          "Network",
          "Service",
          "Research",
          "Headquarters",
        ].includes(name),
    )
    .slice(0, 3);
  const sentence = hasStory(c.id)
    ? intro
    : c.name +
      " focuses on " +
      c.about
        .replace(/^[A-Z](?=[a-z])/, (a) => a.toLowerCase())
        .replace(/\.$/, "") +
      ".";
  return (
    <section className="brief" aria-label="Company overview">
      <p>{sentence}</p>
      {(year || founders) && (
        <div className="origin">
          <small>
            {year
              ? (founders ? "Founded in " : "Origins · ") + year
              : "Founded by"}
          </small>
          {founders &&
            (founders.length > 85 && founders.split(", ").length > 2 ? (
              <details>
                <summary>
                  {founders.split(", ").slice(0, 2).join(", ")} & others{" "}
                  <ChevronDown size={14} />
                </summary>
                {founders.split(", ").slice(2).join(", ")}
              </details>
            ) : (
              <span>{founders}</span>
            ))}
        </div>
      )}
      {examples.length > 0 && (
        <div className="known">
          <h3>Known for</h3>
          <div>
            {examples.map(({ name, index }) => (
              <button type="button" key={index} onClick={() => pick(index)}>
                {name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="scaleFacts">
        {c.people != null && c.people > 0 && (
          <div>
            <small>Employees</small>
            <b>{fmt(c.people, true)}</b>
          </div>
        )}
        {c.revenue != null && (
          <div>
            <small>Revenue · 12 mo</small>
            <b>{fmt(c.revenue)}</b>
          </div>
        )}
        <div>
          <small>{c.private ? "Valuation" : "Market cap"}</small>
          <b>{fmt(c.value)}</b>
        </div>
      </div>
      {c.private && c.date && (
        <small className="asOf">Valuation as of {c.date}</small>
      )}
      {data?.annual && <Revenue report={data.annual} />}
      <details className="credit">
        <summary>
          Sources & dates <ChevronDown size={14} />
        </summary>
        <a href={c.source} target="_blank" rel="noreferrer">
          {c.private ? "Valuation" : "Market and workforce data"} ·{" "}
          {c.private
            ? c.date
            : new Date(fetched).toLocaleDateString("en-GB", {
                year: "numeric",
                month: "short",
                day: "numeric",
              })}
        </a>
        {c.note && (
          <a href={c.filing} target="_blank" rel="noreferrer">
            {c.note}
          </a>
        )}
        {data?.history && (
          <a href={data.history} target="_blank" rel="noreferrer">
            Founding history
          </a>
        )}
        {data?.wiki && !data.history && (
          <a href={data.wiki} target="_blank" rel="noreferrer">
            Company history · Wikipedia
          </a>
        )}
        {data?.profile && (
          <a href={data.profile} target="_blank" rel="noreferrer">
            Company profile · Stock Analysis
          </a>
        )}
        {data?.annual && (
          <a href={data.annual.url} target="_blank" rel="noreferrer">
            {data.annual.period} report · checked {data.annual.checked}
          </a>
        )}
        {c.productSource && (
          <a href={c.productSource} target="_blank" rel="noreferrer">
            Products and services
          </a>
        )}
        <small>
          Dollar amounts are in USD. Annual figures use the reporting currency
          and may cover a different period from the last 12 months.
        </small>
      </details>
    </section>
  );
}
