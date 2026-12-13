import { useRef, useState } from "react";
import { Search, ChevronRight, X, ExternalLink } from "lucide-react";
import { people, hosts, figureFor, type Person } from "./people";
import type { Company } from "./layout";
import type { Destination } from "./search";

export const foldName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function HostDialog({
  host,
  next,
  onClose,
}: {
  host: Person;
  next?: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <dialog
      className="founderCard"
      aria-label={host.name}
      ref={(d) => {
        ref.current = d;
        if (d && !d.open) d.showModal();
      }}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <button
          className="icon"
          aria-label="Close portrait"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <img alt={host.name} src={figureFor(host)} />
        <h2 aria-live="polite">{host.name}</h2>
        {next && <small>Guest creator · Editorial pick</small>}
        <p>{host.role}</p>
        <a href={host.source} target="_blank" rel="noopener noreferrer">
          Visit channel or show <ExternalLink size={15} />
        </a>
        {next && <button className="nextGuest" onClick={next}>Next guest <ChevronRight size={15}/></button>}
      </div>
    </dialog>
  );
}
export function PortraitDirectory({
  companies,
  travel,
}: {
  companies: Company[];
  travel: (d: Destination) => void;
}) {
  const [query, setQuery] = useState(""),
    [host, setHost] = useState<Person>();
  const q = foldName(query);
  const matches = (p: Person, company = "") =>
    foldName(p.name + " " + p.role + " " + company).includes(q);
  const item = (p: Person, action: () => void, company?: string) => (
    <button key={p.name + company} className="portraitItem" onClick={action}>
      <img alt="" loading="lazy" src={figureFor(p)} />
      <span>
        <strong>{p.name}</strong>
        <small>
          {company ? company + " · " : ""}
          {p.role}
        </small>
      </span>
      <ChevronRight size={16} />
    </button>
  );
  const leaders = companies.flatMap((company) =>
    (people[company.id] ?? []).flatMap((p, index) =>
      matches(p, company.name)
        ? [
            item(
              p,
              () =>
                travel({
                  company,
                  district: -1,
                  label: p.name,
                  rank: 96,
                  profile: { kind: "leader", index },
                }),
              company.name,
            ),
          ]
        : [],
    ),
  );
  const creators = hosts.filter((h) => matches(h));
  return (
    <>
      <div className="query">
        <Search />
        <input
          placeholder="Find people or companies"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {creators.length > 0 && (
        <details className="hostList" open={q.length > 0 || undefined}>
          <summary>Hosts &amp; creators · {creators.length}</summary>
          {creators.map((h) => item(h, () => setHost(h)))}
        </details>
      )}
      {leaders.length > 0 && <h3>On the islands</h3>}
      {leaders}
      {!creators.length && !leaders.length && <p>No people found.</p>}
      {host && <HostDialog host={host} onClose={() => setHost(undefined)} />}
    </>
  );
}
