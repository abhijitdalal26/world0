import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { people, hosts, guestFor, guestPicks } from "../src/people";
import { teamFor } from "../src/team";
test("Profiles are sourced and mapped, with no retired reference entries", () => {
  const ids = new Set(
    JSON.parse(readFileSync("public/world.json", "utf8")).companies.map(
      (c: { id: string }) => c.id,
    ),
  );
  for (const id of Object.keys(people)) assert.ok(ids.has(id), id);
  for (const p of [...Object.values(people).flat(), ...hosts]) {
    assert.ok(
      ![
        "Steve Jobs",
        "Ratan Tata",
        "Charlie Munger",
        "Bill Gates",
        "Warren Buffett",
      ].includes(p.name),
    );
    assert.equal(new URL(p.source).protocol, "https:");
    assert.equal(
      readFileSync("public/" + p.photo + ".png").toString("ascii", 1, 4),
      "PNG",
    );
  }
  assert.equal(people.AMZN[0].name, "Andy Jassy");
  assert.equal(people["BRK-B"][0].name, "Greg Abel");
  assert.equal(people.SPOT.filter((p) => p.role === "Co-CEO").length, 2);
  assert.ok(!teamFor("GOOG").some((p) => p.name === "Jeff Dean"));
});

test("All guest rotations resolve and wrap without changing employee assignments", () => {
  const seen = new Set<string>();
  for (const [company, pool] of Object.entries(guestPicks)) {
    assert.ok(pool.length >= 2);
    for (const [index, name] of pool.entries()) {
      assert.equal(guestFor(company, index + 1)?.name, name);
      assert.ok(!teamFor(company).some((x) => x.name === name));
      seen.add(name);
    }
    assert.equal(guestFor(company, pool.length + 1)?.name, pool[0]);
  }
  assert.equal(seen.size, hosts.length);
});
