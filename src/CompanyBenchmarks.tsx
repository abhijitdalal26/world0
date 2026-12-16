import { useMemo } from "react";
import type { Company, World } from "./layout";
import { benchmarks } from "./benchmarks";
import { money, stamp } from "./profile";
import { Reference } from "./Financials";
import { visitLink } from "./visitLink";
import "./benchmarks.css";

function Position({
  name,
  rank,
  count,
}: {
  name: string;
  rank: number;
  count: number;
}) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        #{rank.toLocaleString("en-US")}{" "}
        <small>of {count.toLocaleString("en-US")}</small>
      </dd>
    </div>
  );
}

export function Benchmarks({
  company: c,
  world,
}: {
  company: Company;
  world: World;
}) {
  const data = useMemo(
    () => benchmarks(c, world.companies),
    [c, world.companies],
  );
  if (!data) return null;
  const { sectorRank, sectorCount, nearby, ratio, median, count } = data;
  const r = c.ranking;
  return (
    <section className="benchmarks">
      <h3>Market cap ranking</h3>
      <dl className="positions">
        {r && (
          <>
            <Position
              name="Worldwide"
              rank={r.globalRank}
              count={r.globalCount}
            />
            <Position
              name={c.country}
              rank={r.countryRank}
              count={r.countryCount}
            />
          </>
        )}
        <Position
          name={c.sector + " · World0"}
          rank={sectorRank}
          count={sectorCount}
        />
      </dl>
      {ratio != null && (
        <div className="perEmployee">
          <div>
            Revenue per employee <strong>≈ {money(ratio)}</strong>
          </div>
          <small>Trailing 12 months · USD</small>
          {median != null && (
            <div className="median">
              <small>{c.sector} median in World0</small>
              <b>{money(median)}</b>
            </div>
          )}
        </div>
      )}
      <details>
        <summary>Sector neighbors and sources · {stamp(world.fetched)}</summary>
        {r && (
          <p>
            Worldwide and country ranks cover listed companies with a positive
            market cap tracked by{" "}
            <Reference url={world.sources.market}>CompaniesMarketCap</Reference>
            . Sector ranks cover public companies in World0.
          </p>
        )}
        {nearby.map(({ peer, rank }) => (
          <a
            key={peer.id}
            className="neighbor"
            href={visitLink(new URL(location.href), peer, -1, true).href}
          >
            <span>
              #{rank} · {peer.name}
            </span>
            <span>{money(peer.value)}</span>
          </a>
        ))}
        {ratio != null && (
          <p>
            <Reference url={world.sources.revenue}>Revenue</Reference> of{" "}
            {money(c.revenue)} divided by the latest{" "}
            <Reference url={c.filing ?? world.sources.staff}>
              headcount
            </Reference>{" "}
            of {c.people?.toLocaleString("en-US")}. Reporting dates can differ.{" "}
            {median != null &&
              "The sector median covers " +
                count +
                " companies with both figures."}
          </p>
        )}
      </details>
    </section>
  );
}
