import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { mapIslands, mapPositions, type World } from "../src/layout";
import { campusPlan } from "../src/plots";

// Bake the pinned atlas into the financial snapshot. A refresh must not
// move fixed surf landmarks or change collision geometry.
const path = "dist/world.json";
const world: World = JSON.parse(readFileSync(path, "utf8"));
const islands = mapIslands(world);
world.mapLayout = {
  hintCount: Math.max(...islands.map(i => campusPlan(i).coords.length)),
  positions: mapPositions(islands),
};
writeFileSync(path, JSON.stringify(world));

// GitHub Pages serves directory indexes without an SPA rewrite. Share the
// built entry and resolve its preloads, bundles and data from the map root.
const surfPage = readFileSync("dist/index.html", "utf8")
  .replace("<head>", '<head>\n    <base data-surf href="../" />')
  .replace(/<title>.*?<\/title>/, "<title>World Zero Surf</title>")
  .replace(/<meta name="description"[^>]*>/,
    '<meta name="description" content="Surf between islands, dive into the reef and take on the Red Kraken. Play World Zero Surf in your browser." />');
for (const route of ["surf", "surfing"]) {
  mkdirSync("dist/" + route, { recursive: true });
  writeFileSync("dist/" + route + "/index.html", surfPage);
}
