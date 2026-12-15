import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Company, World } from "./layout";
import { siteFor } from "./campus";
import { features, summary, money, type Facts, type History } from "./profile";
import { Performance, Reference, Snapshot } from "./Financials";

type Props = {
  company: Company;
  world: World;
  facts?: Facts;
  history?: History;
  loading: boolean;
  close: () => void;
  visit: (id: string) => void;
};
export function CompanyProfile({
  company: c,
  world,
  facts,
  history,
  loading,
  close,
  visit,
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
  const site = siteFor(c);
  const links = world.routes
    .filter((r) => r.from === c.id || r.to === c.id)
    .slice(0, 2);
  const originLink = facts?.history || facts?.wiki;
  const intro = summary(c);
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
              {feature?.more && (
                <Reference url={feature.more}>{feature.moreLabel}</Reference>
              )}
              {!feature && c.blurb?.intro && !intro.includes(c.blurb.intro) && (
                <p>{c.blurb.intro}</p>
              )}
              {!feature && c.blurb?.url && (
                <Reference url={c.blurb.url}>Company background</Reference>
              )}
              {!feature && !c.blurb && c.productSource && (
                <Reference url={c.productSource}>Business overview</Reference>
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
            {feature && (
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
            {links.length > 0 && (
              <section>
                <h3>Connected islands</h3>
                {links.map((r) => {
                  const other = world.companies.find(
                    (x) => x.id === (r.from === c.id ? r.to : r.from),
                  );
                  if (!other) return null;
                  return (
                    <div key={other.id} className="related">
                      <button
                        onClick={() => {
                          close();
                          visit(other.id);
                        }}
                      >
                        <img src={"./marks/" + other.id + ".png"} alt="" />
                        <span>
                          Visit {other.name}
                          <small>{r.label}</small>
                        </span>
                        <ArrowRight />
                      </button>
                      <Reference url={r.url}>Source</Reference>
                    </div>
                  );
                })}
              </section>
            )}
          </div>
          <div className="profileSide">
            <Snapshot c={c} date={world.fetched} history={history} />
            {facts && (facts.year || facts.founders || facts.origin) && (
              <section>
                <h3>Origins{facts.year ? " · " + facts.year : ""}</h3>
                {facts.origin && <p>{facts.origin}</p>}
                {facts.founders && <p>Founded by {facts.founders}</p>}
                {originLink && (
                  <Reference url={originLink}>Company history</Reference>
                )}
              </section>
            )}
            {site.url && (
              <section>
                <h3>{site.name}</h3>
                <p>{site.summary}</p>
                <Reference url={site.url}>Explore the real location</Reference>
              </section>
            )}
          </div>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
