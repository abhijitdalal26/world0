"""Compact USD monthly stock-price observations for the offline profile chart."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import html
import json
import math
from pathlib import Path
import re
import time

import requests

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'public/prices.json'


def parse(page, symbol):
    ticker = re.search(r'class="company-code">([^<]+)<', page)
    if not ticker or html.unescape(ticker[1]).strip() != symbol:
        raise ValueError('unconfirmed ticker')
    series = json.JSONDecoder().raw_decode(page.partition('data = ')[2].lstrip())[0]
    observations = {}
    for point in series:
        day = datetime.fromtimestamp(point['d'], timezone.utc).date()
        value = point['v']
        if not isinstance(value, (int, float)) or not math.isfinite(value) or value <= 0:
            continue
        observations[day.strftime('%Y-%m')] = [day.isoformat(), float(f'{value:.7g}')]
    if len(observations) < 2:
        raise ValueError('missing price history')
    return sorted(observations.values())[-62:]


def collect(c):
    url = c['source'].rstrip('/').rsplit('/', 1)[0] + '/stock-price-history/'
    time.sleep(.45)
    try:
        r = requests.get(url, timeout=12)
        r.raise_for_status()
        return c['id'], parse(r.text, c['id'])
    except (requests.RequestException, KeyError, TypeError, ValueError, OverflowError) as e:
        print(c['id'], e, flush=True)
        return c['id'], None


def build():
    world = json.loads((ROOT / 'public/world.json').read_text(encoding='utf8'))
    public = [c for c in world['companies'] if not c.get('private')]
    old = json.loads(OUTPUT.read_text()) if OUTPUT.exists() else {}
    data = {}
    with ThreadPoolExecutor(3) as pool:
        for symbol, series in pool.map(collect, public):
            prior = old.get(symbol)
            if prior and (not series or series[-1][0] < prior[-1][0]):
                series = prior
            if series:
                data[symbol] = series
    if len(data) < .8 * len(public):
        raise ValueError('incomplete price refresh')
    tmp = OUTPUT.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, separators=(',', ':'), sort_keys=True))
    tmp.replace(OUTPUT)
    print(len(data), 'price histories')


if __name__ == '__main__':
    build()
