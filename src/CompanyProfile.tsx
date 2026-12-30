import { Save, Share } from "./Discovery";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Benchmarks } from "./CompanyBenchmarks";
import { CompanyNews } from "./CompanyNews";
import { RevenueBreakdown } from "./RevenueBreakdown";
import type { Disclosure } from "./revenue";
import { People } from "./CompanyPeople";
import { ArrowLeft } from "lucide-react";
import { CompanyDescription } from "./CompanyDescription";
import type { Company, World } from "./layout";
import { Headquarters } from "./Headquarters";
import {
  features,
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
  saved: boolean;
  toggleSave: () => void;
};
export function CompanyProfile({
  company: c,
  world,
  facts,
  report,
  history,
  loading,
  close,
  saved,
  toggleSave,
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
  const [links, setLinks] = useState<string[]>([]);
  const requested = useRef<{ label: string; top: number } | null>(null);
  const [active, setActive] = useState("Overview");
  useLayoutEffect(() => {
    const page = dialog.current!;
    const bar = page.querySelector<HTMLElement>(".profileNav")!;
    const sections = () =>
      Array.from(page.querySelectorAll<HTMLElement>("[data-jump]"));
    function update() {
      if (
        requested.current &&
        Math.abs(page.scrollTop - requested.current.top) < 2
      ) {
        setActive(requested.current.label);
        return;
      }
      const y = bar.getBoundingClientRect().bottom + 25;
      const visible = sections()
        .filter((s) => s.getBoundingClientRect().top <= y)
        .sort(
          (a, b) =>
            a.getBoundingClientRect().top - b.getBoundingClientRect().top,
        );
      const last =
        page.scrollTop + page.clientHeight >= page.scrollHeight - 2 &&
        matchMedia("(max-width:900px)").matches;
      setActive(
        last && page.scrollTop > 0
          ? "HQ"
          : (visible.at(-1)?.dataset.jump ?? "Overview"),
      );
    }
    function sync() {
      const names = sections().map((s) => s.dataset.jump!);
      setLinks((old) => (old.join() === names.join() ? old : names));
      update();
    }
    const observer = new MutationObserver(sync);
    observer.observe(page.querySelector(".profileWrap")!, {
      childList: true,
      subtree: true,
    });
    page.addEventListener("scroll", update);
    sync();
    return () => {
      observer.disconnect();
      page.removeEventListener("scroll", update);
    };
  }, []);
  function jump(label: string) {
    const page = dialog.current!;
    const section = Array.from(
      page.querySelectorAll<HTMLElement>("[data-jump]"),
    ).find((s) => s.dataset.jump === label);
    if (!section) return;
    const target =
      section.getBoundingClientRect().top -
      page.querySelector(".profileNav")!.getBoundingClientRect().bottom +
      page.scrollTop -
      12;
    const top =
      label === "Overview"
        ? 0
        : Math.min(target, page.scrollHeight - page.clientHeight);
    requested.current = { label, top };
    setActive(label);
    page.scrollTo({
      top,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const feature = features[c.id];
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
          <div className="profileActions">
            <Save saved={saved} toggle={toggleSave} />
            <Share name={c.name} />
          </div>
        </div>
        <div
          className="profileLinks"
          role="group"
          aria-label="Profile sections"
        >
          {links.map((label) => (
            <button
              key={label}
              aria-current={active === label ? "location" : undefined}
              onClick={() => jump(label)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="profileWrap">
        <div className="profileIntro" data-jump="Overview">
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
              <h3>What {c.name} does</h3>
              <CompanyDescription company={c} />
              {feature && <p>{feature.detail}</p>}
              {c.productSource && (
                <Reference url={c.productSource}>
                  {c.productSource.includes("stockanalysis.com")
                    ? "Company overview"
                    : "Products and services"}
                </Reference>
              )}
            </section>
            <Benchmarks company={c} world={world} />
            {!c.private &&
              (history ? (
                <Performance key={history.rows.at(-1)?.[0]} history={history} />
              ) : (
                <section data-jump="Financials">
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
            {trend && <p className="profitTrend">{trend}</p>}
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
