"""Collect annual company disclosures separately from the daily financial feed."""

import concurrent.futures, datetime, json, re, time
from pathlib import Path
from urllib.parse import quote
import requests
from lxml import html

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache" / "briefs"
CACHE.mkdir(parents=True, exist_ok=True)
companies = json.loads((ROOT / "public/world.json").read_text(encoding="utf8"))[
    "companies"
]
exchanges = dict(
    pair.split(":")
    for pair in "KS:krx L:lon AX:asx SR:tadawul HK:hkg NS:nse DE:etr SZ:she PA:epa TW:tpe CO:cph SW:swx JO:jse MX:bmv T:tyo VN:hose JK:idx QA:qse AE:adx AS:ams ST:sto SI:sgx IS:ist SS:sha MI:bit F:fra ME:mcx WA:wse BK:bkk MC:bme TO:tsx".split()
)
LISTINGS = {
    "XIACF": "hkg/1810",
    "GLCNF": "lon/GLEN",
    "ENR.F": "etr/ENR",
    "PTT-R.BK": "bkk/PTT",
    "3968.HK": "hkg/3968",
    "SECU-B.ST": "sto/SECU-B",
    "MAERSK-B.CO": "cph/MAERSK.B",
    "RO.SW": "swx/ROP",
    "SVTMF": "pse/SM",
    "002594.SZ": "hkg/1211",
    "601939.SS": "hkg/0939",
    "601288.SS": "hkg/1288",
    "601988.SS": "hkg/3988",
    "601328.SS": "hkg/3328",
    "601658.SS": "hkg/1658",
    "601088.SS": "hkg/1088",
    "600362.SS": "hkg/0358",
    "600028.SS": "hkg/0386",
    "601628.SS": "hkg/2628",
    "601318.SS": "hkg/2318",
    "601319.SS": "hkg/1339",
    "601800.SS": "hkg/1800",
    "601186.SS": "hkg/1186",
    "300750.SZ": "hkg/3750",
    "000333.SZ": "hkg/0300",
    "0992.HK": "hkg/0992",
    "M&M.NS": "nse/M&M",
    "DTG.F": "etr/DTG",
}


def page(c):
    if LISTINGS.get(c["id"]):
        return "https://stockanalysis.com/quote/" + LISTINGS[c["id"]] + "/"
    sym = c["id"]
    if "." in sym:
        ticker, region = sym.rsplit(".", 1)
        if region == "HK":
            ticker = ticker.zfill(4)
        return (
            "https://stockanalysis.com/quote/"
            + exchanges[region]
            + "/"
            + quote(ticker, safe="-")
            + "/"
        )
    return (
        "https://stockanalysis.com/"
        + (
            "quote/otc/" + sym
            if sym in ("GLCNF", "SVTMF", "TCEHY", "XIACF")
            else "stocks/" + sym.lower()
        )
        + "/"
    )


def download(item):
    c, kind = item
    target = CACHE / (c["id"] + "-" + kind)
    if target.exists() and time.time() - target.stat().st_mtime < 86400:
        return
    try:
        r = requests.get(
            page(c) + kind + "/",
            timeout=12,
            headers={
                "User-Agent": "World0/1.0 (+https://github.com/abhijitdalal26/world0)"
            },
        )
        if r.status_code == 429:
            time.sleep(30)
        if r.ok and b"<table" in r.content:
            target.write_bytes(r.content)
        else:
            print(c["id"], kind, r.status_code, flush=True)
    except requests.RequestException as e:
        print(c["id"], str(e)[:60], flush=True)
    time.sleep(0.6)


def fetch():
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        list(
            pool.map(
                download,
                [
                    (c, k)
                    for c in companies
                    if not c.get("private")
                    for k in ("financials", "company")
                ],
            )
        )


def clean(s):
    return re.sub(r"\s+", " ", re.sub(r"\[[^\]]+\]", "", s)).strip()


