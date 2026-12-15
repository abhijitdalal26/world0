import json
import unittest
from scripts.history import parse
from scripts.filings import latest_report


class AnnualTest(unittest.TestCase):
    def test_legacy_revenue_excludes_ttm(self):
        page = ('<div class="company-code">M&amp;M.NS</div>'
                '<span class="year">2025</span> (TTM) <img>'
                '<span class="year">2024</span> <img>'
                '<span class="year">2023</span> <img>'
                'data = {"2023":1,"2024":2,"2025":3};')
        self.assertEqual(parse(page, "M&M.NS", True),
                         [[2023, 1, None, None], [2024, 2, None, None]])

    def test_latest_financial_report_matches_ticker_and_form(self):
        record = {"cik": "0001045810", "tickers": ["NVDA"], "filings":{"recent":{
            "form": ["8-K", "10-K"],
            "filingDate": ["2026-03-01", "2026-02-25"],
            "accessionNumber": ["other", "0001045810-26-000021"],
            "primaryDocument": ["other.htm", "nvda-20260125.htm"]}}}
        self.assertIsNone(latest_report(record, "OTHER"))
        filing = latest_report(record, "NVDA")
        self.assertEqual(filing["form"], "10-K")
        self.assertEqual(filing["url"], "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000021/nvda-20260125.htm")

    def test_only_complete_years_for_matching_symbol(self):
        data = {"periods": ["2023", "2024", "2025", "TTM"], "series": [
            {"key": "revenue", "values": [10, 20, 30, 99]},
            {"key": "net_profit", "values": [-1, 0, None, 4]},
            {"key": "free_cash_flow", "locked": True}]}
        page = '<div class="company-code">T</div> charts: ' + json.dumps(
            [{"id": "fund-overview-main", "yearly": data}])
        self.assertEqual(parse(page, "T"), [[2023,10,-1,None],[2024,20,0,None],[2025,30,None,None]])
        with self.assertRaises(ValueError):
            parse(page, "OTHER")
        with self.assertRaises(ValueError):
            parse("invalid", "T")
