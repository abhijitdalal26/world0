import { useEffect, useState } from "react";
import { stamp, type Facts } from "./profile";
import { Reference } from "./Financials";

type Officer = { name: string; role: string };
type Directory = { people: Officer[]; checked: string; url: string };

function Officers({ people }: { people: Officer[] }) {
  return (
    <dl className="officers">
      {people.map(({ name, role }) => (
        <div key={name + role}>
          <dt>{name}</dt>
          <dd>{role}</dd>
        </div>
      ))}
    </dl>
  );
}

export function People({ id, facts }: { id: string; facts?: Facts }) {
  const [directory, setDirectory] = useState<Directory>();
  useEffect(() => {
    import("../scripts/officers.json")
      .then(({ default: data }) =>
        setDirectory((data as Record<string, Directory>)[id]),
      )
      .catch(() => {});
  }, [id]);
  const team = (directory?.people ?? []).map((person) =>
    id === "NVDA" && person.name === "Jen-Hsun Huang"
      ? { ...person, name: "Jensen Huang" }
      : person,
  );
  const history = facts?.history || facts?.wiki;
  if (!team.length && !facts?.founders && !facts?.origin && !facts?.year)
    return null;
  return (
    <section className="peopleSection" data-jump="People">
      <h3>{team.length || facts?.founders ? "People" : "Origins"}</h3>
      {facts?.founders && (
        <p>
          <strong>Founded{facts.year ? " in " + facts.year : ""} by </strong>
          {facts.founders}
        </p>
      )}
      {!facts?.founders && facts?.year && <p>Established in {facts.year}</p>}
      {facts?.origin && <p>{facts.origin}</p>}
      {directory && (
        <>
          <Officers people={team.slice(0, 4)} />
          {team.length > 4 && (
            <details>
              <summary>More people ({team.length - 4})</summary>
              <Officers people={team.slice(4)} />
            </details>
          )}
        </>
      )}
      {(history || directory) && (
        <small>
          {directory && (
            <Reference url={directory.url}>
              Roles · Stock Analysis · {stamp(directory.checked)}
            </Reference>
          )}
          {directory && history && " · "}
          {history && <Reference url={history}>Origins</Reference>}
        </small>
      )}
    </section>
  );
}
