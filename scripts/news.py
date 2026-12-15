"""Sample GDELT's public GKG at the top of each hour. No article bodies."""
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from html import unescape
import io
import json
from pathlib import Path
import re
import time
import unicodedata
from urllib.parse import urlsplit
from zipfile import ZipFile, BadZipFile

import requests

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/news-v2"
OUT = ROOT / "public/news.json"
SOURCE = "https://data.gdeltproject.org/gdeltv2/"
TITLE = re.compile(b"<PAGE_TITLE>(.{10,1500}?)</PAGE_TITLE>")
ALIASES = {
    "Alphabet": ["Google"], "Samsung Electronics": ["Samsung"],
    "JPMorgan Chase": ["JPMorgan"], "TCS": ["Tata Consultancy Services"],
    "Meta": ["Meta Platforms"], "TSMC": ["Taiwan Semiconductor"],
    "Micron Technology": ["Micron"], "DHL Group": ["DHL"],
    "SoftBank Group": ["SoftBank"], "SpaceX": ["Space X"],
    "Sony": ["Sony Group"], "Mercedes-Benz": ["Mercedes Benz"],
}
AMBIGUOUS = set("adp ups mitsui danaher eaton mitsui vinci recruit orange honda target shell visa ford apple alphabet meta oracle caterpillar zoom snap stripe ramp orange progressive recruit unitedhealth snowflake robinhood arm vale sea dell ups block amazon mercury intel gap grab booking united".split())
CONTEXT = re.compile(r"\b(?:share[s]?|stock|profit[s]?|sales|earnings|revenue|billion|million|investors?|ceo|inc|plc|corp|shares|quarter|market cap|dividend|deal|company|merger|buyback|chip[s]?|lawsuit|layoffs|workers|employees|ai|cloud|technology|bank|nasdaq|nyse)\b")
SPECIFIC = {
    "ups":"fedex courier parcels shipping postal logistics delivery",
    "honda": "motor civic accord ev hybrid", "target": "retailer stores retail shopping",
    "apple": "iphone ios macbook ipad airtag siri watch tv appstore airpods cupertino timcook",
    "amazon": "aws prime bezos kindle alexa ecommerce",
    "meta": "facebook zuckerberg instagram whatsapp threads",
    "ford": "motor mustang ev truck",
    "shell": "oil gas lng", "visa": "payments mastercard debit",
    "oracle": "ellison database", "intel": "processor cpu foundry core",
    "stripe": "payments fintech", "zoom": "video meetings", "snap": "snapchat",
}
STOP = set("will what after says from with have more into their than over this that amid about when your could where which stock shares news price company market today updates live reports latest".split())


def words(text):
    return re.findall(r"[^\W_]+", "".join(c for c in unicodedata.normalize("NFKD", text.casefold())
                                        if not unicodedata.combining(c)))


def index(companies):
    lookup = defaultdict(list)
    for c in companies:
        for name in [c["name"], *ALIASES.get(c["name"], [])]:
            tokens = words(name)
            if tokens:
                lookup[tokens[0]].append((tokens, c["id"], name))
    return lookup


def match(title, lookup):
    tokens = words(title)
    hits = set()
    for i, first in enumerate(tokens):
        for parts, ticker, name in lookup.get(first, ()):
            if tokens[i:i+len(parts)] != parts:
                continue
            if re.search(r"\b(?:da vinci|arrested|stolen|shooting|price target|deal target|trade target|target for|target of|target price|class action lawsuit|shareholder alert)\b", title, re.I):
                continue
            if re.search(r"\b(?:snap-on|sumitomo mitsui|mitsui trust|shell leaks|ADP cohort|da vinci|unified pension scheme)\b",title,re.I):
                continue
            if ticker == "RR.L" and re.search(r"\b(?:suv|car|sedan|phantom|bentley)\b", title, re.I):
                continue
            if len(parts) == 1:
                if len(first) <= 3 and not re.search(r"\b" + re.escape(name) + r"\b", title):
                    continue
                if first in AMBIGUOUS or len(first) < 3:
                    if not re.search(r"\b" + re.escape(name) + r"\b", title):
                        continue
                    if not (CONTEXT.search(" ".join(tokens)) or set(tokens).intersection(SPECIFIC.get(first, "").split())):
                        continue
                    if re.search(r"\b(?:visa (?:rules|application|ban|program|fees|status|policy|holders)|apple (?:farm|grow|fruit|juice|pie)|amazon (?:forest|river|rainforest))", title, re.I):
                        continue
            hits.add(ticker)
    return hits if len(hits) <= 3 else set()


