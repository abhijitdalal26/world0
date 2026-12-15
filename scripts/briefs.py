"""Refresh the company founding history displayed on the island sidebar."""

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


HISTORY = {
    "NFLX": (
        "Reed Hastings, Marc Randolph",
        "1997",
        "https://en.wikipedia.org/wiki/Netflix%2C_Inc.",
    ),
    "ZM": ("Eric Yuan", "2011", "https://www.zoom.com/en/about/"),
    "LLY": ("Colonel Eli Lilly", "1876", "https://www.lilly.com/eu/about-lilly"),
    "MAR": (
        "J. Willard Marriott, Alice S. Marriott",
        "1927",
        "https://www.marriott.com/en-gb/culture-and-values/marriott-family-history.mi",
    ),
}


ORIGINS = {
    "KO": {
        "year": "1892",
        "founders": "Asa Griggs Candler",
        "history": "https://en.wikipedia.org/wiki/The_Coca-Cola_Company",
    },
    "AXP": {
        "year": "1850",
        "founders": "Henry Wells, William G. Fargo, John Warren Butterfield",
        "history": "https://en.wikipedia.org/wiki/American_Express",
    },
    "VRTX": {
        "year": "1989",
        "founders": "Joshua Boger, Kevin J. Kinsella",
        "history": "https://en.wikipedia.org/wiki/Vertex_Pharmaceuticals",
    },
    "MDT": {
        "year": "1949",
        "founders": "Earl Bakken, Palmer Hermundslie",
        "history": "https://en.wikipedia.org/wiki/Medtronic",
    },
    "ISRG": {
        "year": "1995",
        "founders": "Frederic Moll, John Freund, Robert Younge",
        "history": "https://en.wikipedia.org/wiki/Intuitive_Surgical",
    },
    "CPG.L": {
        "year": "1941",
        "founders": "Jack Bateman",
        "history": "https://en.wikipedia.org/wiki/Compass_Group",
    },
    "WELL": {
        "year": "1970",
        "founders": "Frederic D. Wolfe, Bruce Thompson",
        "history": "https://en.wikipedia.org/wiki/Welltower",
    },
    "6861.T": {
        "year": "1974",
        "founders": "Takemitsu Takizaki",
        "history": "https://en.wikipedia.org/wiki/Keyence",
    },
    "PGR": {
        "year": "1937",
        "founders": "Jack Green, Joseph M. Lewis",
        "history": "https://en.wikipedia.org/wiki/Progressive_Corporation",
    },
    "MRSH": {
        "year": "1905",
        "founders": "Henry W. Marsh, Donald R. McLennan",
        "history": "https://en.wikipedia.org/wiki/Marsh_McLennan",
    },
    "MUV2.DE": {
        "year": "1880",
        "founders": "Carl von Thieme, Wilhelm von Finck, Theodor von Cramer-Klett",
        "history": "https://en.wikipedia.org/wiki/Munich_Re",
    },
    "6098.T": {
        "year": "1960",
        "founders": "Hiromasa Ezoe",
        "history": "https://en.wikipedia.org/wiki/Recruit_(company)",
    },
    "SECU-B.ST": {
        "year": "1934",
        "founders": "Erik Philip-Sörensen",
        "history": "https://en.wikipedia.org/wiki/Securitas_AB",
    },
    "INGM": {
        "year": "1979",
        "founders": "Geza Czige, Lorraine Mecca",
        "history": "https://en.wikipedia.org/wiki/Ingram_Micro",
    },
    "VALE": {
        "year": "1942",
        "founders": "Brazilian federal government",
        "history": "https://en.wikipedia.org/wiki/Vale_S.A.",
    },
    "CBA.AX": {
        "year": "1911",
        "founders": "Australian government",
        "history": "https://en.wikipedia.org/wiki/Commonwealth_Bank",
    },
    "D05.SI": {
        "year": "1968",
        "founders": "Government of Singapore",
        "history": "https://en.wikipedia.org/wiki/DBS_Bank",
    },
    "JPM": {
        "year": "2000",
        "origin": "Merger of J.P. Morgan & Co. and Chase Manhattan",
        "history": "https://en.wikipedia.org/wiki/JPMorgan_Chase",
    },
    "BAC": {
        "year": "1998",
        "origin": "Merger of BankAmerica and NationsBank",
        "history": "https://en.wikipedia.org/wiki/Bank_of_America",
    },
    "AZN": {
        "year": "1999",
        "origin": "Merger of Astra and Zeneca",
        "history": "https://en.wikipedia.org/wiki/AstraZeneca",
    },
    "ITUB": {
        "year": "2008",
        "origin": "Merger of Banco Itaú and Unibanco",
        "history": "https://en.wikipedia.org/wiki/Ita%C3%BA_Unibanco",
    },
    "IFX.DE": {
        "year": "1999",
        "origin": "Separated from Siemens",
        "history": "https://en.wikipedia.org/wiki/Infineon_Technologies",
    },
    "LTM": {
        "year": "2012",
        "origin": "Combination of LAN Airlines and TAM",
        "history": "https://en.wikipedia.org/wiki/LATAM_Airlines",
    },
    "KLAC": {
        "year": "1997",
        "origin": "Merger of KLA Instruments and Tencor Instruments",
        "history": "https://en.wikipedia.org/wiki/KLA_Corporation",
    },
    "ABBV": {
        "year": "2013",
        "origin": "Separated from Abbott Laboratories",
        "history": "https://en.wikipedia.org/wiki/AbbVie",
    },
    "NVO": {
        "year": "1989",
        "origin": "Merger of Novo Industri and Nordisk Gentofte",
        "history": "https://en.wikipedia.org/wiki/Novo_(company)",
    },
    "GSK": {
        "year": "2000",
        "origin": "Merger of Glaxo Wellcome and SmithKline Beecham",
        "history": "https://en.wikipedia.org/wiki/GSK_plc",
    },
    "MUFG": {
        "year": "2005",
        "origin": "Merger of Mitsubishi Tokyo Financial Group and UFJ Holdings",
        "history": "https://en.wikipedia.org/wiki/MUFG",
    },
    "C": {
        "year": "1998",
        "origin": "Merger of Citicorp and Travelers Group",
        "history": "https://en.wikipedia.org/wiki/Citigroup",
    },
    "TD": {
        "year": "1955",
        "origin": "Merger of the Bank of Toronto and the Dominion Bank",
        "history": "https://en.wikipedia.org/wiki/Toronto-Dominion_Bank",
    },
    "UBS": {
        "year": "1998",
        "origin": "Merger of Union Bank of Switzerland and Swiss Bank Corporation",
        "history": "https://en.wikipedia.org/wiki/UBS",
    },
    "ISP.MI": {
        "year": "2007",
        "origin": "Merger of Banca Intesa and Sanpaolo IMI",
        "history": "https://en.wikipedia.org/wiki/Intesa_Sanpaolo",
    },
    "LMT": {
        "year": "1995",
        "origin": "Merger of Lockheed and Martin Marietta",
        "history": "https://en.wikipedia.org/wiki/Lockheed_Martin",
    },
    "TMO": {
        "year": "2006",
        "origin": "Merger of Thermo Electron and Fisher Scientific",
        "history": "https://en.wikipedia.org/wiki/Thermo_Fisher_Scientific",
    },
    "EL.PA": {
        "year": "2018",
        "origin": "Combination of Essilor and Luxottica",
        "history": "https://en.wikipedia.org/wiki/EssilorLuxottica",
    },
    "ABBN.SW": {
        "year": "1988",
        "origin": "Merger of ASEA and Brown, Boveri & Cie",
        "history": "https://en.wikipedia.org/wiki/ABB",
    },
    "ENR.F": {
        "year": "2020",
        "origin": "Separated from Siemens",
        "history": "https://en.wikipedia.org/wiki/Siemens_Energy",
    },
    "IBE.MC": {
        "year": "1992",
        "origin": "Merger of Hidroeléctrica Española and Iberduero",
        "history": "https://en.wikipedia.org/wiki/Iberdrola",
    },
    "ENGI.PA": {
        "year": "2008",
        "origin": "Merger of Gaz de France and Suez",
        "history": "https://en.wikipedia.org/wiki/Engie",
    },
    "EOAN.DE": {
        "year": "2000",
        "origin": "Merger of VEBA and VIAG",
        "history": "https://en.wikipedia.org/wiki/E.ON",
    },
    "UN0.DE": {
        "year": "2016",
        "origin": "Separated from E.ON",
        "history": "https://en.wikipedia.org/wiki/Uniper",
    },
    "AD.AS": {
        "year": "2016",
        "origin": "Merger of Ahold and Delhaize Group",
        "history": "https://en.wikipedia.org/wiki/Ahold_Delhaize",
    },
    "ELV": {
        "year": "2004",
        "origin": "Merger of Anthem and WellPoint Health Networks",
        "history": "https://en.wikipedia.org/wiki/Elevance_Health",
    },
    "COR": {
        "year": "2001",
        "origin": "Merger of AmeriSource Health and Bergen Brunswig",
        "history": "https://en.wikipedia.org/wiki/Cencora",
    },
    "STLA": {
        "year": "2021",
        "origin": "Merger of PSA Group and Fiat Chrysler Automobiles",
        "history": "https://en.wikipedia.org/wiki/Stellantis",
    },
    "HPQ": {
        "year": "2015",
        "origin": "Separated from Hewlett-Packard",
        "history": "https://en.wikipedia.org/wiki/HP_Inc.",
    },
    "SNX": {
        "year": "2021",
        "origin": "Merger of Synnex and Tech Data",
        "history": "https://en.wikipedia.org/wiki/TD_Synnex",
    },
}


