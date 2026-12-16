"""Regenerate the standalone local snapshot. Run from any working directory."""
import csv, json, math, os, sys, html
from pathlib import Path
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
import requests

base=Path(__file__).resolve().parents[1]
cache=base/'.cache'
cache.mkdir(exist_ok=True)
site='https://companiesmarketcap.com/'
feeds={
 'revenue':('largest-companies-by-revenue/','revenue_ttm'),
 'market':('','marketcap'),
 'staff':('largest-companies-by-number-of-employees/','employees_count'),
 'earnings':('most-profitable-companies/','earnings_ttm')}
def market_positions(rows):
    """Rank the full positive-cap feed before selecting the World0 subset."""
    by_country = {}
    result = {}
    ordered = sorted((row for row in rows if float(row["marketcap"]) > 0),
                     key=lambda row: -float(row["marketcap"]))
    for row in ordered:
        country = html.unescape(row["country"])
        group = by_country.setdefault(country, [])
        group.append(row)
        result[row["Symbol"]] = dict(globalRank=int(row["Rank"]), globalCount=len(ordered),
                                     countryRank=len(group))
    for group in by_country.values():
        for row in group:
            result[row["Symbol"]]["countryCount"] = len(group)
    return result


def build(cached=False):
    data={}
    timestamps=[]
    for name,(path,key) in feeds.items():
        file=cache/(name+'.csv')
        if not cached:
            r=requests.get(site+path+'?download=csv',timeout=30)
            r.raise_for_status()
            if key not in r.text[:150]: raise ValueError('CSV changed '+name)
            file.write_bytes(r.content)
        timestamps.append(file.stat().st_mtime)
        with file.open(encoding='utf-8-sig') as f:
            data[name]={row['Symbol']:row for row in csv.DictReader(f)}
    if max(timestamps)-min(timestamps)>600: raise ValueError('Incomplete batch')
    positions = market_positions(data['market'].values())
    companies=[]
    catalog=[]
    read=lambda name: json.loads((base/'scripts'/name).read_text(encoding='utf8'))
    sources=read('sources.json')
    for line in (base/'scripts/companies.txt').read_text(encoding='utf8').splitlines():
        if line.startswith('#'):
            sector=line[1:]
            continue
        symbol,name,domain,about,*divisions=line.split('|')
        catalog.append(dict(id=symbol,name=name,domain=domain,sector=sector,about=about,divisions=divisions))
    for company in catalog+read('extended.json'):
        symbol=company['id']
        numbers=[float(data[f][symbol][col]) for f,(_,col) in feeds.items()]
        if any(not math.isfinite(v) for v in numbers) or min(numbers[:2])<=0 or (numbers[2]<=0 and symbol not in {'ANT','688825.SS'}):
            raise ValueError('Missing value '+symbol)
        r,m,p,e=numbers
        row=data['market'][symbol]
        if symbol=='BNP.PA' and p<100000:
            p=180000
            company.update(note='Approx. 180,000 employees at year-end 2025 per BNP Paribas.',filing='https://group.bnpparibas/en/group')
        if symbol=='ANT' and (not p or r==4585000000):
            if not p: p=5300
            if r==4585000000:
                r=(4585+33242-2545)*1e6
                e=None
            company.update(note='IPO filing through September 2026. Where the feed lacks current coverage, TTM sales use the prior year plus nine months less the prior nine months. Workforce is approximate.',filing='https://www.sec.gov/Archives/edgar/data/2130357/000162828026068676/anthropicpbc-sx1ax1.htm')
        if symbol=='GOOG': company['aliases']=['Google DeepMind','Gemini','Android']
        if symbol=='SPCX': company['aliases']=['xAI','Grok']
        if symbol=='MSFT': company['aliases']=['GitHub','Activision Blizzard','Microsoft 365']
        if symbol=='AAPL': company['aliases']=['Beats','AirPods','iPad']
        if symbol=='AMZN': company['aliases']=['Twitch','Audible','Prime Video']
        if symbol=='META': company['aliases']=['Facebook','Oculus']
        companies.append(dict(**company,ranking=positions[symbol],country=html.unescape(row['country']),source=sources.get(symbol,site),
            revenue=r,value=m,people=int(p) or None,earnings=e,price=float(row['price (USD)'])))
    companies.extend(read('private.json'))
    reports = cache / 'filings.json'
    if reports.exists():
        filings = json.loads(reports.read_text(encoding="utf8"))
        for company in companies:
            if not company.get('private') and company['id'] in filings:
                company['report'] = filings[company['id']]
    products=read('products.json')
    product_sources=read('product-sources.json')
    for c in companies:
        items=products.get(c['id'],[])
        if not items or any(not isinstance(item,str) or not item.strip() for item in items):
            raise ValueError('Invalid product list for '+c['id'])
        c['products']=list(dict.fromkeys(items))
        if c['id'] in product_sources:
            c['productSource']=product_sources[c['id']]
    blurbs={}
    for name in ('blurbs.json','blurbs-manual.json'):  # written by scripts/describe.py; manual entries win
        file=base/'scripts'/name
        if file.exists(): blurbs.update(json.loads(file.read_text(encoding='utf8')))
    for c in companies:
        if c['id'] in blurbs: c['blurb']=blurbs[c['id']]
    routes=json.loads((base/'scripts/routes.json').read_text(encoding='utf8'))
    ids={c['id'] for c in companies}
    assert len(ids)==len(companies)>380 and all(r['from'] in ids and r['to'] in ids for r in routes)
    output=dict(fetched=datetime.fromtimestamp(min(timestamps),tz=timezone.utc).isoformat(),companies=companies,
                routes=routes,sources={k:site+v[0] for k,v in feeds.items()})
    tmp=cache/'world.tmp'
    tmp.write_text(json.dumps(output,ensure_ascii=False,allow_nan=False),encoding='utf8')
    os.replace(tmp,base/'public/world.json')
    print(output['fetched'],len(companies),'companies',len({c['country'] for c in companies}),'countries',len(routes),'routes',flush=True)
    return ids

def logos(ids):
    folder=base/'public/marks'
    folder.mkdir(exist_ok=True)
    def download(symbol):
        file=folder/(symbol+'.png')
        if file.exists(): return
        try:
            r=requests.get(site+'img/company-logos/64/'+symbol+'.png',timeout=14)
            if r.content.startswith(b'\x89PNG'): file.write_bytes(r.content)
            else: print('Check mark',symbol)
        except requests.RequestException: print('Unavailable',symbol)
    with ThreadPoolExecutor(4) as pool: list(pool.map(download,ids))

if __name__=='__main__':
    ids=build('--cached' in sys.argv)
    if '--logos' in sys.argv: logos(ids)
