import unittest
from scripts.segments import label, reconcile


def fact(member, value, axis="ProductOrServiceAxis", tag="revenues"):
    return ("2025-01-01", "2025-12-31", axis if member else "", member, "USD", tag, value)


class RevenueTests(unittest.TestCase):
    def test_no_double_counting(self):
        data = reconcile([fact("", 100), fact("DataCenterMember", 80),
                          fact("ComputeMember", 60), fact("NetworkingMember", 20),
                          fact("GamingMember", 20)])
        self.assertEqual(data["2025-12-31"]["business"], [["Data Center", 80], ["Gaming", 20]])

    def test_reject_conflicts_and_subtotals(self):
        base = [fact("", 100), fact("XMember", 60), fact("YMember", 40)]
        self.assertFalse(reconcile(base, [[2025, 500]]))
        self.assertFalse(reconcile(base + [fact("XMember", 50)]))
        self.assertFalse(reconcile(base[:-1]))
        self.assertFalse(reconcile(base + [fact("ZMember", -10)]))
        self.assertFalse(reconcile(base + [fact("", 105)]))

    def test_independent_views(self):
        data = reconcile([fact("", 100), fact("ProductMember", 60), fact("ServiceMember", 40),
                          fact("IPhoneMember", 35), fact("MacMember", 25),
                          fact("US", 80, "StatementGeographicalAxis"),
                          fact("DE", 20, "StatementGeographicalAxis")])["2025-12-31"]
        self.assertEqual(sum(v for _, v in data["business"]), 100)
        self.assertEqual(data["regions"], [["US", 80], ["DE", 20]])
        self.assertEqual(label("LatinAmericaMember"), "Latin America")
        self.assertEqual(label("IPhoneMember"), "iPhone")
