"""Write short, sourced company descriptions from Wikipedia to scripts/blurbs.json.

Run:  python scripts/describe.py [--refresh] [ID ...]

Each entry keeps two short parts (an intro under 135 characters and one detail
sentence), the article title and URL, and the date it was checked. Wikipedia
text is CC BY-SA, so the page links back to the article. Anything the script
cannot match with confidence is left out and the site falls back to its own
catalog text. scripts/blurbs-manual.json overrides any entry by id.
"""
import json, re, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
import requests

base = Path(__file__).resolve().parents[1]
cache = base / ".cache" / "wiki"
cache.mkdir(parents=True, exist_ok=True)
head = {"User-Agent": "World0-refresh/1.0 (open-source island map; description refresh)"}
BUSINESS = re.compile(
    r"company|corporation|manufactur|conglomerate|bank|group|retail|brand|multinational|firm|"
    r"startup|provider|operator|developer|producer|airline|automaker|maker|lab|enterprise|"
    r"holding|supplier|insurer|insurance|chain|platform|service|business|exchange|network",
    re.I,
)
INTRO_MAX = 132
DETAIL_MAX = 230


def get(url, **params):
    key = cache / (re.sub(r"\W+", "_", url + json.dumps(params, sort_keys=True))[-180:] + ".json")
    if key.exists() and "--refresh" not in sys.argv:
        return json.loads(key.read_text(encoding="utf8"))
    if "--cached-only" in sys.argv:
        return {}
    for attempt in range(4):
        r = requests.get(url, params=params, headers=head, timeout=25)
        if r.status_code == 200:
            data = r.json()
            key.write_text(json.dumps(data), encoding="utf8")
            return data
        if r.status_code == 404:
            return {}
        wait = r.headers.get('retry-after', '')
        time.sleep(min(70, float(wait) if wait.isdigit() else 1.5 * (attempt + 1)))  # never cache a failure
    return {}


def words(text):
    return set(re.findall(r"[a-z0-9]+", text.lower())) - {"inc", "corp", "co", "the", "ltd", "plc", "group", "company"}


def summary(title):
    return get("https://en.wikipedia.org/api/rest_v1/page/summary/" + urllib.parse.quote(title.replace(" ", "_"), safe=""))


def plausible(c, s):
    if s.get("type") != "standard" or not s.get("extract"):
        return False
    mine, theirs = words(c["name"]), words(s["title"])
    if not mine or not (mine & theirs) or not (mine <= theirs or theirs <= mine):
        return False
    return bool(BUSINESS.search(s.get("description", "") + " " + s["extract"][:240]))


def find(c, titles):
    if c["id"] in titles:
        s = summary(titles[c["id"]])
        return s if s.get("extract") else None
    name = c["name"]
    # Direct article titles use the high-limit REST endpoint; the search API is the last resort.
    for guess in (name, name + " (company)", name + " Inc.", name + " Corporation", name + " Group"):
        s = summary(guess)
        if plausible(c, s):
            return s
    if "--search" not in sys.argv:  # the search API is tightly rate limited; opt in only for a few ids
        return None
    found = get(
        "https://en.wikipedia.org/w/api.php",
        action="query", list="search", srsearch=name + " company", srlimit=3, format="json",
    )
    for hit in found.get("query", {}).get("search", []):
        s = summary(hit["title"])
        if plausible(c, s):
            return s
    return None


def clean(text):
    text = re.sub(r"\s*\([^()]*(?:\([^()]*\)[^()]*)*\)", "", text)  # parentheses, one level nested
    text = re.sub(r"\[\d+\]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def sentences(text):
    parts = re.split(r"(?<=[.!?])\s+(?=[A-Z])", clean(text))
    out = []
    for p in parts:  # re-join splits that happen after an abbreviation such as "Inc." or "U.S."
        if out and re.search(r"\b(?:Inc|Corp|Co|Ltd|Plc|U\.S|St|Mr|No|vs)\.$", out[-1]):
            out[-1] += " " + p
        else:
            out.append(p)
    return out


def shorten(sentence, limit):
    """Trim a long sentence at a natural boundary, or return None if it cannot be done."""
    s = sentence.rstrip(".")
    if len(s) + 1 <= limit:
        return s + "."
    # Drop trailing location/date/ownership clauses first.
    for cut in (r",? headquartered in\b", r",? based in\b", r",? founded (?:in|by|on)\b", r",? which\b",
                r",? with (?:its|a|an|more)\b", r",? and (?:is|has|operates)\b", r",? owned by\b", r"; "):
        m = re.search(cut, s)
        if m and 40 <= m.start() <= limit - 1:
            return s[: m.start()].rstrip(",; ") + "."
    return None


def build(c, titles):
    s = find(c, titles)
    if not s:
        return None
    parts = sentences(s["extract"])
    if not parts:
        return None
    intro = shorten(parts[0], INTRO_MAX)
    if not intro or re.search(r"\b(and|or|of|in|the|a|an|to|for|with|by|that|which)\.$", intro):
        return None
    # Prefer a sentence that says what the company does over trivia such as index membership.
    doing = re.compile(r"\b(develop|design|manufactur|provid|sell|offer|operat|produc|focus|specializ|services?|products?)", re.I)
    detail = None
    for p in parts[1:4]:
        t = shorten(p, DETAIL_MAX)
        if t and len(t) > 30 and doing.search(t):
            detail = t
            break
    return dict(
        intro=intro,
        detail=detail,
        title=s["title"],
        url=s["content_urls"]["desktop"]["page"],
        checked=date.today().isoformat(),
    )


def main():
    world = json.loads((base / "public" / "world.json").read_text(encoding="utf8"))
    titles = json.loads((base / "scripts" / "wikipedia-titles.json").read_text(encoding="utf8"))
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    companies = [c for c in world["companies"] if not only or c["id"] in only]
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda c: (c["id"], build(c, titles)), companies))
    file = base / "scripts" / "blurbs.json"
    old = json.loads(file.read_text(encoding="utf8")) if file.exists() else {}
    for cid, entry in results:
        if entry:
            old[cid] = entry
        else:
            old.pop(cid, None)
            print("no confident match:", cid)
    file.write_text(json.dumps(dict(sorted(old.items())), ensure_ascii=False, indent=1), encoding="utf8")
    print(len(old), "descriptions of", len(world["companies"]), "companies")


if __name__ == "__main__":
    main()
