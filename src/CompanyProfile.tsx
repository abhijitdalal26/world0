import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { CompanyNews } from "./CompanyNews";
import { RevenueBreakdown } from "./RevenueBreakdown";
import type { Disclosure } from "./revenue";
import { People } from "./CompanyPeople";
import { ArrowLeft } from "lucide-react";
import type { Company, World } from "./layout";
import { Headquarters } from "./Headquarters";
import {
  features,
  summary,
  marginStory,
  money,
  type Facts,
  type History,
} from "./profile";
import { Performance, Reference, Snapshot } from "./Financials";

type Props = {
  company: Company;
  world: World;
  report?: Disclosure;
  facts?: Facts;
  history?: History;
  loading: boolean;
  close: () => void;
};
export function CompanyProfile({
  company: c,
  world,
  facts,
  report,
  history,
  loading,
  close,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = dialog.current!;
    const opener = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);
  const feature = features[c.id];
  const intro = summary(c);
  const trend = marginStory(history);
  return createPortal(
    <dialog
      ref={dialog}
      className="companyPage"
      aria-labelledby="companyHeading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="profileNav">
        <div>
          <button onClick={close}>
            <ArrowLeft />
            Back to island
          </button>
          <span>{c.name}</span>
        </div>
      </div>
      <div className="profileWrap">
        <div className="profileIntro">
          <img src={"./marks/" + c.id + ".png"} alt="" />
          <div>
            <h2 id="companyHeading">{c.name}</h2>
            <small>
              {c.sector} · {c.country} · {c.private ? "Private" : c.id}
            </small>
          </div>
          <Reference url={"https://" + c.domain}>Official website</Reference>
        </div>
        <div className="profileGrid">
          <div>
            <section>
              <h3>{feature ? feature.heading : "What " + c.name + " does"}</h3>
              <p>{feature?.detail ?? intro}</p>
              {!feature && trend && <p>{trend}</p>}
              {!feature && c.blurb?.intro && !intro.includes(c.blurb.intro) && (
                <p>{c.blurb.intro}</p>
              )}
            </section>
            {!c.private &&
              (history ? (
                <Performance key={history.rows.at(-1)?.[0]} history={history} />
              ) : (
                <section>
                  <h3>Financial performance</h3>
                  {loading ? (
                    <p>Loading annual results…</p>
                  ) : (
                    <>
                      {c.earnings != null && (
                        <p>
                          Pre-tax earnings reached {money(c.earnings)} over the
                          trailing 12 months.
                        </p>
                      )}
                      <Reference url={c.source}>
                        View financials on CompaniesMarketCap.com
                      </Reference>
                    </>
                  )}
                </section>
              ))}
            {report && (
              <RevenueBreakdown key={c.id + report.url} report={report} />
            )}
            {feature && (!feature.mix || !report) && (
              <section>
                <h3>{feature.question}</h3>
                <p>{feature.answer}</p>
                {feature.mix && (
                  <>
                    <div className="mixBar">
                      {feature.mix.map(([name, n]) => (
                        <i key={name} style={{ flex: n }} />
                      ))}
                    </div>
                    <div className="mixKey">
                      {feature.mix.map(([name, n]) => (
                        <span key={name}>
                          {name} <b>{n}%</b>
                        </span>
                      ))}
                    </div>
                  </>
                )}
                <Reference url={feature.source}>{feature.link}</Reference>
              </section>
            )}
            <People key={c.id} id={c.id} facts={facts} />
            <CompanyNews company={c} />
          </div>
          <div className="profileSide">
            <Snapshot c={c} date={world.fetched} history={history} />
            <Headquarters c={c} address={facts?.hq} />
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
