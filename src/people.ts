import studioPeople from "./studioPeople.json";
import roster from "./leadership.json";
export type Person = {
  name: string;
  role: string;
  photo: string;
  source: string;
  x?: string;
};
export const people: Record<string, Person[]> = roster.people;
export const hosts: Person[] = roster.hosts;
export const pilotEnabled =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).get("studio") === "5";
const studioPhotos = new Set(studioPeople.map((slug) => "portraits/" + slug));
export function figureFor(person: Person) {
  const folder =
    studioPhotos.has(person.photo) &&
    !(pilotEnabled && person.photo === "portraits/elon-musk")
      ? "figures/studio/"
      : "figures/";
  return "./" + person.photo.replace("portraits/", folder) + ".png";
}

// Editorial picks, never employee assignments. A new session restarts the rotation.
export const guestPicks: Record<string, string[]> = {
  OPENAI: ["Lex Fridman", "Dwarkesh Patel", "Kara Swisher"],
  ANT: ["Dwarkesh Patel", "Lex Fridman", "Casey Newton"],
  SPCX: ["Lex Fridman", "Jason Calacanis"],
  TSLA: ["Marques Brownlee", "Lex Fridman", "Arun Maini"],
  NVDA: ["Linus Sebastian", "Dwarkesh Patel", "Marques Brownlee"],
  GOOG: ["Casey Newton", "Nilay Patel", "Marques Brownlee"],
  AAPL: ["Justine Ezarik", "Marques Brownlee", "Arun Maini", "Nilay Patel"],
  MSFT: ["Nilay Patel", "Linus Sebastian", "Casey Newton"],
  META: ["Kara Swisher", "Lex Fridman", "Casey Newton"],
  AMZN: ["Guy Raz", "Tim Ferriss", "Kara Swisher"],
  ABNB: ["Guy Raz", "Steven Bartlett", "Tim Ferriss"],
  SPOT: ["Steven Bartlett", "Tim Ferriss", "Guy Raz"],
  UBER: ["Jason Calacanis", "Kara Swisher"],
  NFLX: ["Guy Raz", "Nilay Patel"],
  "RELIANCE.NS": ["Nikhil Kamath", "Gaurav Chaudhary"],
  INFY: ["Nikhil Kamath", "Guy Raz"],
  "TCS.NS": ["Nikhil Kamath", "Tim Ferriss"],
  XIACF: ["Gaurav Chaudhary", "Arun Maini", "Marques Brownlee"],
  AMD: ["Linus Sebastian", "Arun Maini"],
  SHOP: ["Tim Ferriss", "Jason Calacanis", "Steven Bartlett"],
  ADBE: ["Justine Ezarik", "Marques Brownlee"],
  "005930.KS": ["Arun Maini", "Marques Brownlee", "Gaurav Chaudhary"],
  CRM: ["Jason Calacanis", "Steven Bartlett"],
};
export function guestFor(company: string, visit: number) {
  const pool = guestPicks[company];
  if (!pool?.length) return undefined;
  const pick = pool[Math.max(0, visit - 1) % pool.length];
  return hosts.find((person) => person.name === pick);
}
