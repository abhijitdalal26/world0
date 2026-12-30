import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

from scripts import describe as wiki


class DescriptionRefresh(unittest.TestCase):
    def test_redirects_and_order(self):
        query = dict(normalized=[{"from": "a", "to": "A"}],
                     redirects=[{"from": "A", "to": "ABC"}],
                     pages=[{"title": "B"}, {"title": "ABC"}])
        pages = list(wiki.resolve_pages(query, ["a", "absent", "B"]))
        self.assertEqual(pages, [{"title": "ABC"}, {}, {"title": "B"}])

    @patch.object(wiki.time, "sleep")
    @patch.object(wiki.requests, "get")
    def test_rate_limits(self, get, sleep):
        get.side_effect = [Mock(status_code=429, headers={"Retry-After": "7"}),
                           Mock(status_code=429, headers={"Retry-After": "120"})]
        self.assertIsNone(wiki.fetch_batch(["A"], wiki.time.monotonic() + 300))
        sleep.assert_called_once_with(7)
        self.assertEqual(get.call_count, 2)
        get.reset_mock()
        self.assertIsNone(wiki.fetch_batch(["A"], wiki.time.monotonic()))
        get.assert_not_called()

    @patch.object(wiki, "BATCH_SIZE", 2)
    @patch.object(wiki.time, "sleep")
    @patch.object(wiki, "fetch_batch")
    @patch('builtins.print', new=Mock())
    def test_partial_refresh_preserves_prior_copy(self, fetch, sleep):
        companies = [dict(id=i, name=i) for i in ("A", "B", "C", "TSM", "manual")]
        old = {c["id"]: dict(title=c["name"]) for c in companies}
        page = dict(title="Alpha", extract="Alpha is a company.", fullurl="https://en.wikipedia.org/wiki/Alpha")
        fetch.side_effect = [dict(pages=[page, dict(page, title="B", pageprops={"disambiguation": ""})]), None]
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / "blurbs.json"
            self.assertFalse(wiki.refresh(companies, {"A": "Alpha"}, old, {"manual"}, file))
            saved = json.loads(file.read_text(encoding="utf8"))
        self.assertEqual(fetch.call_args_list[0].args[0], ["Alpha", "B"])
        self.assertEqual(fetch.call_args_list[1].args[0], ["C"])
        self.assertEqual(saved["A"]["intro"], page["extract"])
        for key in ("B", "C", "TSM", "manual"):
            self.assertEqual(saved[key], {"title": key})
