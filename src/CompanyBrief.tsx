import { useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import { type Company } from "./layout";
import { areasFor } from "./campus";
import { overview, hasStory } from "./overview";
import "./brief.css";

type Facts = {
  founders?: string;
  year?: string;
  wiki?: string;
  history?: string;
  origin?: string;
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
export function CompanyBrief({
  company: c,
  pick,
}: {
  company: Company;
  pick: (j: number) => void;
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
      {(year || founders || data?.origin) && (
        <div className="origin">
          <small>
            {year
              ? (founders ? "Founded in " : "Origins · ") + year
              : "Founded by"}
          </small>
          {data?.origin && <span>{data.origin}</span>}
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
      <div className="briefLinks">
        {(data?.history || data?.wiki) && (
          <a href={data.history || data.wiki} target="_blank" rel="noreferrer">
            History <ArrowUpRight size={14} />
          </a>
        )}
        <a href={c.source} target="_blank" rel="noreferrer">
          {c.private ? "Funding source" : "Financials"}{" "}
          <ArrowUpRight size={14} />
        </a>
      </div>
    </section>
  );
}
