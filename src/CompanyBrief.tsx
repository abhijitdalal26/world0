import { useState, useEffect } from "react";
import { CompanyDescription } from "./CompanyDescription";
import type { Company, World } from "./layout";
import {
  features,
  stamp,
  change,
  money,
  marginStory,
  type History,
  type Facts,
} from "./profile";
import { Reference } from "./Financials";
import { CompanyProfile } from "./CompanyProfile";
import {
  loadRevenue,
  revenueInsight,
  geographyInsight,
  historical,
  periods,
  type RevenueArchive,
} from "./revenue";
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

// Start shared profile requests after first paint. The normal open path
// reuses the same promises, including when a visitor clicks immediately.
export function prepareBrief(date: string) {
  void loadAnnual(date);
  void loadRevenue(date);
  void import("../scripts/company-facts.json").catch(() => {});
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
  if (h && h.rows.length >= 2) {
    const margin = marginStory(h);
    if (margin && /loss/.test(margin))
      return {
        question: "How did profitability change?",
        answer: margin,
        link: "CompaniesMarketCap.com",
        source: h.url,
      };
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
  saved,
  toggleSave,
  close,
}: {
  company: Company;
  world: World;
  expanded: boolean;
  saved: boolean;
  toggleSave: () => void;
  close: () => void;
}) {
  const { facts, history, loading, report } = useData(c.id, world.fetched);
  const mix = revenueInsight(report) ?? geographyInsight(report);
  const story =
    report && historical(periods(report)[0])
      ? (insight(c, history) ?? mix)
      : (mix ?? insight(c, history));
  return (
    <>
      <section className="brief" aria-label="Company overview">
        <CompanyDescription company={c} />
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
          saved={saved}
          toggleSave={toggleSave}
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
