import test from "node:test";
import assert from "node:assert/strict";
import { createDiscoveryRoute } from "../src/surf/discovery";

const company = (id: string, sector = "Tech") => ({
  id,
  name: "Company " + id,
  country: "Example country",
  sector,
  about: "Industrial design",
  products: ["Example widget"],
});
const island = (id: string, x: number, z = 0) => ({
  id,
  x,
  z,
  dockZ: z + 5,
  r: 1,
});

test("short route prefers sector variety within a local reach and never includes the start", () => {
  const companies = [
    company("A"),
    company("B"),
    company("C", "Retail"),
    company("D", "Retail"),
    company("E", "Energy"),
  ];
  const coast = [
    island("A", 0),
    island("B", 20),
    island("C", 24),
    island("D", 34),
    island("E", 3000),
  ];
  const route = createDiscoveryRoute(companies, coast, "A");
  assert.deepEqual(
    route.map((s) => s.id),
    ["C", "B", "D"],
  );
  assert.equal(route[0].z, coast[2].dockZ);
  assert.equal(route[0].name, "Company C");
  assert.equal(route[0].fact, "Industrial design · Example: Example widget");
  assert.deepEqual(
    createDiscoveryRoute(companies, [...coast].reverse(), "A"),
    route,
  );
});

test("compares actual approaches rather than recommending a shortcut through land", () => {
  const companies = [company("A"), company("B"), company("C")];
  const coast = [
    island("A", 0),
    island("B", 20),
    island("C", -23),
    { ...island("REEF", 10, 5), r: 4 },
  ];
  assert.equal(createDiscoveryRoute(companies, coast, "A")[0].id, "C");
});

test("only navigable, mapped ports qualify; duplicate, buried or absent candidates aren't invented", () => {
  const companies = [company("A"), company("B"), company("C")];
  const coast = [
    island("A", 0),
    island("B", 12),
    island("B", 12),
    island("C", 52),
    island("unmapped", 53, 5),
    island("bad", Infinity),
  ];
  const only = createDiscoveryRoute(companies, coast, "A");
  assert.deepEqual(
    only.map((s) => s.id),
    ["B"],
  );
  assert.deepEqual(createDiscoveryRoute(companies, coast, "missing"), []);
  assert.deepEqual(createDiscoveryRoute(companies, [coast[0]], "A"), []);
});

test("uses actual dock coordinates and only snapshot-backed facts when products are missing", () => {
  const companies = [
    company("A"),
    { ...company("B"), products: [], about: "" },
  ];
  const stops = createDiscoveryRoute(
    companies,
    [island("A", 0), { ...island("B", 12), dockX: 14 }],
    "A",
  );
  assert.deepEqual(stops, [
    {
      id: "B",
      name: "Company B",
      sector: "Tech",
      country: "Example country",
      x: 14,
      z: 5,
      fact: "Tech · Example country",
    },
  ]);
});