def wiki(c):
    target = CACHE / (c["id"] + "-wiki")
    if target.exists() and time.time() - target.stat().st_mtime < 86400:
        return
    url = c.get("blurb", {}).get("url")
    if not url:
        return
    try:
        r = requests.get(
            url,
            headers={
                "User-Agent": "World0-refresh/1.0 (https://github.com/abhijitdalal26/world0; company profiles)"
            },
            timeout=15,
        )
        if not r.ok:
            return
        fields = {"wiki": url}
        d = html.fromstring(r.content.decode())
        for row in d.xpath(
            '//table[contains(@class,"infobox")][1]/tbody/tr[th and td]'
        ):
            key = clean(row.find("th").text_content()).lower()
            cell = row.find("td")
            for el in cell.xpath('.//sup|.//style|.//*[@aria-hidden="true"]'):
                el.drop_tree()
            for el in cell.xpath(".//li|.//br"):
                el.tail = ", " + (el.tail or "")
            value = clean(cell.text_content()).strip(" ,")
            if key in ("founder", "founders") and 2 < len(value) < 175:
                fields["founders"] = value
            if key == "headquarters" and 2 < len(value) < 94:
                fields["hq"] = value
            if key == "founded":
                year = re.search(r"\b(1[0-9]{3}|20[0-2][0-9])\b", value)
                if year:
                    fields["year"] = year.group()
        if len(fields) > 1:
            target.write_text(json.dumps(fields), encoding="utf8")
    except (ValueError, requests.RequestException):
        pass
    time.sleep(0.7)


def wiki_all():
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(wiki, companies))


# Explicit article names for tickers without an existing description.
TITLES = {
    "ORCL": "Oracle Corporation",
    "AMZN": "Amazon (company)",
    "ASML": "ASML Holding",
    "BABA": "Alibaba Group",
    "MELI": "MercadoLibre",
    "IOC.NS": "Indian Oil Corporation",
    "005380.KS": "Hyundai Motor Company",
    "UPS": "United Parcel Service",
    "1398.HK": "Industrial and Commercial Bank of China",
    "PG": "Procter & Gamble",
    "DIS": "The Walt Disney Company",
    "TCS.NS": "Tata Consultancy Services",
    "AVGO": "Broadcom Inc.",
    "SHP.JO": "Shoprite Holdings Ltd",
    "SVTMF": "SM Investments Corporation",
    "SNOW": "Snowflake Inc.",
    "RBLX": "Roblox Corporation",
    "VALE": "Vale S.A.",
    "IHC.AE": "International Holding Company",
    "0267.HK": "CITIC Limited",
    "000880.KS": "Hanwha Group",
    "688825.SS": "ChangXin Memory Technologies",
    "TD": "Toronto-Dominion Bank",
    "SMFG": "Sumitomo Mitsui Financial Group",
    "D05.SI": "DBS Bank",
    "BBVA": "Banco Bilbao Vizcaya Argentaria",
    "MFG": "Mizuho Financial Group",
    "ADP": "ADP, Inc.",
    "ICE": "Intercontinental Exchange",
    "SCCO": "Southern Copper Corporation",
    "600362.SS": "Jiangxi Copper",
    "002475.SZ": "Luxshare",
    "DE": "John Deere",
    "ETN": "Eaton Corporation",
    "PH": "Parker Hannifin",
    "KEP": "Korea Electric Power Corporation",
    "0883.HK": "CNOOC Limited",
    "EPD": "Enterprise Products Partners",
    "E": "Eni",
    "PKN.WA": "Orlen",
    "PTT-R.BK": "PTT Public Company Limited",
    "ONGC": "Oil and Natural Gas Corporation",
    "ONGC.NS": "Oil and Natural Gas Corporation",
    "ORA.PA": "Orange S.A.",
    "601628.SS": "China Life Insurance Company",
    "601318.SS": "Ping An Insurance",
    "CB": "Chubb Limited",
    "601319.SS": "People's Insurance Company of China",
    "8725.T": "MS&AD Insurance Group",
    "8750.T": "Dai-ichi Life",
    "LICI.NS": "Life Insurance Corporation of India",
    "3382.T": "Seven & I Holdings",
    "CTSH": "Cognizant",
    "8058.T": "Mitsubishi Corporation",
    "CNC": "Centene Corporation",
    "601668.SS": "China State Construction Engineering Corporation",
    "601669.SS": "Power Construction Corporation of China",
    "JBS": "JBS S.A.",
    "BG": "Bunge Global",
    "INGM": "Ingram Micro",
    "STRIPE": "Stripe, Inc.",
    "RAMP": "Ramp (company)",
    "RIPPLING": "Rippling (company)",
    "PERPLEXITY": "Perplexity AI",
}


