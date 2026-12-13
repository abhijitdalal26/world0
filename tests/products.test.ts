import { highlights } from "../src/featured";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { layout, type World } from "../src/layout";
import { areasFor, describe } from "../src/campus";
import { category, exhibit } from "../src/exhibit";
import { phase } from "../src/lighting";
import { orbitScale } from "../src/orbit";
import { destinations } from "../src/search";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("All catalog entries reachable with finite exhibit geometry", () => {
  const checked = new Set<string>();
  for (const island of layout(companies, "value", true)) {
    const c = island.company,
      names = areasFor(c);
    for (const name of c.products!) {
      const j = names.findIndex((n) => n.toLowerCase() === name.toLowerCase());
      assert.ok(j >= 0, c.id + " " + name);
      assert.ok(describe(c, j));
      const type = category(c, name);
      if (j < 4 || checked.has(type)) continue;
      const room = exhibit(island, j);
      room.update(3);
      room.g.updateMatrixWorld();
      room.g.traverse((o) =>
        assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
      );
      checked.add(type);
    }
  }
  assert.ok(checked.size >= 20);
});
test("catalog has no fixed length", () => {
  const c = {
    ...companies[0],
    products: Array.from({ length: 250 }, (_, j) => "Demo family " + j),
  };
  assert.ok(areasFor(c).includes("Demo family 249"));
  assert.equal(
    destinations([c], "Demo family 249", "value")[0].label,
    "Demo family 249",
  );
});
test("hardware and software destinations across sectors", () => {
  for (const [q, id, kind] of [
    ["Powerwall", "TSLA", "Home battery"],
    ["Windows", "MSFT", "Software"],
    ["Galaxy S", "005930.KS", "Phone"],
    ["Ryzen", "AMD", "Chip"],
    ["iPad", "AAPL", "Tablet"],
    ["ChatGPT Enterprise", "OPENAI", "Software"],
    ["Solar Roof", "TSLA", "Solar"],
  ]) {
    const hit = destinations(companies, q, "value")[0];
    assert.equal(hit.company.id, id, q);
    assert.equal(category(hit.company, q), kind, q);
  }
});
test("daylight, sunset, night, sunrise and return to noon", () => {
  assert.equal(phase("Day", 600), 0);
  for (const [t, n] of [
    [0, 0],
    [300, 1],
    [600, 2],
    [900, 1],
    [1200, 0],
  ])
    assert.ok(Math.abs(phase("Auto", t) - n) < 0.0001);
});
test("satellite hidden at low altitude and during inspections", () => {
  assert.equal(orbitScale(115, false), 0);
  assert.equal(orbitScale(200, true), 0);
  assert.equal(orbitScale(200, false), 1);
});

test("Solar sites are searchable and preserve displaced districts", () => {
  const hits = destinations(companies, "solar farm", "value");
  assert.deepEqual(hits.map((h) => h.company.id).sort(), [
    "601669.SS",
    "ENEL.MI",
    "IBE.MC",
    "NEE",
    "TTE",
  ]);
  for (const { company, district, label } of hits) {
    assert.equal(district, 0);
    assert.equal(category(company, label), "Solar farm");
    assert.match(describe(company, district), /illustrative/);
    for (const old of company.divisions)
      assert.ok(areasFor(company).includes(old));
    const island = layout([company], "value", true)[0];
    const room = exhibit(island, district);
    room.update(1);
    const mesh = room.g.children[1] as import("three").Mesh;
    const xyz = mesh.geometry.attributes.position;
    assert.ok(xyz.count > 1000 && xyz.array.every(Number.isFinite));
    if (company.id === "601669.SS")
      assert.match(describe(company, district), /owner, Celsia/);
  }
  assert.equal(
    category(
      companies.find((c) => c.id === "TSLA")!,
      "Solar Roof",
    ),
    "Solar",
  );
});

test("Wind generators and suppliers have distinct, moving exhibits", () => {
  const ids = ["EQNR", "IBE.MC", "NEE", "GEV", "ENR.F"];
  const hits = destinations(companies, "wind farm", "value");
  assert.deepEqual(hits.map((h) => h.company.id).sort(), ids.slice(0, 3));
  for (const island of layout(companies, "value", true).filter((i) =>
    ids.includes(i.company.id),
  )) {
    const c = island.company,
      j = areasFor(c).findIndex((p) => /\bwind\b/i.test(p));
    assert.ok(j >= 4, c.id);
    const room = exhibit(island, j);
    room.update(0);
    const rotors = room.g.getObjectsByProperty("name", "Wind rotor");
    assert.equal(rotors.length, ids.indexOf(c.id) < 3 ? 3 : 1);
    const angle = rotors[0].rotation.z;
    room.update(1);
    assert.ok(rotors[0].rotation.z < angle);
    assert.ok(!describe(c, j).includes("product category"));
  }
  assert.equal(
    category(
      companies.find((c) => c.id === "MSFT")!,
      "Windows",
    ),
    "Software",
  );
});

test("ASML tools open distinct sourced exhibits", () => {
  const c = companies.find((c) => c.id === "ASML")!;
  for (const name of c.products!) {
    const hit = destinations(companies, name, "value")[0];
    assert.equal(hit.company.id, c.id);
    assert.equal(hit.label, name);
    assert.ok(
      highlights[name][1].startsWith("https://www.asml.com/en/products"),
    );
    assert.equal(describe(c, hit.district), highlights[name][0]);
  }
  assert.equal(category(c, "YieldStar 500"), "Wafer inspection");
  assert.equal(category(c, "TWINSCAN NXE:3800E"), "Lithography");
  assert.equal(category(c, "Computational lithography"), "Software");
});
