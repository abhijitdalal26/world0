"""European Single Electronic Format reports, matched by legal entity identifier."""
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
import json
from decimal import Decimal
from pathlib import Path
import re
import time
import requests
from lxml import html

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache/esef"
BASE = "https://filings.xbrl.org"
LEIS = json.loads((ROOT / "scripts/europe-lei.json").read_text())
HEADERS = {"User-Agent": "World0/1.0 https://github.com/abhijitdalal26/world0/issues"}


def fetch(path, dest, cached):
    if not path.startswith("/") or ".." in path:
        return
    if not dest.exists() or not cached:
        time.sleep(.8)
        try:
            r = requests.get(BASE + path, timeout=75, headers=HEADERS)
            r.raise_for_status()
            data = r.json()
            if "data" in data or "facts" in data:
                tmp = dest.with_suffix(".part")
                tmp.write_bytes(r.content)
                tmp.replace(dest)
        except (requests.RequestException, ValueError):
            pass
    if dest.exists():
        try:
            return json.loads(dest.read_bytes())
        except ValueError:
            return None


def reports(cached=False, prior=False):
    CACHE.mkdir(exist_ok=True, parents=True)
    today = date.today()
    eligible = set(LEIS.values())
    by_lei = {}
    for yr in range(today.year, today.year-3, -1):
        index = fetch(f"/indexes/filings-{yr}.json", CACHE/f"{yr}.json", cached)
        for row in (index or {}).get("data", []):
            info = row["attributes"]
            lei = info["fxo_id"][:20]
            if (lei not in eligible or not info.get("json_url") or not info.get("report_url")
                    or info["period_end"] > today.isoformat() ):
                continue
            if not re.fullmatch("[A-Z0-9-]+",info["fxo_id"]):
                continue
            periods=by_lei.setdefault(lei,{})
            end=info["period_end"]
            if end not in periods or (info.get("error_count") or 0)<(periods[end].get("error_count") or 0):
                periods[end]=info
    jobs={}
    for key,lei in LEIS.items():
        filings=by_lei.get(lei,{})
        periods=sorted(filings,reverse=True)
        if len(periods)>int(prior):
            jobs[key]=filings[periods[int(prior)]]
    return jobs



REVENUE = re.compile(r"^(?:(?:total |net |external |consolidated |third.party )*(?:sales|turnover|revenues?)\b|third.party$|chiffre d.affaires|ventes|ventas|hors groupe|ricavi|produits liés à toutes les activités)", re.I)
REGIONS = re.compile(r"\b(?:états-unis|estados unidos|australia|españa|asia|asie|europe|afrique|africa|emea|americas?|amérique|international|pacific|world|monde|united states|usa|uk|france|germany|spain|italy|españa|latam|apac)\b",re.I)


def number(text):
    # European tables often include tenths of a million. Keep the
    # fractional part until we restore the scale in table_views.
    if re.fullmatch(r"(?:\d{1,3}(?:[ .]\d{3})*|\d+),\d{1,2}", text):
        return Decimal(text.replace(" ","").replace(".","").replace(",","."))
    if re.fullmatch(r"(?:\d{1,3}(?:,\d{3})*|\d+)\.\d{1,2}", text):
        return Decimal(text.replace(",",""))
    if text in ("–","—","-","−"):
        return 0
    if re.fullmatch(r"(?:\d{1,3}(?:[ .,]\d{3})+|\d+)",text):
        return int(re.sub(r"\D","",text))


