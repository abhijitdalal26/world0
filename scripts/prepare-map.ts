import { readFileSync, writeFileSync } from "node:fs";
import { layout, mapPositions, type World } from "../src/layout";
import { campusPlan } from "../src/plots";

// Bake coordinates into the same snapshot as the companies, so a data
// refresh cannot leave the browser with a different version of the layout.
const path = "dist/world.json";
const world: World = JSON.parse(readFileSync(path, "utf8"));
const islands = layout(world.companies, "value", true);
world.mapLayout = {
  hintCount: Math.max(...islands.map(i => campusPlan(i).coords.length)),
  positions: mapPositions(islands),
};
writeFileSync(path, JSON.stringify(world));
