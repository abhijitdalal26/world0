import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { overview } from "../src/overview";
import type { World } from "../src/layout";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("Every company has a compact intro, distinct detail and a reference", () => {
  for (const company of companies) {
    const [intro, details] = overview(company);
    assert.ok(intro.length < 135 && details.length > 15, company.id);
    assert.notEqual(intro, details);
    assert.doesNotMatch(intro + details, /undefined|null|NaN/);
    assert.match(company.productSource!, /^https:\/\//);
  }
});
test("A catalog overview adapts to missing headcount and refreshed examples", () => {
  const c = {
    ...companies[0],
    id: "EXAMPLE",
    blurb: undefined,
    about: "IT consulting",
    people: null,
    products: ["Software support"],
  };
  const [intro, details] = overview(c);
  assert.match(intro, /IT consulting/);
  assert.match(details, /Software support/);
  assert.doesNotMatch(details, /employees/);
});
