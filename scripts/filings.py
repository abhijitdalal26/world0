"""Optional US disclosure links via the public SEC submissions API for Pages builds."""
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


def latest_report(data, ticker):
    if ticker not in data["tickers"]:
        return None
    recent = data["filings"]["recent"]
    for form, date, accession, doc in zip(*(recent[key] for key in
            ("form", "filingDate", "accessionNumber", "primaryDocument"))):
        if form not in {"10-K", "10-Q", "20-F", "40-F"}:
            continue
        if not re.fullmatch(r"\d{10}-\d{2}-\d{6}", accession) or not re.fullmatch(r"[\w.-]+\.html?", doc):
            continue
        path = f"{int(data['cik'])}/{accession.replace('-', '')}/{doc}"
        return {"form": form, "date": date, "url": f"{SEC}/Archives/edgar/data/{path}"}
    return None


def collect():
    listings = json.loads((ROOT / "src/quoteExchanges.json").read_text())
    records = {}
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
                records[symbol] = report
    if not records:
        raise ValueError("No verified reports")
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(records), encoding="utf8")
    print(len(records), "SEC reports")


if __name__ == "__main__":
    collect()
