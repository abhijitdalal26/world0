"""Derive annual revenue mixes from single-axis disclosures in SEC Inline XBRL."""
from collections import defaultdict
from datetime import date
from decimal import Decimal, InvalidOperation
import json
import os
from pathlib import Path
import re
import time

from lxml import etree
import requests

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/segments.json"
SEC = "https://www.sec.gov"
TAGS = {"revenues", "revenue", "salesrevenuenet",
        "revenuefromcontractwithcustomerexcludingassessedtax",
        "revenuefromcontractwithcustomerincludingassessedtax"}
ANNUAL = {"10-K", "20-F", "40-F"}


def label(member):
    name = member.split(":")[-1].removesuffix("Member")
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", " ", name)
    return name.replace("_", " ").strip()


def dimension(name):
    if re.search("geograph|countr|region|territor|location|marketarea", name, re.I):
        return "regions"
    if re.search("product|service|businesssegment|operatingsegment|reportablesegment|endmarket|businessunit|division|typeofrevenue|revenuestream", name, re.I):
        return "business"


def rows(body):
    doc = etree.fromstring(body, etree.XMLParser(huge_tree=True, resolve_entities=False, no_network=True))
    contexts = {}
    for c in doc.iter("{*}context"):
        start, end = c.findtext(".//{*}startDate"), c.findtext(".//{*}endDate")
        if not start or not end or not 350 <= (date.fromisoformat(end) - date.fromisoformat(start)).days <= 378:
            continue
        members = list(c.iter("{*}explicitMember"))
        if len(members) > 1 or c.find(".//{*}typedMember") is not None:
            continue
        axis, member = "", ""
        if members:
            axis = members[0].get("dimension", "")
            member = members[0].text or ""
            if not dimension(axis) or not member:
                continue
        contexts[c.get("id")] = (start, end, axis, member)
    units = {u.get("id"): u.findtext("{*}measure", "").split(":")[-1]
             for u in doc.iter("{*}unit")}
    for fact in doc.iter("{*}nonFraction"):
        context = contexts.get(fact.get("contextRef"))
        tag = fact.get("name", "").split(":")[-1].lower()
        currency = units.get(fact.get("unitRef"), "")
        if not context or tag not in TAGS or not re.fullmatch("[A-Z]{3}", currency):
            continue
        text = "".join(fact.itertext()).strip().replace(",", "").replace(" ", "")
        try:
            n = Decimal(text).scaleb(int(fact.get("scale", 0)))
            if fact.get("sign") == "-":
                n = -n
            if n.is_finite():
                yield (*context, currency, tag, int(n))
        except (ValueError, InvalidOperation):
            continue


def reconcile(records):
    totals, groups = defaultdict(set), defaultdict(lambda: defaultdict(set))
    for start, end, axis, member, unit, tag, value in records:
        key = (start, end, unit, tag)
        if not axis:
            totals[key].add(value)
        else:
            groups[key, axis][member].add(value)
    result = {}
    for (key, axis), members in groups.items():
        start, end, unit, tag = key
        if len(totals[key]) != 1 or any(len(v) != 1 for v in members.values()):
            continue
        total = next(iter(totals[key]))
        items = sorted([[label(m), next(iter(v))] for m, v in members.items()],
                       key=lambda p: -p[1])
        if total <= 0 or len(items) < 2 or len(items) > 40 or any(
                not name or value < 0 or len(name) > 100 for name, value in items):
            continue
        items = [p for p in items if p[1]]
        if len(set(n for n, v in items)) != len(items) or len(items) < 2:
            continue
        if abs(sum(v for _, v in items) - total) > total * .001:
            continue
        kind = dimension(axis)
        if kind:
            data = result.setdefault(end, {"currency": unit, "total": total})
            if data["currency"] == unit and data["total"] == total and len(items) > len(data.get(kind, [])):
                data[kind] = items
    return dict(sorted(result.items(), reverse=True)[:3])


def get(session, url):
    time.sleep(.25)
    r = session.get(url, timeout=22)
    r.raise_for_status()
    return r


def annual_url(data, ticker):
    if ticker not in data["tickers"]:
        return
    recent = data["filings"]["recent"]
    for form, accession, doc in zip(*(recent[k] for k in ("form", "accessionNumber", "primaryDocument"))):
        if form in ANNUAL and re.fullmatch(r"\d{10}-\d{2}-\d{6}", accession) and re.fullmatch(r"[\w.-]+\.html?", doc):
            return f"{SEC}/Archives/edgar/data/{int(data['cik'])}/{accession.replace('-', '')}/{doc}"


def build():
    public = {c["id"] for c in json.loads((ROOT / "public/world.json").read_text(encoding="utf8"))["companies"] if not c.get("private")}
    old = json.loads(OUTPUT.read_text(encoding="utf8")) if OUTPUT.exists() else {}
    results = {k: v for k, v in old.items() if k in public}
    with requests.Session() as session:
        session.headers["User-Agent"] = os.getenv("SEC_USER_AGENT") or "World0 company atlas https://github.com/abhijitdalal26/world0/issues"
        index = get(session, SEC + "/files/company_tickers.json").json()
        errors = 0
        for row in index.values():
            ticker = row["ticker"]
            if ticker not in public:
                continue
            try:
                info = get(session, f"https://data.sec.gov/submissions/CIK{int(row['cik_str']):010d}.json").json()
                url = annual_url(info, ticker)
                if not url or results.get(ticker, {}).get("url") == url:
                    continue
                years = reconcile(rows(get(session, url).content))
                errors = 0
                if years:
                    results[ticker] = dict(url=url, years=years)
                    print(ticker, list(years), flush=True)
            except (requests.RequestException, ValueError, etree.XMLSyntaxError) as e:
                print(ticker, str(e)[:130], flush=True)
                errors += 1
                if errors >= 6:
                    break
    if not results:
        raise ValueError("No reconciled splits")
    tmp = OUTPUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(results, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    tmp.replace(OUTPUT)
    print(len(results), "companies with reconciled revenue splits")


if __name__ == "__main__":
    build()
