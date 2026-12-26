// Cosmetic presets only: the entire rack uses the same arcade handling.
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
export const BOARDS = [
  { id: "compass", label: "Compass Thruster" },
  { id: "manta", label: "Manta Fish" },
  { id: "aurora", label: "Aurora Pin" },
  { id: "daybreak", label: "Daybreak Mini-Mal" },
  { id: "vector", label: "Vector Asym Quad" },
] as const;
export type BoardId = (typeof BOARDS)[number]["id"];
export const findRider = (id: string) =>
  RIDERS.find((r) => r.id === id) ?? RIDERS[0];
export const findBoard = (id: string) =>
  BOARDS.find((b) => b.id === id) ?? BOARDS[0];
