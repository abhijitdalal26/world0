"""Build the editorial annual chart snapshot from public CompaniesMarketCap overviews."""
import html
import json
import math
import re
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

import requests

BASE = Path(__file__).resolve().parents[1]
OUTPUT = BASE / "public/history.json"
FIELDS = ("revenue", "net_profit", "free_cash_flow")


def parse(page, symbol, revenue_only=False):
    ticker = re.search(r'class="company-code">([^<]+)<', page)
    if not ticker or html.unescape(ticker[1]).strip() != symbol:
        raise ValueError("unconfirmed listing")
    if revenue_only:
        # The older revenue page mixes the rolling year into the chart.
        # Keep only the years explicitly listed as annual in the table.
        annual = re.findall(r'<span class="year">(\d{4})</span>\s*(?!\s*\(TTM\))(?=<)', page)
        amounts = json.JSONDecoder().raw_decode(page.partition("data = ")[2].lstrip())[0]
        data = {"periods": annual, "series": [{"key": "revenue",
                "values": [amounts.get(y) for y in annual]}]}
    else:
        charts = json.JSONDecoder().raw_decode(page.partition("charts:")[2].lstrip())[0]
        data = next(c for c in charts if c["id"] == "fund-overview-main")["yearly"]
    periods = data["periods"]
    series = {s["key"]: s["values"] for s in data["series"]
              if s.get("key") in FIELDS and not s.get("locked")
              and len(s.get("values", [])) == len(periods)}
    years = {}
    for i, period in enumerate(periods):
        if not re.fullmatch(r"20\d\d", str(period)):
            continue
        values = [series[k][i] if k in series else None for k in FIELDS]
        if any(v is not None and (type(v) not in (float, int) or not math.isfinite(v)) for v in values):
            raise ValueError("invalid amount")
        if values[0] is not None and values[0] > 0:
            years[int(period)] = values
    if len(years) < 2:
        raise ValueError("insufficient history")
    return [[year, *years[year]] for year in sorted(years)[-6:]]


def collect(company):
    symbol = company["id"]
    url = company["source"].rstrip("/").rsplit("/", 1)[0] + "/overview/"
    try:
        time.sleep(0.45)
        response = requests.get(url, timeout=15)
        if response.status_code == 404:
            url = url.replace("/overview/", "/revenue/")
            response = requests.get(url, timeout=15)
            response.raise_for_status()
            rows = parse(response.text, symbol, True)
        else:
            response.raise_for_status()
            rows = parse(response.text, symbol)
        return symbol, {"url": url, "checked": datetime.now(timezone.utc).date().isoformat(), "rows": rows}
    except (requests.RequestException, KeyError, TypeError, ValueError, StopIteration) as error:
        print(symbol, error, flush=True)
        return symbol, None


def build():
    companies = json.loads((BASE / "public/world.json").read_text(encoding="utf8"))["companies"]
    public = [c for c in companies if not c.get("private")]
    old = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    records = {}
    with ThreadPoolExecutor(3) as pool:
        for symbol, entry in pool.map(collect, public):
            prior = old.get(symbol)
            if prior and (not entry or entry["rows"][-1][0] < prior["rows"][-1][0]):
                entry = prior
            if entry:
                records[symbol] = entry
    if len(records) < len(public) * .8:
        raise ValueError("Incomplete download, keeping previous snapshot")
    temp = OUTPUT.with_suffix(".tmp")
    temp.write_text(json.dumps(records, sort_keys=True, separators=(",", ":")), encoding="utf8")
    temp.replace(OUTPUT)
    print("Annual histories:", len(records), "of", len(public))


if __name__ == "__main__":
    build()