def missing():
    jobs = [
        dict(
            c,
            blurb={
                "url": "https://en.wikipedia.org/wiki/"
                + quote(TITLES.get(c["id"], c["name"]).replace(" ", "_"), safe="(),")
            },
        )
        for c in companies
        if not c.get("blurb")
    ]
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        list(pool.map(wiki, jobs))


def read_table(t):
    rows = []
    for r in t.xpath(".//tr"):
        cells = r.xpath("td|th")
        if not cells:
            continue
        name = clean(
            "".join(cells[0].xpath('.//text()[not(ancestor::*[@aria-hidden="true"])]'))
        )
        rows.append([name] + [clean(v.text_content()) for v in cells[1:]])
    return rows


def number(s):
    if re.fullmatch(r"-?[0-9,]+(?:\.\d+)?", s):
        return float(s.replace(",", ""))


def annual(d):
    unit = re.search(r"in millions ([A-Z]{3})\.", d.text_content())
    if not unit:
        return {}
    tables = {
        t.xpath("preceding::h2[1]")[0].text_content(): read_table(t)
        for t in d.xpath("//table")
        if t.xpath("preceding::h2[1]")
    }
    profit = tables.get("Revenue & Profits")
    if not profit:
        return {}
    info = {}
    for i, period in enumerate(profit[0]):
        if not re.fullmatch(r"FY 20\d\d", period):
            continue
        if (
            not datetime.date.today().year - 2
            <= int(period[-4:])
            <= datetime.date.today().year
        ):
            continue
        entries = {r[0]: number(r[i]) for r in profit[2:] if len(r) > i}
        total = entries.get("Revenue")
        if not total or total <= 0:
            continue
        if not info:
            info = dict(
                period=period,
                currency=unit[1],
                total=total,
                net=entries.get("Net Income"),
            )
        rows = tables.get("Revenue by Segment")
        if not rows or period not in rows[0]:
            continue
        j = rows[0].index(period)
        if rows[1][j] != profit[1][i]:
            continue
        parts = []
        for r in rows[2:]:
            if (
                len(r) <= j
                or r[0].endswith(" Growth")
                or r[0] in ("Revenue (Total)", "Total Revenue", "Revenue")
            ):
                continue
            n = number(r[j])
            if n:
                parts.append([r[0], n])
        if len([n for _, n in parts if n > 0]) < 2:
            continue
        if abs(sum(n for _, n in parts) - total) > max(
            0.5 * len(parts), total * 0.0003
        ):
            continue
        if len(set(k for k, _ in parts)) != len(parts):
            continue
        return dict(
            period=period,
            currency=unit[1],
            total=total,
            net=entries.get("Net Income"),
            parts=sorted(parts, key=lambda a: -a[1]),
        )
    return info


def metadata(d):
    data = {}
    for r in d.xpath("//tr[count(td)=2]"):
        k, v = [clean(el.text_content()) for el in r.xpath("td")]
        if k in ["Exchange", "CEO", "Founded", "Website"] and v and v != "-":
            data[k] = v
    return data


