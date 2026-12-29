import { readFileSync, writeFileSync } from "node:fs";
import { layout, mapPositions, type World } from "../src/layout";

// Intentional atlas release: financial refreshes must not move the authored
// surf courses, northern skyline, or island approaches. Run geometry tests
// after repinning, adjusting authored routes as needed before publishing.
const path = process.argv[2] ?? "public/world.json";
const world: World = JSON.parse(readFileSync(path, "utf8"));
const positions = mapPositions(layout(world.companies, "value", true));
const data = `{"fetched":${JSON.stringify(world.fetched)},"positions":[\n${positions.map(p => JSON.stringify(p)).join(",\n")}\n]}\n`;
writeFileSync("src/atlas-layout.json", data);
console.log(`Pinned ${positions.length} island geometries from ${world.fetched}`);