# Use the mapped entity's formation date when articles also list predecessors.
FORMATIONS = {
    "BRK-B": ("1955", "Merger of Berkshire Fine Spinning Associates and Hathaway Manufacturing"),
    "ARM": ("1990", "Joint venture of Acorn Computers, Apple and VLSI Technology"),
    "XOM": ("1999", "Merger of Exxon and Mobil"),
    "GEV": ("2024", "Separated from General Electric"),
    "RTX": ("2020", "Merger of Raytheon and United Technologies’ aerospace businesses"),
    "PEP": ("1965", "Merger of Pepsi-Cola and Frito-Lay"),
    "NVS": ("1996", "Merger of Ciba-Geigy and Sandoz"),
    "MRK": ("1891", "Established as the US subsidiary of Merck in Germany"),
    "000660.KS": ("1983", "Began as Hyundai Electronics"),
    "601988.SS": ("1912", "Formed from the former Da-Qing Bank"),
    "WFC": ("1998", "Merger of Norwest and Wells Fargo"),
    "COP": ("2002", "Merger of Conoco and Phillips Petroleum"),
    "PSX": ("2012", "Separated from ConocoPhillips"),
    "7201.T": ("1933", "Established as Jidosha Seizo, renamed Nissan Motor in 1934"),
}
FOUNDING_YEARS = {"WOW.AX": "1924", "F": "1903", "005380.KS": "1967", "002594.SZ": "1995", "005930.KS": "1969"}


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
        if key == "005930.KS":
            item["year"] = "1969"
        if key == "KEP":
            item.pop("year", None)
        if key in HISTORY:
            item["founders"], item["year"], item["history"] = HISTORY[key]
        item.update(ORIGINS.get(key, {}))
        if key in FOUNDING_YEARS:
            item["year"] = FOUNDING_YEARS[key]
        if key in FORMATIONS:
            item["year"], item["origin"] = FORMATIONS[key]
        if "origin" in item:
            item.pop("founders", None)
        if key == "MRK":
            item["wiki"] = "https://en.wikipedia.org/wiki/Merck_%26_Co."
        if key == "ARM":
            item["history"] = "https://support.arm.com/documentation/den0013/latest/Introduction/History"
        if key == "OPENAI":
            item["founders"] = "Sam Altman, Elon Musk, Greg Brockman, Ilya Sutskever, Trevor Blackwell, Vicki Cheung, Andrej Karpathy, Durk Kingma, John Schulman, Pamela Vagata, Wojciech Zaremba"
            item["history"] = "https://openai.com/index/introducing-openai/"
        hq = re.split(r"\s*\d+°", item.get("hq", ""))[0].strip(" ,")
        if "," in hq and not re.search(r"registered office|\band\b|;|\(|\)|\[|\]|°|remote|formerly", hq, re.I):
            item["hq"] = re.sub(r"\s+,", ",", hq)
        else:
            item.pop("hq", None)
        if key == "NVDA":
            item["hq"] = "2788 San Tomas Expressway, Santa Clara, CA 95051, USA"
            item["hqSource"] = "https://www.nvidia.com/en-us/contact/"
        for k in ("ceo", "annual", "profile"):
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
    )
    temp = out.with_suffix(".tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf8")
    temp.replace(out)


if __name__ == "__main__":
    import sys

    if "--cached" not in sys.argv:
        wiki_all()
        missing()
    snapshot()
