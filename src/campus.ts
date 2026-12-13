import { facilities, facilityNote } from "./facilities";
import { windSite } from "./wind";
import { solarDistrict, solarSites } from "./solar";
import { highlights } from "./featured";
import type { Company } from "./layout";

// Short labels for the zoomed map. Other islands use their reported divisions.
export const groupNames: Record<string, string[]> = {
  GOOG: ["Google", "YouTube", "Waymo"],
  MSFT: ["LinkedIn", "GitHub", "Xbox"],
  AMZN: ["AWS", "Twitch", "Whole Foods"],
  META: ["Facebook", "WhatsApp", "Instagram"],
  WMT: ["Walmart", "Sam’s Club", "Flipkart"],
};
// Illustrative land use. The map makes no claim about surveyed real estate.
export function intensity(c: Company) {
  if (["SPCX", "BLUEORIGIN"].includes(c.id)) return 2.5;
  if (
    ["CRWV", "TSM", "INTC", "005930.KS", "ASML"].includes(c.id) ||
    [
      "Aerospace",
      "Energy",
      "Industry",
      "Materials",
      "Agriculture",
      "Mobility",
      "Utilities",
      "Infrastructure",
    ].includes(c.sector)
  )
    return 1.8;
  if (
    ["AMZN", "MSFT", "GOOG", "ORCL", "META", "AAPL", "NVDA"].includes(c.id) ||
    [
      "Transport",
      "Retail",
      "Chips",
      "Electronics",
      "Pharma",
      "Health",
    ].includes(c.sector)
  )
    return 1.3;
  return 1;
}
// Diminishing returns keep long catalogs of related models from dominating.
// Aliases are search terms, so they do not earn additional space.
export function breadth(c: Company) {
  const distinct = new Set(
    [...c.divisions, ...(c.products ?? []), ...facilities(c.id)]
      .map((name) => name.trim().toLowerCase())
      .filter(Boolean),
  );
  return 1 + 0.12 * Math.log2(1 + distinct.size);
}
export function campusUnits(c: Company) {
  // Compress outliers while keeping differences legible in the default map.
  const score = (ratio: number) => ratio ** 0.8;
  const value = score(c.value / 1e12);
  return (
    intensity(c) *
    breadth(c) *
    (0.6 * value +
      0.25 * (c.people ? score(c.people / 180000) : value) +
      0.15 * (c.revenue ? score(c.revenue / 3e11) : value))
  );
}
type Site = {
  name: string;
  summary: string;
  url?: string;
  areas?: string[];
  notes?: string[];
};
const sites: Record<string, Site> = {
  KEP: {
    name: "Headquarters",
    summary:
      "This illustrative grid campus brings together electricity distribution, operations and field support.",
    notes: [
      "The substation connects transmission lines to local distribution. Transformers step the voltage down before electricity reaches customers.",
      "The control room illustrates how operators monitor the grid and coordinate a response to outages.",
      "At the maintenance depot, field crews prepare vehicles and equipment for inspections and repairs on the distribution network.",
    ],
  },
  CRM: {
    name: "Salesforce Tower",
    summary:
      "The curved glass tower and its illuminated crown represent the San Francisco headquarters.",
  },
  "BMW.DE": {
    name: "Four Cylinders",
    summary:
      "BMW’s Munich headquarters groups four round towers like the cylinders of an engine. The island brings the offices and a miniature assembly line together.",
    url: "https://www.bmwgroup.com/en/general/approach-headquarters.html",
  },
  TSLA: {
    name: "Gigafactory Texas",
    summary:
      "Tesla lists its Austin factory as its headquarters. The long production hall and rows of rooftop panels distinguish this site from an office campus.",
    url: "https://www.tesla.com/contact",
    notes: [
      "Watch parts move through the assembly workplace. Vehicle production brings together body, battery and interior components.",
      "Megapack systems store energy for electricity grids.",
      "The charging team develops equipment and software for the Supercharger network.",
    ],
  },
  JPM: {
    name: "270 Park Avenue",
    summary:
      "The stepped tower with bronze trim represents JPMorganChase’s global headquarters in New York City.",
    url: "https://www.jpmorganchase.com/newsroom/press-releases/2025/grand-opening-270-park",
  },
  INFY: {
    name: "Mysuru campus",
    summary:
      "This landmark represents the training campus in Mysuru. New recruits develop software and professional skills here.",
    url: "https://www.infosys.com/about/esg/social/employee-wellbeing/get-set-go-foundation-program.html",
  },
  TCEHY: {
    name: "Seafront Towers",
    summary:
      "The twin office towers in Shenzhen are connected by sky bridges. The island brings Tencent’s communications, gaming and cloud teams together.",
    url: "https://eciffo.org/companies/tencent/",
  },
  BLUEORIGIN: {
    name: "Flight campus",
    summary:
      "The island groups launch operations and manufacturing in a single stylized campus. The launch sequence is illustrative.",
    areas: ["New Glenn", "New Shepard", "Launch pad"],
    notes: [
      "This workplace represents manufacturing for orbital flights.",
      "This team develops a reusable vehicle for suborbital missions.",
      "Start a demonstration to see the countdown, liftoff and return to a ready pad.",
    ],
  },
  CRWV: {
    name: "Cloud HQ",
    summary:
      "CoreWeave operates cloud infrastructure for customers including OpenAI. Its server halls represent computing available across multiple locations.",
    url: "https://www.coreweave.com/news/coreweave-announces-agreement-with-openai-to-deliver-ai-infrastructure",
    notes: [
      "GPU clusters support model training and inference. Follow the OpenAI connection to see one customer.",
      "Storage systems hold training data and intermediate model checkpoints.",
      "High-speed networks let servers exchange data during large workloads.",
    ],
  },
  SPCX: {
    name: "Starbase",
    summary:
      "The Texas campus brings launch operations and vehicle production together. The map separates the pad from the assembly halls and satellite team.",
    url: "https://www.spacex.com/launches/starship-flight-1",
    areas: ["Assembly hall", "Starlink", "Launch pad"],
    notes: [
      "Tall bays give production teams room to assemble and inspect large flight hardware indoors.",
      "Satellite engineers work on the spacecraft and ground hardware behind the broadband network.",
      "Watch Super Heavy and Starship separate, return and meet the tower arms. This imagined reuse cycle compresses distance and time. It is an illustration, not a live flight or operational schedule.",
    ],
  },
  AAPL: {
    name: "Apple Park",
    summary:
      "In Cupertino, the ring encloses a planted courtyard. The island pairs that landmark with hardware design studios and software teams.",
    url: "https://www.apple.com/newsroom/2017/02/apple-park-opens-to-employees-in-april/",
    areas: ["iPhone lab", "Mac hardware", "Services"],
    notes: [
      "Hardware and software teams prototype devices and test how cameras, displays and iOS work together.",
      "Engineers evaluate computer designs, from silicon and cooling to the enclosure. This studio represents design work, not a supplier’s assembly plant.",
      "Software teams develop the services that connect devices, including cloud storage, media and the App Store.",
    ],
  },
  NVDA: {
    name: "Santa Clara HQ",
    summary:
      "Endeavor and Voyager inspired these two low triangular buildings. The campus houses chip design and software teams. Fabrication is represented separately on supplier islands.",
    url: "https://www.gensler.com/projects/nvidia",
    areas: ["AI systems", "GeForce", "DRIVE"],
    notes: [
      "Teams design accelerators and networking for large computing clusters. This is a systems lab, not a customer’s data center.",
      "Graphics engineers work on rendering, graphics processors and drivers for games and creative tools.",
      "Engineers develop computing platforms and simulation software for vehicles.",
    ],
  },
  GOOG: {
    name: "Bay View",
    summary:
      "Google’s Mountain View campus inspired the repeating canopy roof. The adjacent computing hall represents Google Cloud infrastructure elsewhere.",
    url: "https://blog.google/company-news/inside-google/life-at-google/bay-view-campus-grand-opening/",
    areas: ["Cloud", "YouTube", "Waymo"],
    notes: [
      "Google Cloud operates infrastructure used by other companies, including Anthropic. Follow the supply link to see that relationship.",
      "Video teams work on playback, discovery, creator tools and advertising.",
      "Waymo develops autonomous driving technology and ride services.",
    ],
  },
  META: {
    name: "Menlo Park",
    summary:
      "MPK 21 inspired the long planted roof and walking paths above the offices.",
    url: "https://about.fb.com/news/2018/09/expanding-our-home-in-menlo-park/",
  },
  MSFT: {
    name: "Redmond HQ",
    summary:
      "The low campus represents Microsoft’s engineering offices. Azure facilities on the island represent cloud operations across multiple locations.",
  },
  AMZN: {
    name: "The Spheres",
    summary:
      "Seattle’s glass domes represent Amazon’s offices. Warehouses and AWS computing facilities represent operations in other locations.",
    areas: ["Stores", "AWS", "Whole Foods"],
    notes: [
      "Retail teams coordinate inventory, orders and fulfillment.",
      "AWS operates the compute infrastructure. Project Rainier brings AWS Trainium chips together for Anthropic’s model training.",
      "The grocery business connects stores to suppliers, distribution and delivery.",
    ],
  },
  ANT: {
    name: "Research HQ",
    summary:
      "Anthropic develops Claude. Its use of AWS Trainium is represented on Amazon’s island, with a supply link to this research campus.",
    url: "https://press.aboutamazon.com/2024/12/aws-trainium2-instances-now-generally-available",
    notes: [
      "Teams evaluate the quality and safety of Claude’s responses.",
      "Engineers build tools that help developers read, edit and test software.",
      "Researchers study model behavior, interpretability and training methods.",
    ],
  },
  OPENAI: {
    name: "Research HQ",
    summary:
      "Cloud partners operate the infrastructure for hosted inference. The island shows OpenAI’s own design work. Joint infrastructure projects are not counted as wholly owned data centers.",
    url: "https://cdn.openai.com/pdf/inference-energy-and-water-use.pdf",
    areas: ["ChatGPT", "Codex", "Chip design"],
    notes: [
      "Product teams build conversational tools for text, images and voice.",
      "Coding teams develop agents that can work with software projects.",
      "OpenAI and Broadcom collaborate on accelerators for model inference. Design work is distinct from chip fabrication and hosting.",
    ],
  },
};
export const siteFor = (c: Company): Site =>
  sites[c.id] ?? {
    name: "Headquarters",
    summary:
      c.name +
      " coordinates its work across " +
      c.divisions.join(", ") +
      ". This campus is a symbolic grouping of activities.",
  };
