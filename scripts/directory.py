"""Build company officer lists and recent US closing prices from Stock Analysis tables."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import sys
import time

from lxml import html
import requests

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/briefs"
OFFICERS = ROOT / "scripts/officers.json"
CLOSES = ROOT / "public/closes.json"
URL = re.compile(r"https://stockanalysis\.com/(?:stocks|quote/[a-z]+)/[\w.-]+/company/")


def read(path):
    return json.loads(path.read_text(encoding="utf8")) if path.exists() else {}


def table(doc, headers):
    for t in doc.xpath("//table"):
        if [cell.text_content().strip() for cell in t.xpath(".//thead/tr/th")][:len(headers)] == headers:
            for row in t.xpath(".//tbody/tr"):
                yield [" ".join(x.text_content().split()) for x in row.xpath("./td")]


def officers(body, checked, expected=None):
    doc = html.fromstring(body, parser=html.HTMLParser(encoding="utf-8"))
    url = doc.xpath('//link[@rel="canonical"]/@href')[0]
    if not URL.fullmatch(url) or expected and url != expected:
        raise ValueError("Unexpected company")
    people = []
    for cells in table(doc, ["Name", "Position"]):
        if len(cells) == 2 and all(len(x) > 1 for x in cells):
            people.append(dict(name=cells[0], role=cells[1]))
    if not people:
        raise ValueError("Missing officers")
    return dict(url=url, checked=checked, people=people)


def closes(body, url):
    doc = html.fromstring(body)
    if doc.xpath('//link[@rel="canonical"]/@href') != [url]:
        raise ValueError("Unexpected listing")
    points = {}
    for cells in table(doc, ["Date", "Open", "High", "Low", "Close"]):
        day = datetime.strptime(cells[0], "%b %d, %Y").date()
        price = float(cells[4].replace(",", ""))
        if math.isfinite(price) and price > 0:
            points[day.isoformat()] = price
        if len(points) >= 32:
            break
    if len(points) < 2:
        raise ValueError("Missing prices")
    return sorted(points.items())


def build(mode):
    daily = mode == "--daily"
    target = CLOSES if daily else OFFICERS
    previous = read(target)
    listings = read(ROOT / "src/quoteExchanges.json")
    directory = read(OFFICERS)

    def collect(key):
        prior = previous.get(key)
        try:
            if mode == "--cached":
                path = CACHE / (key + "-company")
                date = datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).date()
                return officers(path.read_bytes(), date.isoformat())
            url = directory.get(key, {}).get("url", "")
            if daily:
                if key not in listings or not key.isalnum():
                    return None
                url = f"https://stockanalysis.com/stocks/{key.lower()}/history/"
            elif not URL.fullmatch(url):
                return prior
            time.sleep(.65)
            r = requests.get(url, timeout=12)
            r.raise_for_status()
            if daily:
                data = closes(r.content, url)
                return prior if prior and prior[-1][0] > data[-1][0] else data
            return officers(r.content, datetime.now(timezone.utc).date().isoformat(), url)
        except (OSError, IndexError, ValueError, requests.RequestException):
            return prior

    keys = [c["id"] for c in read(ROOT / "public/world.json")["companies"]]
    with ThreadPoolExecutor(3) as pool:
        data = {k: v for k, v in zip(keys, pool.map(collect, keys)) if v}
    if not data or len(data) < .9 * len(previous):
        raise ValueError("Incomplete refresh")
    temp = target.with_suffix(".tmp")
    temp.write_text(json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")), encoding="utf8")
    temp.replace(target)
    print(target.name, len(data))


if __name__ == "__main__":
    build(sys.argv[1] if len(sys.argv) > 1 else "--officers")