HISTORY = {
    "NFLX": ("Reed Hastings, Marc Randolph", "1997", "https://en.wikipedia.org/wiki/Netflix%2C_Inc."),
    "ZM": ("Eric Yuan", "2011", "https://www.zoom.com/en/about/"),
    "LLY": ("Colonel Eli Lilly", "1876", "https://www.lilly.com/eu/about-lilly"),
    "MAR": ("J. Willard Marriott, Alice S. Marriott", "1927", "https://www.marriott.com/en-gb/culture-and-values/marriott-family-history.mi"),
}


def snapshot():
    out = ROOT / "scripts" / "company-facts.json"
    old = json.loads(out.read_text(encoding="utf8")) if out.exists() else {}
    result = {}
    for c in companies:
        key = c["id"]
        wiki_file = CACHE / (key + "-wiki")
        item = old.get(key, {}).copy()
        if wiki_file.exists():
            w = json.loads(wiki_file.read_text(encoding="utf8"))
            if w.get("year") and int(w["year"]) > datetime.date.today().year:
                w.pop("year")
            for k in ("hq", "founders"):
                if k in w:
                    value = re.split(r"\s*\((?:see|note|as )", w[k], flags=re.I)[
                        0
                    ].rstrip(" ,")
                    if (
                        re.search(
                            r"[{}|§]|\d{4}|\b(?:see|ref|citation|million)\b",
                            value,
                            re.I,
                        )
                        or not value
                    ):
                        w.pop(k)
                    else:
                        w[k] = value
            if key == "005930.KS":
                w["year"] = "1969"
            if key == "KEP":
                w.pop("year", None)
            if w.get("founders"):
                w["founders"] = w["founders"].replace(" ,", ",").replace(",,", ",")
            item.update(w)
        profile = CACHE / (key + "-company")
        report = CACHE / (key + "-financials")
        if profile.exists():
            doc = html.fromstring(profile.read_bytes().decode())
            meta = metadata(doc)
            title = doc.xpath("string(//title)")
            name = re.sub("[^a-z0-9]", "", c["name"].lower())
            match = (
                name in re.sub("[^a-z0-9]", "", title.lower())
                or c["domain"].lower() in meta.get("Website", "").lower()
            )
            if not match and key not in VERIFIED:
                print("review", key, c["name"], title[:50], meta.get("Website", ""))
            if match or key in VERIFIED:
                item["profile"] = page(c) + "company/"
                if "Founded" in meta and re.fullmatch(r"\d{4}", meta["Founded"]):
                    item.setdefault("year", meta["Founded"])
                if report.exists():
                    doc = html.fromstring(report.read_bytes().decode())
                    try:
                        entry = annual(doc)
                    except (IndexError, ValueError):
                        entry = {}
                    if entry:
                        entry.update(
                            url=page(c) + "financials/",
                            checked=datetime.date.fromtimestamp(
                                report.stat().st_mtime
                            ).isoformat(),
                        )
                        if "parts" in entry or not item.get("annual", {}).get("parts"):
                            item["annual"] = entry
        if key == "005930.KS":
            item["year"] = "1969"
        if key == "KEP":
            item.pop("year", None)
        if key in HISTORY:
            item["founders"], item["year"], item["history"] = HISTORY[key]
        for k in ("hq", "ceo"):
            item.pop(k, None)
        if item:
            result[key] = item
    print(
        "Records",
        len(result),
        "Founders",
        sum("founders" in a for a in result.values()),
        "Year",
        sum("year" in a for a in result.values()),
        "Annual",
        sum("annual" in a for a in result.values()),
        "Splits",
        sum("parts" in a.get("annual", {}) for a in result.values()),
    )
    temp = out.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf8")
    temp.replace(out)


VERIFIED = set(
    "BG INGM 2317.TW 1398.HK NU SPCX BN 0267.HK 000880.KS BUD FMX BX SYK ITX.MC RMS.PA 600362.SS UNP 600028.SS MUV2.DE 601319.SS 8750.T 300750.SZ 8058.T ACS.MC 601669.SS".split()
)
if __name__ == "__main__":
    import sys

    if "--cached" not in sys.argv:
        fetch()
    if "--history" in sys.argv:
        wiki_all()
        missing()
    snapshot()
