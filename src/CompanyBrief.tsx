import { useState, useEffect } from "react";
import type { Company, World } from "./layout";
import {
  features,
  summary,
  stamp,
  change,
  money,
  type History,
  type Facts,
} from "./profile";
import { Reference } from "./Financials";
import { CompanyProfile } from "./CompanyProfile";
import { loadRevenue, revenueInsight, type RevenueArchive } from "./revenue";
import "./brief.css";

type Catalog<T> = Record<string, T>;
let annual: Promise<Catalog<History>> | undefined;
let edition = "";
function loadAnnual(date: string) {
  if (edition !== date) {
    annual = undefined;
    edition = date;
  }
  return (annual ??= fetch("./history.json", { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw Error("Annual data unavailable");
      return r.json();
    })
    .catch(() => {
      annual = undefined;
      return {};
    }));
}

function useData(id: string, date: string) {
  const [archive, setArchive] = useState<RevenueArchive>();
  const [facts, setFacts] = useState<Catalog<Facts>>({});
  const [history, setHistory] = useState<Catalog<History>>();
  useEffect(() => {
    let current = true;
    import("../scripts/company-facts.json")
      .then(({ default: data }) => {
        if (current) setFacts(data);
      })
      .catch(() => {});
    loadRevenue(date).then((data) => {
      if (current) setArchive(data);
    });
    loadAnnual(date).then((data) => {
      if (current) setHistory(data);
    });
    return () => {
      current = false;
    };
  }, [date]);
  return {
    report: archive?.companies[id],
    facts: facts[id],
    history: history?.[id],
    loading: history === undefined,
  };
}

function insight(c: Company, h?: History) {
  const feature = features[c.id];
  if (feature) return feature;
  if (h) {
    const last = h.rows.at(-1)!,
      prior = h.rows.at(-2)!;
    const growth = change(prior[0], last[0], prior[1], last[1]);
    if (growth)
      return {
        question: "How did revenue change?",
        answer: `In FY ${last[0]}, revenue reached ${money(last[1])}, compared with ${money(prior[1])} a year earlier (${growth} in USD).`,
        link: "CompaniesMarketCap.com",
        source: h.url,
      };
  }
  if (c.private && c.date)
    return {
      question: "How is it valued?",
      answer: `The ${c.date} estimate put the company’s value at ${money(c.value)}. Private valuations can change between funding rounds.`,
      source: c.source,
      link: "Valuation source",
    };
  return null;
}
export function CompanyBrief({
  company: c,
  world,
  expanded,
  close,
}: {
  company: Company;
  world: World;
  expanded: boolean;
  close: () => void;
}) {
  const { facts, history, loading, report } = useData(c.id, world.fetched);
  const story = revenueInsight(report) ?? insight(c, history);
  return (
    <>
      <section className="brief" aria-label="Company overview">
        <p>{summary(c)}</p>
        {(facts?.year || c.people != null) && (
          <div className="quickFacts">
            {facts?.year && (
              <div>
                <small>
                  {facts.origin || !facts.founders ? "Origins" : "Founded"}
                </small>
                <b>{facts.year}</b>
              </div>
            )}
            {c.people != null && (
              <div>
                <small>Employees · {stamp(world.fetched)}</small>
                <b>≈ {c.people.toLocaleString("en-US")}</b>
              </div>
            )}
          </div>
        )}
        {facts?.founders && (
          <div className="founders">
            <small>Founded by</small>
            <p>{facts.founders}</p>
          </div>
        )}
        {story && (
          <>
            <h3>{story.question}</h3>
            <p>{story.answer}</p>
            <Reference url={story.source}>{story.link}</Reference>
          </>
        )}
      </section>
      {expanded && (
        <CompanyProfile
          company={c}
          report={report}
          facts={facts}
          history={history}
          world={world}
          loading={loading}
          close={close}
        />
      )}
    </>
  );
}
