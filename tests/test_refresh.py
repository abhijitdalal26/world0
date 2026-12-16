import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch

from scripts import refresh


class AtomicRefreshTest(unittest.TestCase):
    def test_ranks_use_full_feed_and_exclude_unpriced_listings(self):
        rows = [dict(Symbol=s, Rank=i, country=country, marketcap=str(value))
                for i,(s,country,value) in enumerate([
                    ("A","France",300),("B","Japan",200),("C","France",100),("D","Japan",0)
                ],1)]
        ranks = refresh.market_positions(reversed(rows))
        self.assertEqual(ranks["C"],dict(globalRank=3,globalCount=3,countryRank=2,countryCount=2))
        self.assertEqual(ranks["B"]["countryCount"],1)
        self.assertNotIn("D",ranks)

    def test_failed_provider_keeps_previous_snapshot(self):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d)
            (path / 'public').mkdir()
            previous = path / 'public/world.json'
            previous.write_text('last valid snapshot')
            with patch.object(refresh, 'base', path), patch.object(refresh, 'cache', path), patch.object(refresh.requests, 'get') as get:
                get.return_value.text = '<html>Service unavailable</html>'
                with self.assertRaises(ValueError):
                    refresh.build()
            self.assertEqual(previous.read_text(), 'last valid snapshot')


if __name__ == '__main__':
    unittest.main()