def articles(raw, lookup):
    seen = set()
    with ZipFile(io.BytesIO(raw)) as z:
        info = z.infolist()[0]
        if info.file_size > 180_000_000:
            raise ValueError("GKG sample too large")
        with z.open(info) as stream:
            for row in stream:
                m = TITLE.search(row)
                if not m:
                    continue
                title = " ".join(unescape(m[1].decode("utf8", "replace")).split())
                if not 24 <= len(title) <= 210 or "�" in title or "<" in title:
                    continue
                ids = match(title, lookup)
                if not ids:
                    continue
                link = row.split(b"\t", 5)[4].decode("utf8", "replace")
                url = urlsplit(link)
                if not re.match(r"^https?://[\w.-]+/", link) or url.scheme not in ("https", "http") or not url.hostname or url.username or "\\" in link:
                    continue
                host = url.hostname.removeprefix("www.")
                if len(link) > 1000 or "." not in host or (host, title) in seen:
                    continue
                seen.add((host, title))
                yield [sorted(ids), title, host, link]


def rank(samples, now):
    weekly = defaultdict(list)
    recent, past = defaultdict(list), defaultdict(set)
    for hour, items in sorted(samples.items(), reverse=True):
        age = now - datetime.fromisoformat(hour)
        if age < timedelta() or age >= timedelta(days=8):
            continue
        for ids, title, host, link in items:
            for ticker in ids:
                if age < timedelta(days=1):
                    recent[ticker].append((hour, title, host, link))
                else:
                    if age < timedelta(days=7):
                        weekly[ticker].append((hour,title,host,link))
                    past[ticker].add((age.days, host))
    result = {}
    for ticker in sorted(set(recent) | set(weekly)):
        items = recent.get(ticker) or weekly[ticker]
        groups = []
        for item in items:
            terms = {w for w in words(item[1]) if len(w) >= 4 and w not in STOP}
            for base, stories in groups:
                shared = len(terms & base)
                if item[1] == stories[0][1] or (shared >= 3 and shared >= .5 * len(terms | base)):
                    stories.append(item)
                    break
            else:
                groups.append((terms, [item]))
        def score(group):
            stories = group[1]
            return len({s[2] for s in stories}), stories[0][0]
        stories, used = [], set()
        for group in sorted(groups, key=score, reverse=True):
            hour, title, host, link = group[1][0]
            if link in used:
                continue
            used.add(link)
            stories.append(dict(hour=hour, title=title, host=host, url=link, sources=score(group)[0]))
            if len(stories) == 3:
                break
        publishers = len({item[2] for item in items})
        baseline = len(past[ticker]) / 7
        trending = (ticker in recent and len(samples) >= 170 and sum(
            timedelta() <= now - datetime.fromisoformat(h) < timedelta(days=1) for h in samples) >= 21
            and publishers >= max(4, 2 * baseline) and stories[0]["sources"] >= 2)
        result[ticker] = dict(stories=stories, trending=trending, publishers=publishers, days=1 if ticker in recent else 7)
    return result


def build():
    lookup = index(json.loads((ROOT / "public/world.json").read_text(encoding="utf8"))["companies"])
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    CACHE.mkdir(parents=True, exist_ok=True)

    def collect(hour):
        name = hour.strftime("%Y%m%d%H0000")
        path = CACHE / (name + ".json")
        try:
            if not path.exists():
                raw = ROOT / ".cache/gkg" / (name + ".gkg.csv.zip")
                if raw.exists():
                    content = raw.read_bytes()
                else:
                    time.sleep(.5)
                    response = requests.get(SOURCE + raw.name, timeout=24)
                    response.raise_for_status()
                    content = response.content
                items = list(articles(content, lookup))
                path.write_text(json.dumps(items, ensure_ascii=False), encoding="utf8")
            return hour.isoformat(), json.loads(path.read_text(encoding="utf8"))
        except (OSError, requests.RequestException, ValueError, BadZipFile, IndexError):
            return hour.isoformat(), None

    with ThreadPoolExecutor(4) as pool:
        samples = {k:v for k,v in pool.map(collect, [now - timedelta(hours=i) for i in range(192)]) if v is not None}
    if len(samples) < 12 or not any(now - datetime.fromisoformat(k) <= timedelta(hours=5) for k in samples):
        raise RuntimeError("Insufficient recent GDELT samples")
    for hour,items in samples.items():
        samples[hour]=[[ids,title,host,link] for _,title,host,link in items if (ids:=sorted(match(title,lookup)))]
    data = rank(samples, now)
    if not data:
        raise RuntimeError("No matching headlines")
    temp = OUT.with_suffix(".tmp")
    temp.write_text(json.dumps(dict(asOf=now.isoformat(), companies=data), ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    temp.replace(OUT)
    for path in CACHE.glob("*.json"):
        if re.fullmatch(r"\d{14}", path.stem) and path.stem < (now-timedelta(days=8)).strftime("%Y%m%d%H0000"):
            path.unlink()
    print(len(samples), "samples,", len(data), "companies,", sum(v["trending"] for v in data.values()), "trending")


if __name__ == "__main__":
    build()
