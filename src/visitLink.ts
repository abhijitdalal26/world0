import { areasFor } from "./campus";
import type { Company } from "./layout";

// Use stable IDs and names so reordering the product catalog preserves links.
export function readVisit(url: URL, companies: Company[]) {
  const id = url.searchParams.get("company");
  const company = companies.find((c) => c.id === id);
  const place = url.searchParams.get("place");
  return {
    company,
    district: company && place ? areasFor(company).indexOf(place) : -1,
  };
}

export function visitLink(
  url: URL,
  company: Company | undefined,
  district: number,
) {
  const next = new URL(url);
  if (company) next.searchParams.set("company", company.id);
  else next.searchParams.delete("company");
  const place = company && areasFor(company)[district];
  if (place) next.searchParams.set("place", place);
  else next.searchParams.delete("place");
  return next;
}
