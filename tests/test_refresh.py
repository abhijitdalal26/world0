import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch

from scripts import refresh


class AtomicRefreshTest(unittest.TestCase):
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