// Three map anchors plus the landmark stay stable across data refreshes.
// Extra places get individual addresses along the campus streets.
const cache = new WeakMap<Company, string[]>();
export function areasFor(c: Company) {
  const existing = cache.get(c);
  if (existing) return existing;
  const primary = siteFor(c).areas ?? c.divisions;
  const places = [...primary.slice(0, 3), siteFor(c).name];
  if (solarSites[c.id]) places[0] = solarSites[c.id].label;
  const seen = new Set(places.map((s) => s.toLowerCase()));
  for (const label of [
    ...facilities(c.id),
    ...primary.slice(3),
    ...(c.products ?? []),
    ...c.divisions,
    ...(c.aliases ?? []),
  ]) {
    if (
      !label ||
      seen.has(label.toLowerCase()) ||
      label.toLowerCase() === c.name.toLowerCase()
    )
      continue;
    places.push(label);
    seen.add(label.toLowerCase());
  }
  cache.set(c, places);
  return places;
}
// Reuse the canonical place names, including when a product and brand coincide.
export function groupPlaces(c: Company) {
  const labels = new Set(
    [...(c.aliases ?? []), ...c.divisions].map((label) => label.toLowerCase()),
  );
  return areasFor(c).flatMap((name, index) =>
    labels.has(name.toLowerCase()) ? [{ name, index }] : [],
  );
}