def clean(text):
    text = re.sub(r"^(?:[€$£]\s*(?:million|m)\s*|[\d ]{4}\s+)", "",text,flags=re.I)
    text = {"États-Unis":"United States","Amériques hors États-Unis":"Americas excluding the US",
            "Europe, Moyen- Orient et Afrique hors France":"Europe, Middle East and Africa excluding France",
            "Produits Professionnels":"Professional products", "Produits Grand Public":"Consumer products",
            "Luxe":"Luxury", "Beauté Dermatologique":"Dermatological beauty", "l'énergie": "Energy management", "industriels": "Industrial automation",
            "AUTRES":"Other countries", "ÉTATS-UNIS":"United States","FRANCE":"France",
            "Estados Unidos":"United States","España":"Spain","Resto":"Other countries",
            "Canadá":"Canada","Alemania":"Germany","Reino Unido":"United Kingdom",
            "Amérique du Nord":"North America","Amérique latine":"Latin America",
            "Asie-Pacifique":"Asia Pacific","Amérique du Sud":"South America",
            "Autres Union européenne":"Other EU countries","Belgique":"Belgium",
            "Afrique":"Africa","Autres pays d'Europe":"Other European countries",
            "Asie, Moyen-Orient et Océanie":"Asia, Middle East and Oceania",
            "Financement des ventes":"Sales financing","Services de Mobilité":"Mobility services",
            "Équipements & Défense":"Equipment and defense","Holding et autres":"Holding and other",
            "Mode et Maroquinerie":"Fashion and leather goods","Distribution sélective":"Selective retailing",
            "Montres et Joaillerie":"Watches and jewelry","Parfums et Cosmétiques":"Perfumes and cosmetics",
            "Vins et Spiritueux":"Wines and spirits","Autres et Holdings":"Other and holding companies",
            "Europe hors France":"Europe excluding France","Reste du monde":"Rest of the world",
            "France et déchets spéciaux Europe":"France and European hazardous waste",
            "Technologies de l'eau":"Water technologies","Autres":"Other",
            "Global Gas & LNG Portfolio e Power":"Global gas, LNG and power",
            "Refining e Chimica":"Refining and chemicals","Corporate e Altre attività":"Corporate and other activities",
            "Services de restauration":"Food services","Services de Facilities Management":"Facilities management",
            "Automobile":"Automotive","Amériques":"Americas","Eurasie":"Eurasia",
            "Asie Pacifique":"Asia Pacific","Afrique Moyen-Orient":"Africa and Middle East"}.get(text,text)
    return re.sub(r"\s*(?:\([a-z0-9]+\)|\s+\d{1,2})$", "",text).strip()


def table_views(rows, totals):
    """Match the full consolidated amount, then verify an entire row or column."""
    for j,row in enumerate(rows):
        if len(row)<3 or not (REVENUE.match(row[0]) or row[0].lower().startswith("total")):
            continue
        nums = [number(x) for x in row[1:]]
        for end,(unit,total) in totals.items():
            for scale in (1000000,1000,1):
                scaled = Decimal(total)/scale
                if scaled not in nums:
                    continue
                index = nums.index(scaled)
                if REVENUE.match(row[0]) and None not in nums and all(row):
                    for header in reversed(rows[:min(6,j)]):
                        if any("millions" in h.lower() for h in header[-len(nums):]) or len(header) not in (len(nums),len(row)):
                            continue
                        labels = header[-len(nums):]
                        if len(header)==len(nums) and re.search(r"weeks ended|notes?",header[0],re.I):
                            continue
                        yield end, [(clean(n),v*scale) for i,(n,v) in enumerate(zip(labels,nums)) if v and i!=index]
                if j<2 or index>3:
                    continue
                # Vertical lists of locations / business lines, one column per year.
                pairs=[]
                for previous in reversed(rows[:j]):
                    if not previous or not previous[0] or len(previous)!=len(row) or previous[0].lower().startswith("total"):
                        break
                    v=number(previous[index+1])
                    if v is None or re.fullmatch(r"\d+",previous[0]):
                        break
                    if v:
                        pairs.append((clean(previous[0]),v*scale))
                yield end,pairs


