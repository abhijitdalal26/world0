import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import type { World } from "../src/layout";
import { benchmarks, revenuePerEmployee } from "../src/benchmarks";
import { summary } from "../src/profile";
const { companies }: World = JSON.parse(
  readFileSync("public/world.json", "utf8"),
);
test("market ranks include only public listings and the sector comparison uses island peers", () => {
  for (const c of companies) {
    const result = benchmarks(c, companies);
    if (c.private) {
      assert.equal(result, undefined);
      assert.equal(c.ranking, undefined);
      continue;
    }
    const rank = c.ranking!;
    assert.ok(rank.globalRank > 0 && rank.globalRank <= rank.globalCount, c.id);
    assert.ok(
      rank.countryRank > 0 && rank.countryRank <= rank.countryCount,
      c.id,
    );
    const peers = companies.filter((p) => p.sector === c.sector && !p.private);
    assert.equal(
      result!.sectorRank,
      1 + peers.filter((p) => p.value > c.value).length,
    );
    assert.equal(result!.sectorCount, peers.length);
    assert.ok(
      result!.nearby.every(
        ({ peer }) => peer.id !== c.id && peer.sector === c.sector,
      ),
    );
  }
});
test("revenue per employee handles missing data and even or sparse sector medians", () => {
  const c = companies[0];
  const peers = [5, 3, 1, 2, 6, 4].map((n) => ({
    ...c,
    id: String(n),
    revenue: 100 * n,
    people: 2,
    value: n,
  }));
  assert.equal(revenuePerEmployee(peers[0]), 250);
  assert.equal(benchmarks(peers[0], peers)?.median, 175);
  assert.equal(benchmarks(peers[0], peers.slice(0, 4))?.median, undefined);
  assert.equal(revenuePerEmployee({ ...c, people: 0 }), undefined);
  assert.equal(revenuePerEmployee({ ...c, revenue: null }), undefined);
});
test("the introduction gives concrete examples and avoids vague or incorrect descriptions", () => {
  const copy = (id: string) => summary(companies.find((c) => c.id === id)!);
  assert.match(copy("005930.KS"), /chips/);
  assert.match(copy("6178.T"), /mail/);
  assert.doesNotMatch(copy("6178.T"), /freight/);
  assert.match(copy("GOOG"), /YouTube/);
  for (const company of companies) {
    const text = summary(company);
    assert.doesNotMatch(
      text,
      /focuses on|undefined|\bnull\b|headquartered in/i,
    );
    assert.ok(text.length > 48 && text.length < 380, company.id);
  }
});