const detail: Record<string, string> = {
  xAI: "The AI team behind Grok develops models and tools for conversation, research and coding.",
  Grok: "Grok is an AI assistant developed by xAI. Its tools include conversational search and help with code.",
  Powerwall:
    "A home battery stores electricity for later use, including backup power during outages.",
  "Powerwall 3":
    "This generation combines home energy storage and a solar inverter in one unit.",
  "Solar Roof":
    "Electricity-generating tiles integrate solar power into the roof surface.",
  "Solar Panels":
    "Photovoltaic panels turn sunlight into electricity for a home or battery.",
  Optimus:
    "A humanoid robotics development project. The model represents the concept.",
  Cybercab:
    "A purpose-built autonomous vehicle project. Inclusion does not imply commercial availability.",
  CUDA: "A programming platform for running parallel workloads on NVIDIA GPUs.",
  "Amazon S3": "Object storage for files, backups and application data in AWS.",
  "Amazon EC2": "Virtual computing instances that customers rent from AWS.",
  "Apple Vision Pro":
    "A headset that places apps and media in the space around the wearer.",
  Windows: "Microsoft’s desktop operating system for PCs.",
};
export const describe = (c: Company, j: number) =>
  solarDistrict(c.id, j)
    ? solarSites[c.id].note + " The layout and panel count are illustrative."
    : j === 3
      ? siteFor(c).summary
      : (siteFor(c).notes?.[j] ??
        facilityNote(c.id, areasFor(c)[j]) ??
        windSite(c.id, areasFor(c)[j])?.note ??
        highlights[areasFor(c)[j]]?.[0] ??
        detail[areasFor(c)[j]] ??
        (j >= 4
          ? "This model illustrates the product category. The catalog includes brands, services and projects at different stages."
          : c.about + ". This is an illustrative workplace."));
