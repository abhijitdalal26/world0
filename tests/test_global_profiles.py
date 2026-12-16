from datetime import datetime, timezone, timedelta
from unittest import TestCase
from unittest.mock import patch
from scripts import asia, europe, news
from scripts.segments import reconcile


class GlobalProfiles(TestCase):
    def test_duplicate_reporting_levels(self):
        def fact(member, value):
            axis = "StatementGeographicalAxis" if member else ""
            return ("2025-01-01", "2025-12-31", axis, member, "EUR", "revenue", value)
        rows = [fact("", 100), fact("NorthAmericaMember", 80),
                fact("InternationalMember", 20), fact("US", 75)]
        self.assertEqual(reconcile(rows)["2025-12-31"]["regions"],
                         [["North America", 80], ["International", 20]])
        self.assertFalse(reconcile(rows[:-2] + [fact("US", 75)]))

    def test_europe_period_identity_and_balance(self):
        dim = {"entity": "scheme:LEI", "period": "2025-01-01T00:00:00/2026-01-01T00:00:00"}
        facts = {"a": {"dimensions":dict(dim,concept="ifrs-full:Revenue",unit="iso4217:EUR"), "value":"5000000"},
                 "b": {"dimensions":dict(dim,concept="ifrs-full:DisclosureOfSegments"),
                       "value":"<table><tr><th>Region</th><th>Europe</th><th>Asia</th><th>Total</th></tr>"
                               "<tr><td>Revenue</td><td>3</td><td>2</td><td>5</td></tr></table>"}}
        doc={"facts":facts}
        self.assertFalse(europe.parse(doc,"OTHER"))
        self.assertEqual(europe.parse(doc,"LEI")["2025-12-31"]["regions"][0],("Europe",3000000))
        facts["a"]["value"]="6000000"
        self.assertFalse(europe.parse(doc,"LEI"))

    def test_decimal_segments_in_millions(self):
        rows = [["Retail","1 105,2","10"], ["Services","20,3","5"], ["Total","1 125,5","15"]]
        result = list(europe.table_views(rows, {"2025-12-31": ("EUR",1125500000)}))
        self.assertEqual(result[0][1], [("Services",20300000),("Retail",1105200000)])
        self.assertIsNone(europe.number("1,2,3"))

    def test_regulator_contexts(self):
        body='<xbrl><unit id="j"><measure>iso4217:JPY</measure></unit>'
        for name, value in [("",10),("GamesMember",6),("HardwareMember",4),("NonConsolidatedMember",3)]:
            member=f'<explicitMember dimension="x:ReportableSegmentsAxis">{name}</explicitMember>' if name else ""
            body+=f'<context id="c{name}"><startDate>2024-04-01</startDate><endDate>2025-03-31</endDate>{member}</context>'
            body+=f'<NetSales unitRef="j" contextRef="c{name}">{value}</NetSales>'
        self.assertEqual(reconcile(list(asia.financials(asia.xml((body+"</xbrl>").encode()))))
                         ["2025-03-31"]["business"][0],["Games",6])

    @patch.dict("os.environ",{},clear=True)
    @patch("scripts.asia.request")
    def test_no_keys_no_requests(self,request):
        asia.update({"companies":{}},set())
        request.assert_not_called()

    def test_matching_and_ranking(self):
        lookup=news.index([{"id":"A","name":"Apple"},{"id":"B","name":"Vinci"}])
        self.assertFalse(news.match("Trade deal hurts Apple growers",lookup))
        self.assertFalse(news.match("New Da Vinci art deal",lookup))
        self.assertEqual(news.match("Apple releases an iPhone update",lookup),{"A"})
        now=datetime(2026,12,15,12,tzinfo=timezone.utc)
        samples={(now-timedelta(hours=i)).isoformat():[] for i in range(192)}
        story=lambda host:[["A"],"Apple launches its latest iPhone update",host,"https://"+host]
        samples[now.isoformat()]=[story(x+".com") for x in "abcd"]
        data=news.rank(samples,now)["A"]
        self.assertEqual(len(data["stories"]),1)
        self.assertTrue(data["trending"])
        for i in range(1,8):
            samples[(now-timedelta(days=i)).isoformat()]=samples[now.isoformat()]
        self.assertFalse(news.rank(samples,now)["A"]["trending"])
        samples[now.isoformat()]=[]
        fallback=news.rank(samples,now)["A"]
        self.assertEqual(fallback["days"],7)
        self.assertFalse(fallback["trending"])
