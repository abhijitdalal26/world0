import { areasFor } from "./campus";
import type { Company } from "./layout";

// Use stable IDs and names so reordering the product catalog preserves links.
export function readVisit(url: URL, companies: Company[]) {
  const id = url.searchParams.get("company");
  const company = companies.find((c) => c.id === id);
  const place = url.searchParams.get("place");
  return {
    company,
    expanded: !!company && !place && url.searchParams.get("view") === "profile",
    district: company && place ? areasFor(company).indexOf(place) : -1,
  };
}

export function visitLink(
  url: URL,
  company: Company | undefined,
  district: number,
  expanded = false,
) {
  const next = new URL(url);
  if (company) next.searchParams.set("company", company.id);
  else next.searchParams.delete("company");
  const place = company && areasFor(company)[district];
  if (place) next.searchParams.set("place", place);
  else next.searchParams.delete("place");
  if (company && expanded && !place) next.searchParams.set("view", "profile");
  else if (next.searchParams.get("view") === "profile")
    next.searchParams.delete("view");
  return next;
}

const surfPath = /\/surfing(?:\/index\.html|\/)?$/;

export function surfRoute(url: URL) {
  return url.searchParams.get("surf") ?? (surfPath.test(url.pathname) ? "" : null);
}

export function travelUrl(url: URL, riding: boolean) {
  const next = new URL(url);
  const root = next.pathname.replace(surfPath, "/").replace(/\/index\.html$/, "/");
  next.pathname = riding ? root + "surfing" : root;
  if (!riding || next.searchParams.get("surf") === "") next.searchParams.delete("surf");
  return next;
}

// Both map launchers use the same island neighborhood, even in immersive mode.
export function surfLink(companyId?: string | null): string {
  return "./surfing" + (companyId ? "?company=" + encodeURIComponent(companyId) : "");
}
