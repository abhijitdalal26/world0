import { useEffect, useState } from "react";
import { stamp } from "./profile";
import { Reference } from "./Financials";
import { listing } from "./market";
import type { Company } from "./layout";

type Headlines = {
  trending: boolean;
  days: number;
  publishers: number;
  stories: {
    hour: string;
    title: string;
    host: string;
    url: string;
    sources: number;
  }[];
};
type News = { asOf: string; companies: Record<string, Headlines> };
let loaded: Promise<News | undefined> | undefined;
let fetched = 0;
export function loadNews(): Promise<News | undefined> {
  if (Date.now() - fetched > 15 * 60 * 1000) loaded = undefined;
  if (!loaded) fetched = Date.now();
  return (loaded ??= fetch("./news.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : undefined))
    .catch(() => {
      loaded = undefined;
      return undefined;
    }));
}

export function CompanyNews({ company }: { company: Company }) {
  const [news, setNews] = useState<News>();
  useEffect(() => {
    let active = true;
    const refresh = () =>
      loadNews().then((n) => {
        if (active) setNews(n);
      });
    refresh();
    const timer = setInterval(refresh, 20 * 60 * 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);
  const symbol = company.private ? null : listing(company.id);
  const data =
    news && Math.abs(Date.now() - Date.parse(news.asOf)) < 36 * 3600000
      ? news.companies[company.id]
      : undefined;
  const query = encodeURIComponent('"' + company.name + '" when:7d');
  return (
    <section className="companyNews" data-jump="News">
      <h3>{data?.trending ? "Trending news" : "Company news"}</h3>
      {data && news ? (
        <>
          <small>
            {data.publishers}{" "}
            {data.publishers === 1 ? "publisher" : "publishers"} in a{" "}
            {data.days === 7 ? "7-day" : "24-hour"} sample ending{" "}
            {stamp(news.asOf)}, {news.asOf.slice(11, 16)} UTC
          </small>
          <ul>
            {data.stories.map((story) => (
              <li key={story.url}>
                <Reference url={story.url}>{story.title}</Reference>
                <small>
                  {story.host} · {stamp(story.hour)}
                  {story.sources > 1 ? " · " + story.sources + " sources" : ""}
                </small>
              </li>
            ))}
          </ul>
          <details>
            <summary>How stories are selected</summary>
            <p>
              We sample{" "}
              <Reference url="https://www.gdeltproject.org/">GDELT</Reference>{" "}
              hourly, group similar headlines and rank them by publisher count
              and recency. Trending means at least four publishers, double the
              previous week’s daily average, and a story covered by multiple
              publishers. Dates reflect when stories were indexed.
            </p>
          </details>
        </>
      ) : (
        <p>Find recent coverage of {company.name}.</p>
      )}
      <div>
        <Reference url={"https://news.google.com/search?q=" + query}>
          Google News
        </Reference>
        {symbol && (
          <Reference
            url={
              "https://www.tradingview.com/symbols/" +
              symbol.replace(":", "-") +
              "/news/"
            }
          >
            TradingView news
          </Reference>
        )}
      </div>
    </section>
  );
}
