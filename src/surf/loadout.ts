// Rider outfits are cosmetic; boards trade off different handling characteristics.
export const RIDERS = [
  {
    id: "ember",
    label: "Ember",
    jersey: 0xca5333,
    panel: 0x244752,
    suit: 0x122933,
    trim: 0xffc38b,
    skin: 0xa9674f,
    hair: 0x302327,
  },
  {
    id: "kelp",
    label: "Kelp",
    jersey: 0x237d62,
    panel: 0x185651,
    suit: 0x092e36,
    trim: 0xebd66e,
    skin: 0x78452f,
    hair: 0x211722,
  },
  {
    id: "glacier",
    label: "Glacier",
    jersey: 0xd9eeee,
    panel: 0x446683,
    suit: 0x1c304b,
    trim: 0xfa8051,
    skin: 0xd8a784,
    hair: 0x4d3e36,
  },
] as const;
/**
 * Relative to the all-round Compass, except landingWindow (radians).
 * Keep the core wave, input, scoring and collision rules shared by every kit.
 */
export type BoardHandling = Readonly<{
  paddle: number;
  drag: number;
  carve: number;
  response: number;
  lift: number;
  landingWindow: number;
}>;
type BoardPreset = {
  id: string;
  label: string;
  style: string;
  accent: string;
  description: string;
  strength: string;
  tradeoff: string;
  handling: BoardHandling;
};

export const BOARDS = [
  {
    id: "compass",
    accent: "#ff693f",
    label: "Compass Thruster",
    style: "All-rounder",
    description: "Predictable rail changes and a dependable pop.",
    strength: "Balanced speed, carving and landings",
    tradeoff: "No specialist advantage",
    handling: {
      paddle: 1,
      drag: 1,
      carve: 1,
      response: 1,
      lift: 1,
      landingWindow: 0.95,
    },
  },
  {
    id: "manta",
    accent: "#43e8bf",
    label: "Manta Fish",
    style: "Quick starter",
    description: "Picks up speed quickly and changes direction readily.",
    strength: "Strong paddle and nimble rails",
    tradeoff: "Lower hops and a tighter landing window",
    handling: {
      paddle: 1.15,
      drag: 1.03,
      carve: 1.1,
      response: 1.08,
      lift: 0.94,
      landingWindow: 0.9,
    },
  },
  {
    id: "aurora",
    accent: "#c995ff",
    label: "Aurora Pin",
    style: "Open-water cruiser",
    description: "Carries momentum between distant islands.",
    strength: "Low drag and sustained speed",
    tradeoff: "Wider turns and a tighter landing window",
    handling: {
      paddle: 0.96,
      drag: 0.87,
      carve: 0.88,
      response: 0.92,
      lift: 1,
      landingWindow: 0.87,
    },
  },
  {
    id: "daybreak",
    accent: "#ffb643",
    label: "Daybreak Mini-Mal",
    style: "Easy touring",
    description:
      "A steady ride with early paddle pickup and forgiving landings.",
    strength: "Widest safe landing angle",
    tradeoff: "Gentler carving and smaller hops",
    handling: {
      paddle: 1.08,
      drag: 1.04,
      carve: 0.88,
      response: 0.86,
      lift: 0.92,
      landingWindow: 1.1,
    },
  },
  {
    id: "vector",
    accent: "#d5f642",
    label: "Vector Asym Quad",
    style: "Trick specialist",
    description: "Quick rail engagement and extra pop for technical moves.",
    strength: "Tightest carving and strongest pop",
    tradeoff: "More drag and the tightest landing window",
    handling: {
      paddle: 0.94,
      drag: 1.08,
      carve: 1.24,
      response: 1.16,
      lift: 1.12,
      landingWindow: 0.86,
    },
  },
] as const satisfies readonly BoardPreset[];
// The original five remain available in both surf modes.
export const trophyBoard = {
  id: "abyss",
  label: "Abyss Crown",
  accent: "#ffc867",
  style: "Kraken trophy",
  description: "A split-tail board with quick turns and high lift.",
  strength: "Fast carving and high jumps",
  tradeoff: "A narrow landing window outside the guard.",
  handling: {
    paddle: 1.04,
    drag: 1,
    carve: 1.15,
    response: 1.08,
    lift: 1.1,
    landingWindow: 0.86,
  },
} as const satisfies BoardPreset;
export type BoardId = (typeof BOARDS)[number]["id"] | "abyss";
export const findRider = (id: string) =>
  RIDERS.find((r) => r.id === id) ?? RIDERS[0];
export const findBoard = (id: string) =>
  id === "abyss" ? trophyBoard : (BOARDS.find((b) => b.id === id) ?? BOARDS[0]);
