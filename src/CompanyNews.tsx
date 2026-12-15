import { listing } from "./market";
import type { Company } from "./layout";
import { Reference } from "./Financials";

export function CompanyNews({ company }: { company: Company }) {
  const symbol = company.private ? null : listing(company.id);
  const query = encodeURIComponent(
    '"' + company.name + '" ' + (company.private ? "company" : company.id),
  );
  const config = {
    symbol,
    colorTheme: "light",
    isTransparent: true,
    displayMode: "regular",
    width: "100%",
    height: 315,
    locale: "en",
  };
  const feed =
    symbol &&
    "https://www.tradingview-widget.com/embed-widget/timeline/?symbol=" +
      encodeURIComponent(symbol) +
      "#" +
      encodeURIComponent(JSON.stringify(config));
  return (
    <section className="companyNews">
      <h3>Company news</h3>
      {feed && (
        <iframe
          loading="lazy"
          title={company.name + " top stories on TradingView"}
          src={feed}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
        />
      )}
      <div>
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
        <Reference url={"https://news.google.com/search?q=" + query}>
          Search Google News
        </Reference>
      </div>
    </section>
  );
}
