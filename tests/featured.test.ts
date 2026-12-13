import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Group } from "three";
import type { World } from "../src/layout";
import { category } from "../src/exhibit";
import { carPaint } from "../src/vehicles";
import { crew, stations } from "../src/crew";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("Product silhouettes and paint are selected before sector fallbacks", () => {
  const tesla = companies.find((c) => c.id === "TSLA")!;
  for (const label of ["Model 3", "Model S", "Model X", "Model Y"]) {
    assert.equal(carPaint("TSLA", label, "red"), "#fafcff");
    assert.equal(category(tesla, label), "Vehicle");
  }
  for (const label of ["Cybercab", "Robotaxi"])
    assert.equal(carPaint("TSLA", label, "red"), "#bdcbd4");
  assert.equal(category(tesla, "Cybercab"), "Vehicle");
  assert.equal(category(tesla, "Robotaxi"), "Test circuit");
  assert.equal(category(tesla, "Megapack"), "Grid battery");
  assert.equal(category(tesla, "Semi"), "Truck");
  assert.equal(
    category(
      companies.find((c) => c.id === "NVDA")!,
      "GeForce RTX",
    ),
    "Graphics card",
  );
});
test("Crew patrols move with finite joint transforms", () => {
  for (const id of Object.keys(stations)) {
    const parent = new Group();
    const tick = crew(parent, id)!;
    tick(0);
    const start = parent.children[0].position.clone();
    tick(3);
    assert.ok(start.distanceTo(parent.children[0].position) > 0);
    parent.updateMatrixWorld();
    parent.traverse((part) =>
      assert.ok(part.matrixWorld.elements.every(Number.isFinite)),
    );
  }
});

test("Each company has a direct website hostname", () => {
  for (const c of companies) {
    assert.match(c.domain, /^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i, c.id);
    assert.equal(new URL("https://" + c.domain).hostname, c.domain);
  }
});
