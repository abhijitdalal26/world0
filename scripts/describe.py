"""Write short, sourced company descriptions from Wikipedia to scripts/blurbs.json.

Run:  python scripts/describe.py [--refresh] [ID ...]

Each entry keeps two short parts (an intro under 135 characters and one detail
sentence), the article title and URL, and the date it was checked. Wikipedia
text is CC BY-SA, so the page links back to the article. An unmatched company
keeps its previous entry or falls back to the catalog if none exists. scripts/blurbs-manual.json overrides any entry by id.
"""
import json, os, re, sys, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
import requests

base = Path(__file__).resolve().parents[1]
cache = base / ".cache" / "wiki"
cache.mkdir(parents=True, exist_ok=True)
head = {"User-Agent": "World0/1.1 (https://github.com/abhijitdalal26/world0; company descriptions)"}
BUSINESS = re.compile(
    r"company|corporation|manufactur|conglomerate|bank|group|retail|brand|multinational|firm|"
    r"startup|provider|operator|developer|producer|airline|automaker|maker|lab|enterprise|"
    r"holding|supplier|insurer|insurance|chain|platform|service|business|exchange|network",
    re.I,
)
INTRO_MAX = 132  # overview.test.ts requires the rendered intro to stay under 135 chars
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
    text = re.sub(r"[{}]", "", text)  # stray template delimiters in extracts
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


STOPWORDS = ("and", "or", "of", "in", "the", "a", "an", "to", "for", "with", "by", "that",
             "which", "as", "at", "on", "was", "is", "are", "were", "been", "being", "has",
             "have", "had", "founded", "established", "formed", "headquartered", "based")


def clean_head(head):
    """Strip trailing clause debris so a cut never ends on a stopword."""
    head = head.rstrip(",; ")
    while True:
        m = re.search(r"\s+(" + "|".join(STOPWORDS) + r")$", head, re.I)
        if not m:
            return head
        head = head[: m.start()].rstrip(",; ")


def shorten(sentence, limit):
    """Trim a long sentence at a natural boundary, or return None if it cannot be done."""
    s = sentence.rstrip(".")
    if len(s) + 1 <= limit:
        return s + "."
    cuts = (r",? headquartered (?:both )?(?:in|at)\b", r",? with headquarters\b", r",? based in\b",
            r",? founded (?:in|by|on)\b", r",? established (?:in|on|by)\b", r",? which\b",
            r"\btraditionally\b", r",? with (?:its|a|an|more|activities|operations|interests)\b",
            r",? and (?:is|has|operates)\b", r",? owned by\b", r",? through the\b",
            r",? specializing in\b", r"\band one of the\b", r"\band other\b", r"; ")
    for cut in cuts:
        for m in re.finditer(cut, s):
            if not 40 <= m.start() <= limit - 1:
                continue
            head = clean_head(s[: m.start()])
            if len(head) >= 40:
                return head + "."
    # Next: drop a trailing enumeration at the final comma that fits.
    # "...operates a chain of hypermarkets, discount stores, ..." keeps the
    # first item rather than rejecting the whole description. A comma inside a
    # continuing list ("e-commerce, retail, and technology") is skipped.
    commas = [m.start() for m in re.finditer(r", ", s)]
    for pos in reversed(commas):
        if pos < 50 or pos > limit - 1:
            continue
        if re.match(r"[\w' -]{1,30}, (?:and|or)\b", s[pos + 2 : pos + 45]):
            continue
        head = clean_head(s[:pos])
        if len(head) >= 40:
            return head + "."
    # Last resort: cut at a relative clause, keeping "X is a Y." even when thin.
    for cut in (r",? that operates\b", r",? that\b"):
        for m in re.finditer(cut, s):
            if not 40 <= m.start() <= limit - 1:
                continue
            head = clean_head(s[: m.start()])
            if len(head) >= 40:
                return head + "."
    return None


def build(c, titles):
    s = find(c, titles)
    if not s:
        return None
    return from_summary(s)


def from_summary(s):
    parts = sentences(s["extract"])
    if not parts:
        return None
    intro = shorten(parts[0], INTRO_MAX)
    if not intro or re.search(r"\b(and|or|of|in|the|a|an|to|for|with|by|that|which)\.$", intro):
        return None
    intro = intro.rstrip(".") + "."
    # Prefer a sentence that says what the company does over trivia such as
    # index membership or listing facts; accept any informative sentence when
    # no doing-sentence exists.
    doing = re.compile(
        r"\b(develop|design|manufactur|provid|sell|offer|operat|produc|focus|specializ|"
        r"services?|products?|supplier|compris|diversif|engaged|retail|distribut|"
        r"known for|leader)", re.I)
    trivia = re.compile(
        r"\b(headquarter|founded|established|formed|listed|constituent|index|"
        r"employ|revenue|wholly-owned|subsidiary|shareholder)", re.I)
    candidates = []
    for p in parts[1:6]:
        t = shorten(p, DETAIL_MAX)
        if t and len(t) > 30:
            candidates.append(t)
    detail = next((t for t in candidates if doing.search(t)), None)
    if detail is None:
        detail = next((t for t in candidates if not trivia.search(t)), None)
    if detail is None:
        # Founding and merger facts are the most engaging trivia left.
        detail = next((t for t in candidates
                       if re.search(r"\b(founded|formed|established|merger|created)\b", t, re.I)), None)
    return dict(
        intro=intro,
        detail=detail,
        title=s["title"],
        url=s["content_urls"]["desktop"]["page"],
        checked=date.today().isoformat(),
    )


