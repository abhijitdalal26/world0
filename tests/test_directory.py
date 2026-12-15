import unittest
from scripts.directory import closes, officers
from scripts.prices import parse


class DirectoryTest(unittest.TestCase):
    def test_officers_require_matching_profile_and_role(self):
        url = "https://stockanalysis.com/stocks/test/company/"
        doc = f"""<link rel="canonical" href="{url}"><table>
        <thead><tr><th>Name</th><th>Position</th></tr></thead>
        <tbody><tr><td>Ada A</td><td>CEO</td></tr>
        <tr><td>Pat B</td><td></td></tr></tbody></table>"""
        self.assertEqual(officers(doc.encode(), "2026-01-01", url)["people"],
                         [{"name": "Ada A", "role": "CEO"}])
        with self.assertRaises(ValueError):
            officers(doc.encode(), "2026-01-01", url.replace("test", "other"))

    def test_closes_sorted_and_distinct_from_open(self):
        url = "https://stockanalysis.com/stocks/test/history/"
        doc = f"""<link rel="canonical" href="{url}"><table>
        <thead><tr><th>Date</th><th>Open</th><th>High</th><th>Low</th><th>Close</th></tr></thead>
        <tbody><tr><td>Feb 2, 2026</td><td>11</td><td>12</td><td>9</td><td>10</td></tr>
        <tr><td>Jan 30, 2026</td><td>10</td><td>12</td><td>9</td><td>11</td></tr></tbody></table>"""
        self.assertEqual(closes(doc, url), [("2026-01-30", 11), ("2026-02-02", 10)])

    def test_monthly_requires_correct_listing(self):
        doc = '<div class="company-code">TEST</div>data = [{"d":0,"v":1},{"d":86400,"v":2},{"d":2678400,"v":3}]'
        self.assertEqual(parse(doc, "TEST"), [["1970-01-02", 2], ["1970-02-01", 3]])
        with self.assertRaises(ValueError):
            parse(doc, "ALT")
