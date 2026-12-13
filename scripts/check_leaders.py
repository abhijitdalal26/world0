"""Compare the leaders listed in src/leadership.json with Wikidata's current CEO.

Run:  python scripts/check_leaders.py

Writes output/leader-check.txt. It never edits the roster: a different CEO on
Wikidata is a prompt for a person to confirm the change, because Wikidata can
lag behind or be edited wrongly. Exit code is always 0 so a lagging source
never blocks the daily publish.
"""
import json, re, unicodedata
from pathlib import Path
import requests

base = Path(__file__).resolve().parents[1]
head = {"User-Agent": "World0-refresh/1.0 (open-source island map; leader check)"}
roster = json.loads((base / "src" / "leadership.json").read_text(encoding="utf8"))["people"]
blurbs = json.loads((base / "scripts" / "blurbs.json").read_text(encoding="utf8"))


def fold(name):
    name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", "", name).split()


def same(a, b):
    x, y = fold(a), fold(b)
    return bool(x and y and x[-1] == y[-1] and x[0][:3] == y[0][:3])


def api(url, **params):
    r = requests.get(url, params=params, headers=head, timeout=25)
    r.raise_for_status()
    return r.json()


def current_ceos(title):
    pages = api("https://en.wikipedia.org/w/api.php", action="query", prop="pageprops",
                titles=title, ppprop="wikibase_item", format="json")["query"]["pages"]
    item = next(iter(pages.values())).get("pageprops", {}).get("wikibase_item")
    if not item:
        return None
    claims = api(f"https://www.wikidata.org/wiki/Special:EntityData/{item}.json")["entities"][item]["claims"]
    ids = [c["mainsnak"]["datavalue"]["value"]["id"] for c in claims.get("P169", [])
           if "P582" not in c.get("qualifiers", {}) and c["mainsnak"].get("datavalue")]
    if not ids:
        return []
    labels = api("https://www.wikidata.org/w/api.php", action="wbgetentities", ids="|".join(ids),
                 props="labels", languages="en", format="json")["entities"]
    return [e["labels"]["en"]["value"] for e in labels.values() if "en" in e.get("labels", {})]


lines = []
for company, people in sorted(roster.items()):
    title = blurbs.get(company, {}).get("title")
    if not title:
        lines.append(f"SKIP   {company}: no matched Wikipedia article")
        continue
    try:
        ceos = current_ceos(title)
    except requests.RequestException as e:
        lines.append(f"SKIP   {company}: {e}")
        continue
    if not ceos:
        lines.append(f"SKIP   {company}: Wikidata lists no current CEO")
        continue
    names = [p["name"] for p in people]
    if any(same(n, c) for n in names for c in ceos):
        lines.append(f"OK     {company}: {', '.join(ceos)}")
    else:
        lines.append(f"REVIEW {company}: Wikidata says {', '.join(ceos)}; site lists {', '.join(names)}")
out = base / "output"
out.mkdir(exist_ok=True)
(out / "leader-check.txt").write_text("\n".join(lines) + "\n", encoding="utf8")
print("\n".join(lines))
review = [l for l in lines if l.startswith("REVIEW")]
print(f"\n{len(review)} to review of {len(lines)} checked")
