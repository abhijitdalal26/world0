import { windSite } from "./wind";
import { people } from "./people";
import { teamFor } from "./team";
import { solarDistrict } from "./solar";
import { areasFor } from "./campus";
import { match, type Company, type Metric } from "./layout";

export type Destination = {
  company: Company;
  district: number;
  label: string;
  rank: number;
  profile?:
    { kind: "leader"; index: number } | { kind: "employee"; handle: string };
};

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

// Keep the best place per island and separate entries for individual people.
export function destinations(
  companies: Company[],
  query: string,
  metric: Metric,
) {
  const q = normalize(query);
  const hits: Destination[] = [];
  for (const company of companies) {
    if (q.length >= 2) {
      const addPerson = (
        p: { name: string; x?: string; aliases?: string[] },
        profile: NonNullable<Destination["profile"]>,
      ) => {
        const name = normalize(p.name);
        const handle = p.x?.toLowerCase();
        const rank =
          name === q ||
          p.aliases?.some((a) => normalize(a) === q) ||
          handle === q ||
          (handle && "@" + handle === q)
            ? 96
            : handle && ("@" + handle).startsWith(q)
              ? 80
              : name.startsWith(q) ||
                  name.includes(" " + q) ||
                  p.aliases?.some((a) => normalize(a).startsWith(q))
                ? 70
                : 0;
        if (rank)
          hits.push({ company, district: -1, label: p.name, rank, profile });
      };
      people[company.id]?.forEach((p, index) =>
        addPerson(p, { kind: "leader", index }),
      );
      for (const p of teamFor(company.id))
        addPerson(p, { kind: "employee", handle: p.x });
    }
    if (q.startsWith("@")) continue;
    const name = normalize(company.name);
    let rank = !q
      ? 1
      : name === q
        ? 100
        : normalize(company.id) === q
          ? 95
          : name.startsWith(q)
            ? 75
            : name.includes(q)
              ? 60
              : match(company, q)
                ? 10
                : 0;
    let district = -1,
      label = "";
    if (q) {
      const places = areasFor(company);
      for (const [j, place] of places.entries()) {
        const area = normalize(place);
        const combined = name + " " + area;
        const turbine = windSite(company.id, place);
        const score =
          (company.id === "PLD" &&
            area === "solar installations" &&
            [
              "rooftop solar",
              "warehouse solar",
              "prologis rooftop solar",
            ].includes(q)) ||
          (turbine &&
            turbine.kind !== "Turbine supply" &&
            ["wind farm", "wind farms", name + " wind farm"].includes(q)) ||
          (solarDistrict(company.id, j) &&
            [
              "solar farm",
              "solar farms",
              "solar park",
              name + " solar farm",
            ].includes(q)) ||
          area === q ||
          combined === q
            ? 90
            : combined.startsWith(q) && q.startsWith(name + " ")
              ? 85
              : area.startsWith(q)
                ? 65
                : area.includes(q)
                  ? 35
                  : 0;
        if (score > rank) {
          rank = score;
          district = j;
          label = place;
        }
      }
    }
    if (rank) hits.push({ company, district, label, rank });
  }
  return hits
    .sort(
      (a, b) =>
        b.rank - a.rank ||
        Number(b.company[metric]) - Number(a.company[metric]),
    )
    .slice(0, 7);
}
