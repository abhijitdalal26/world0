import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  combineReports,
  geographyInsight,
  historical,
  periods,
  revenueInsight,
  share,
  type RevenueArchive,
} from "../src/revenue";

const data: RevenueArchive = JSON.parse(
  readFileSync("public/segments.json", "utf8"),
);
const international: RevenueArchive = JSON.parse(
  readFileSync("public/international.json", "utf8"),
);
test("regional insights distinguish geography and stale fiscal periods", () => {
  const report: RevenueArchive["companies"][string] = {
    url: "source",
    years: {
      "2025-12-31": {
        total: 100,
        currency: "USD",
        regions: [
          ["US", 65],
          ["Europe", 35],
        ],
      },
    },
  };
  assert.match(
    geographyInsight(report)!.answer,
    /United States accounted for 65%/,
  );
  assert.equal(historical("2025-12-31", Date.parse("2026-12-16")), false);
  assert.equal(historical("2024-12-31", Date.parse("2026-12-16")), true);
});
test("International reports have verifiable sources, dates and totals", () => {
  const combined = combineReports(data, international);
  for (const [id, report] of Object.entries(international.companies)) {
    const host = new URL(report.url).hostname;
    assert.ok(
      [
        "filings.xbrl.org",
        "disclosure2dl.edinet-fsa.go.jp",
        "dart.fss.or.kr",
      ].includes(host),
    );
    assert.ok(periods(combined.companies[id])[0] >= periods(report)[0]);
    for (const [end, year] of Object.entries(report.years)) {
      assert.ok(Number.isFinite(Date.parse(end)));
      assert.ok(year.business || year.regions);
      for (const rows of [year.business, year.regions]) {
        if (!rows) continue;
        assert.ok(
          rows.length >= 2 &&
            rows.every(
              ([n, v]) => n && !/weeks ended|million[s]? d/i.test(n) && v > 0,
            ),
          id,
        );
        assert.ok(
          Math.abs(rows.reduce((a, b) => a + b[1], 0) / year.total - 1) <=
            0.001001,
          id,
        );
      }
    }
  }
  assert.ok(combineReports(undefined, international).companies["AIR.PA"]);
});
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
