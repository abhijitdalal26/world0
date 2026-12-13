import type { Island } from "./layout";
export const isSpace = (id: string) => id === "SPCX" || id === "BLUEORIGIN";
export const cloudSide = (id: string) =>
  [
    "MSFT",
    "GOOG",
    "CRWV",
    "ORCL",
    "META",
    "IBM",
    "BIDU",
    "TCEHY",
    "AAPL",
  ].includes(id)
    ? -1
    : ["AMZN", "BABA"].includes(id)
      ? 1
      : 0;
export const isPlant = (i: Island) =>
  [
    "Industry",
    "Mobility",
    "Energy",
    "Retail",
    "Electronics",
    "Materials",
    "Transport",
  ].includes(i.company.sector) ||
  ["TSM", "INTC", "ASML"].includes(i.company.id);
