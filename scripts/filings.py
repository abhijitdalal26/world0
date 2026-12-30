"""Optional US disclosure links via the public SEC submissions API for Pages builds."""
from datetime import date
import io
import json
import os
from pathlib import Path
import re
import time

import requests

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/filings.json"
SEC = "https://www.sec.gov"
HEADERS = {"User-Agent": os.getenv("SEC_USER_AGENT") or
           "World0/1.0 (company atlas; https://github.com/abhijitdalal26/world0/issues)"}


GRAPH = "https://huggingface.co/datasets/robosystems/sec-xbrl-knowledge-graphs"
FORMS = {"10-K", "10-Q", "20-F", "40-F"}
ARCHIVE = re.compile(r"https://www\.sec\.gov/Archives/edgar/data/(\d{1,10})/(\d{18})/[A-Za-z0-9_.-]+\.html?")


def latest_report(data, ticker):
    if ticker not in data["tickers"]:
        return None
    recent = data["filings"]["recent"]
    for form, date, accession, doc in zip(*(recent[key] for key in
            ("form", "filingDate", "accessionNumber", "primaryDocument"))):
        if form not in FORMS:
            continue
        if not re.fullmatch(r"\d{10}-\d{2}-\d{6}", accession) or not re.fullmatch(r"[\w.-]+\.html?", doc):
            continue
        path = f"{int(data['cik'])}/{accession.replace('-', '')}/{doc}"
        return {"form": form, "date": date, "url": f"{SEC}/Archives/edgar/data/{path}"}
    return None


def direct(listings):
    """Yield verified reports as they arrive. Stop on a denial, including mid-run."""
    with requests.Session() as session:
        session.headers.update(HEADERS)
        response = session.get(SEC + "/files/company_tickers_exchange.json", timeout=15)
        response.raise_for_status()
        index = response.json()
        for row in index["data"]:
            item = dict(zip(index["fields"], row))
            symbol = item["ticker"]
            if symbol not in listings or listings[symbol] != str(item["exchange"]).upper():
                continue
            time.sleep(.35)
            url = f"https://data.sec.gov/submissions/CIK{int(item['cik']):010d}.json"
            response = session.get(url, timeout=15)
            if response.status_code == 404:
                continue
            response.raise_for_status()
            report = latest_report(response.json(), symbol)
            if report:
                yield symbol, report


def snapshot_rows(entities, reports, listings):
    symbols = {int(e["cik"]): e["ticker"] for e in entities
               if e["ticker"] in listings and
               listings[e["ticker"]] == str(e["exchange"]).upper()}
    for row in reports:
        match = ARCHIVE.fullmatch(row["uri"] or "")
        if not match or row["form"] not in FORMS:
            continue
        symbol = symbols.get(int(match[1]))
        if symbol and match[2] == row["accession_number"].replace("-", ""):
            yield symbol, {"form": row["form"], "date": row["filing_date"],
                           "url": row["uri"], "source": "RoboSystems"}


def snapshot(listings):
    # Same CC BY graph as graph_segments.py. Pin both small tables to one revision.
    import pyarrow.parquet as pq

    def fetch(url):
        response = requests.get(url, timeout=40)
        response.raise_for_status()
        return response

    rev = fetch(GRAPH.replace("/datasets/", "/api/datasets/")).json()["sha"]
    if not re.fullmatch("[0-9a-f]{40}", rev):
        raise ValueError("Invalid graph revision")

    def rows(name, columns):
        url = f"{GRAPH}/resolve/{rev}/icebug-disk/nodes_{name}.parquet"
        return pq.read_table(io.BytesIO(fetch(url).content), columns=columns).to_pylist()

    print("RoboSystems SEC graph", rev)
    return snapshot_rows(rows("Entity", ["ticker", "exchange", "cik"]),
                         rows("Report", ["uri", "accession_number", "form", "filing_date"]),
                         listings)


def merge(records, rows):
    seen = set()
    for ticker, report in rows:
        if report["form"] not in FORMS or not ARCHIVE.fullmatch(report["url"]):
            continue
        try:
            filed = date.fromisoformat(report["date"])
        except (ValueError, TypeError):
            continue
        if filed > date.today() or filed.isoformat() != report["date"]:
            continue
        seen.add(ticker)
        old = records.get(ticker)
        if not old or report["date"] > old["date"] or (
                report["date"] == old["date"] and "source" not in report):
            records[ticker] = report
    return len(seen)


def collect():
    listings = json.loads((ROOT / "src/quoteExchanges.json").read_text())
    records = {}
    if CACHE.exists():
        previous = json.loads(CACHE.read_text(encoding="utf8"))
        merge(records, ((s, r) for s, r in previous.items() if s in listings))
    for name, provider in (("EDGAR", direct), ("RoboSystems", snapshot)):
        try:
            count = merge(records, provider(listings))
            if count:
                print(name, "matched", count, "listings")
                break
            print(name, "returned no verified reports")
        except (requests.RequestException, ValueError, KeyError, TypeError, ImportError, OSError) as exc:
            status = getattr(getattr(exc, "response", None), "status_code", None)
            print(f"::warning::{name} SEC lookup failed ({status or type(exc).__name__})")
    else:
        # Leave yesterday's file available to refresh.py but never cache it as fresh.
        raise RuntimeError("Both SEC feeds unavailable. Keeping last saved reports.")
    CACHE.parent.mkdir(exist_ok=True)
    temp = CACHE.with_suffix(".tmp")
    temp.write_text(json.dumps(records, sort_keys=True), encoding="utf8")
    temp.replace(CACHE)
    print(len(records), "SEC reports, latest filing", max(r["date"] for r in records.values()))


if __name__ == "__main__":
    collect()
