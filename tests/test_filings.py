import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import requests
from scripts import filings


URL = "https://www.sec.gov/Archives/edgar/data/320193/000032019326000020/aapl-20260627.htm"
REPORT = {"form": "10-Q", "date": "2026-07-31", "url": URL}


class FilingTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch("builtins.print"))
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.cache = Path(folder.name) / "filings.json"
        self.enterContext(patch.object(filings, "CACHE", self.cache))

    def test_denied_index_stops_requests_and_uses_snapshot(self):
        response = requests.Response()
        response.status_code = 403
        with patch.object(requests.Session, "get", return_value=response) as get, patch.object(
                filings, "snapshot", return_value=[("AAPL", REPORT)]):
            filings.collect()
        get.assert_called_once()
        self.assertEqual(json.loads(self.cache.read_text()), {"AAPL": REPORT})

    def test_interrupted_sweep_keeps_newer_direct_report(self):
        def partial(_):
            yield "AAPL", REPORT
            raise requests.Timeout()
        with patch.object(filings, "direct", partial), patch.object(
                filings, "snapshot", return_value=[("AAPL", dict(REPORT, date="2025-01-01"))]):
            filings.collect()
        self.assertEqual(json.loads(self.cache.read_text())["AAPL"], REPORT)

    def test_outage_does_not_replace_cache_or_mark_refresh_successful(self):
        old = json.dumps({"AAPL": REPORT})
        self.cache.write_text(old)
        with patch.object(filings, "direct", side_effect=requests.Timeout), patch.object(
                filings, "snapshot", return_value=[]), self.assertRaises(RuntimeError):
            filings.collect()
        self.assertEqual(self.cache.read_text(), old)

    def test_cache_never_regresses_and_direct_wins_ties(self):
        saved = {"AAPL": dict(REPORT, source="RoboSystems")}
        filings.merge(saved, [("AAPL", dict(REPORT, date="2025-01-01"))])
        self.assertIn("source", saved["AAPL"])
        filings.merge(saved, [("AAPL", REPORT)])
        self.assertEqual(saved["AAPL"], REPORT)

    def test_graph_checks_exchange_accession_and_sec_host(self):
        entities = [dict(ticker="AAPL", exchange="Nasdaq", cik="0000320193")]
        row = dict(uri=URL, accession_number="0000320193-26-000020",
                   filing_date=REPORT["date"], form="10-Q")
        rows = [row, dict(row, uri=URL.replace("www.sec.gov", "example.org")),
                dict(row, accession_number="bad"), dict(row, form="8-K")]
        self.assertFalse(list(filings.snapshot_rows(entities, rows, {"AAPL": "NYSE"})))
        self.assertEqual(list(filings.snapshot_rows(entities, rows, {"AAPL": "NASDAQ"})),
                         [("AAPL", dict(REPORT, source="RoboSystems"))])
