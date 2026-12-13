import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, type World } from "../src/layout";
import { passage } from "../src/shipping";
const data: World = JSON.parse(readFileSync("public/world.json", "utf8"));
for (const metric of ["revenue", "value", "people", "campus"] as const)
  test("Ships clear every coastline by " + metric, () => {
    const islands = layout(
      data.companies,
      metric === "campus" ? "value" : metric,
      metric === "campus",
    );
    for (const r of data.routes) {
      const a = islands.find((i) => i.company.id === r.from),
        b = islands.find((i) => i.company.id === r.to);
      if (!a || !b) continue;
      const lane = passage(a, b, islands);
      assert.ok(lane.length > 1);
      for (let k = 1; k < lane.length; k++) {
        const [x, z] = lane[k - 1],
          u = lane[k][0] - x,
          v = lane[k][1] - z;
        for (const i of islands) {
          const f = Math.min(
            1,
            Math.max(0, ((i.x - x) * u + (i.z - z) * v) / (u * u + v * v)),
          );
          assert.ok(
            Math.hypot(x + f * u - i.x, z + f * v - i.z) > i.outer,
            r.label + " crosses " + i.company.id,
          );
        }
      }
    }
  });