# The remaining five company profiles have custom stories in src/overview.ts.
EDITORIAL = {"TSM", "ASML", "AMZN", "DEEPSEEK", "PERPLEXITY"}
BATCH_SIZE = 20  # TextExtracts exlimit for anonymous clients


def fetch_batch(titles, deadline):
    for attempt in range(2):
        if time.monotonic() + 20 > deadline:
            return None
        try:
            response = requests.get(
                "https://en.wikipedia.org/w/api.php", headers=head, timeout=(4, 12),
                params=dict(action="query", format="json", formatversion=2, redirects=1,
                            prop="extracts|info|pageprops", ppprop="disambiguation",
                            inprop="url", exintro=1, explaintext=1, exlimit=BATCH_SIZE,
                            titles="|".join(titles)),
            )
            if response.status_code == 200:
                data = response.json()
                query = data.get("query", {})
                if query.get("pages"):
                    return query
                print("Incomplete Wikipedia response:", data.get("error", {}).get("code"))
                return None
            print("Wikipedia HTTP", response.status_code)
            if response.status_code < 500 and response.status_code != 429:
                return None
            retry = response.headers.get("Retry-After", "10")
            if not retry.isdigit() or int(retry) > 45:
                return None
            delay = max(2, int(retry))
        except (requests.RequestException, ValueError) as error:
            print("Wikipedia request failed:", type(error).__name__)
            delay = 3
        if not attempt and time.monotonic() + delay + 20 < deadline:
            time.sleep(delay)
        else:
            return None


def resolve_pages(query, titles):
    aliases = {row["from"]: row["to"] for kind in ("normalized", "redirects")
               for row in query.get(kind, [])}
    pages = {p["title"]: p for p in query["pages"]}
    for title in titles:
        name, seen = title, set()
        while name in aliases and name not in seen:
            seen.add(name)
            name = aliases[name]
        yield pages.get(name, {})


def refresh(companies, titles, old, manual, file):
    todo = [c for c in companies if c["id"] not in manual and c["id"] not in EDITORIAL]
    deadline = time.monotonic() + 300
    updated, retained = 0, []
    for start in range(0, len(todo), BATCH_SIZE):
        batch = todo[start:start + BATCH_SIZE]
        names = [titles.get(c["id"]) or old.get(c["id"], {}).get("title") or c["name"]
                 for c in batch]
        if start:
            time.sleep(1)
        query = fetch_batch(names, deadline)
        if not query:
            print(f"::warning::Wikipedia unavailable. Retrying {len(todo)-start} pending profiles next run.")
            return False
        for c, page in zip(batch, resolve_pages(query, names)):
            cid = c["id"]
            entry = None
            if (page.get("extract", "").strip() and page.get("fullurl")
                    and "disambiguation" not in page.get("pageprops", {})):
                summary_data = dict(title=page["title"], type="standard", extract=page["extract"],
                                    content_urls={"desktop": {"page": page["fullurl"]}})
                if cid in titles or cid in old or plausible(c, summary_data):
                    entry = from_summary(summary_data)
            if entry:
                updated += 1
                old[cid] = entry
            else:
                retained.append(cid)
        save(file, old)
        print(f"Wikipedia: {updated} refreshed, {len(retained)} retained of {len(todo)}", flush=True)
    if retained:
        print("::warning::Review Wikipedia matches for", ", ".join(retained))
    return updated == len(todo)


def save(file, old):
    tmp = file.with_suffix(".tmp")
    tmp.write_text(json.dumps(dict(sorted(old.items())), ensure_ascii=False, indent=1), encoding="utf8")
    tmp.replace(file)



def main():
    world = json.loads((base / "public" / "world.json").read_text(encoding="utf8"))
    titles = json.loads((base / "scripts" / "wikipedia-titles.json").read_text(encoding="utf8"))
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    companies = [c for c in world["companies"] if not only or c["id"] in only]
    file = base / "scripts" / "blurbs.json"
    old = json.loads(file.read_text(encoding="utf8")) if file.exists() else {}
    if "--batch" in sys.argv:
        manual = json.loads((base / "scripts" / "blurbs-manual.json").read_text(encoding="utf8"))
        complete = refresh(companies, titles, old, manual, file)
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a") as output:
                print(f"complete={str(complete).lower()}", file=output)
        return
    with ThreadPoolExecutor(4) as pool:
        results = list(pool.map(lambda c: (c["id"], build(c, titles)), companies))
    for cid, entry in results:
        if entry:
            old[cid] = entry
        else:
            # A failed lookup must not erase an already reviewed description.
            print("no confident match, retaining existing copy if available:", cid)
    save(file, old)
    print(len(old), "descriptions of", len(world["companies"]), "companies")


if __name__ == "__main__":
    main()