def parse(doc,lei):
    totals, texts = {}, set()
    for fact in doc["facts"].values():
        d=fact.get("dimensions",{})
        if d.get("entity","").split(":")[-1]!=lei:
            continue
        tag=d.get("concept","").split(":")[-1]
        value=fact.get("value")
        if not value:
            continue
        if tag in ("Revenue","RevenueFromContractsWithCustomers") and len(d)==4:
            try:
                start,stop=(date.fromisoformat(t[:10]) for t in d["period"].split("/"))
                unit=d["unit"].split(":")[-1]
                end=(stop-timedelta(days=1)).isoformat()
                if 350 <= (stop-start).days <= 379 and re.fullmatch("[A-Z]{3}",unit) and float(value)>0:
                    if tag=="Revenue" or end not in totals:
                        totals[end]=(unit,int(float(value)))
            except (ValueError, KeyError, OverflowError):
                continue
        elif re.search("segment|geographic|disaggregationofrevenue|disclosureofrevenue",tag,re.I) and len(value)>100:
            texts.add(value)
    years={}
    def accept(end,pairs):
        unit,total=totals[end]
        if any(v != int(v) or v <= 0 for _,v in pairs):
            return
        pairs = [(n,int(v)) for n,v in pairs]
        if len(pairs)<2 or len(pairs)>24 or len(set(n.lower() for n,v in pairs))!=len(pairs):
            return
        if abs(sum(v for n,v in pairs)-total)>total*.001:
            return
        if any(len(n)>65 or not re.search(r"[^\W\d_]{2}",n) or re.search(
                r"\b(?:total|weeks?|ended|20[0-9]{2}|milli[oa]ns?|adjustments?|underlying|exchange|eliminations?|consolidated|notes?|sales|revenues?|restated|IFRS|progression|variation|marge|chiffre|other income)\b",n,re.I) for n,v in pairs):
            return
        kind="regions" if sum(bool(REGIONS.search(n)) for n,v in pairs)>=2 else "business"
        if any(re.search("Water technologies|Sustainable solutions|Mining$|hazardous waste|Maserati",n,re.I) for n,v in pairs):
            kind="business"
        data=years.setdefault(end,dict(currency=unit,total=total))
        if len(data.get(kind,[]))<len(pairs):
            data[kind]=sorted(pairs,key=lambda p:-p[1])
    for text in sorted(texts):
        doc=html.fromstring(text)
        for table in doc.xpath("descendant-or-self::table"):
            rows=[]
            for row in table.xpath(".//tr"):
                cells=[" ".join(c.text_content().split()) for c in row.xpath("./td|./th")]
                cells=[c for c in cells if not re.fullmatch(r"\[[A-Z]\]",c)]
                if cells:
                    rows.append(cells)
            compact = [[c for c in row if c] for row in rows]
            for end,pairs in table_views(compact,totals):
                accept(end,pairs)
            for end,pairs in table_views(rows,totals):
                accept(end,pairs)
        # Some ESEF renderers position all cells as spans. Read an explicitly
        # delimited consolidated segment line only when each amount reconciles.
        plain=" ".join(doc.text_content().split())
        for m in re.finditer(r"Airbus Airbus Helicopters Airbus Defence and Space Eliminations Airbus Consolidated.{0,220}?\bRevenue ([\d,]+) ([\d,]+) ([\d,]+) 0 ([\d,]+)",plain):
            for end,(_,total) in totals.items():
                if number(m[4])==total/1e6 and all(number(x) for x in m.groups()):
                    accept(end,[(n,number(v)*1000000) for n,v in zip(["Airbus","Airbus Helicopters","Airbus Defence and Space"],m.groups())])
    return dict(sorted(years.items(),reverse=True)[:3])


def collect(cached=False):
    jobs=reports(cached)
    def read(pair):
        key,info=pair
        path=CACHE/(info["fxo_id"]+".json")
        if cached and not path.exists():
            return
        try:
            doc=fetch(info["json_url"],path,True)
            if doc and (years:=parse(doc,LEIS[key])):
                return key, dict(url=BASE+"/filing/"+info["fxo_id"],years=years,provider="ESEF")
        except (KeyError, ValueError, TypeError, html.etree.ParserError):
            print("Skipping invalid report",key)
    with ThreadPoolExecutor(3) as pool:
        results=dict(result for result in pool.map(read,jobs.items()) if result)
        older=reports(True,prior=True)
        fallback=[(key,info) for key,info in older.items() if key not in results]
        results.update(result for result in pool.map(read,fallback) if result)
        return results
