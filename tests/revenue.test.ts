import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  periods,
  revenueInsight,
  share,
  type RevenueArchive,
} from "../src/revenue";

const data: RevenueArchive = JSON.parse(
  readFileSync("public/segments.json", "utf8"),
);
test("Revenue archive contains balanced independent annual views", () => {
  for (const [ticker, report] of Object.entries(data.companies)) {
    assert.match(
      report.url,
      /^https:\/\/www\.sec\.gov\/Archives\/edgar\/data\//,
    );
    assert.ok(
      periods(report).length >= 1 && periods(report).length <= 3,
      ticker,
    );
    for (const [date, year] of Object.entries(report.years)) {
      assert.ok(Number.isFinite(Date.parse(date)), ticker);
      assert.ok(year.total > 0 && (year.business || year.regions), ticker);
      assert.match(year.currency, /^[A-Z]{3}$/);
      for (const rows of [year.business, year.regions]) {
        if (!rows) continue;
        assert.ok(
          rows.length >= 2 &&
            new Set(rows.map((r) => r[0])).size === rows.length,
          ticker,
        );
        assert.ok(
          rows.every(
            ([label, n], i) => label && n > 0 && (!i || n <= rows[i - 1][1]),
          ),
          ticker,
        );
        assert.ok(
          Math.abs(
            rows.reduce((sum, row) => sum + row[1], 0) / year.total - 1,
          ) <= 0.001001,
          ticker,
        );
      }
    }
  }
});
test("Sidebar uses only the latest business view and avoids implying missing data", () => {
  const sample = {
    url: "",
    years: {
      "2023-12-31": {
        currency: "USD",
        total: 20,
        business: [["Games", 20] as [string, number]],
      },
      "2024-12-31": {
        currency: "USD",
        total: 30,
        regions: [["US", 30] as [string, number]],
      },
    },
  };
  assert.equal(revenueInsight(sample), undefined);
  assert.equal(revenueInsight(undefined), undefined);
  assert.equal(share(1, 3), "33.3%");
  assert.equal(share(1, 9999), "<0.1%");
});
