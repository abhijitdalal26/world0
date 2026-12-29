"""Check that the published World0 data is actually fresh, then alert on GitHub.

Run:  python scripts/freshness.py [--site URL] [--dry-run]

The publish workflows mark refresh steps ``continue-on-error``, so a green
scheduled run does not prove revenue, news, prices or officer data refreshed.
This script verifies the end result on the live site instead: it fetches the
public JSON files, checks their embedded dates against generous thresholds,
confirms the latest scheduled workflow runs succeeded, and opens or updates a
single GitHub issue when anything looks stale. When every check passes again it
closes that issue. ``--dry-run`` prints the report without touching issues.
Exit code is 1 while any check fails so the watchdog run itself turns red.
"""
import json
import os
import sys
import urllib.request
import urllib.error
import urllib.parse
from datetime import datetime, timezone, timedelta

SITE = "https://abhijitdalal26.github.io/world0/"
REPO = os.environ.get("GITHUB_REPOSITORY", "abhijitdalal26/world0")
API = "https://api.github.com"
ISSUE_TITLE = "World0 data freshness alert"
LABEL = "data-freshness"
UA = {"User-Agent": "World0-freshness/1.0", "Accept": "application/vnd.github+json"}

# Generous thresholds: publish runs refresh most feeds four times a day, the
# heavier pulls run weekly. Alerts should mean "something is really stuck".
MAX_NEWS_AGE = timedelta(hours=30)          # GDELT sample refreshed every publish
MAX_CLOSES_AGE = timedelta(days=6)          # US daily closes, trading days only
MAX_PRICES_AGE = timedelta(days=45)         # monthly share prices, weekly pull
MAX_HISTORY_AGE = timedelta(days=10)        # annual filings, weekly pull
RUN_MAX_AGE = timedelta(hours=30)           # publish runs every 6 hours


def fetch(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def get_json(url):
    return json.loads(fetch(url).decode("utf8"))


def latest_run(workflow):
    """Newest completed run of a workflow, as (conclusion, created_at) or None."""
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        return None
    url = f"{API}/repos/{REPO}/actions/workflows/{workflow}/runs?status=completed&per_page=1"
    req = urllib.request.Request(url, headers={**UA, "Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            runs = json.loads(r.read())["workflow_runs"]
    except (urllib.error.URLError, KeyError, json.JSONDecodeError):
        return None
    if not runs:
        return None
    run = runs[0]
    stamp = datetime.fromisoformat(run["created_at"].replace("Z", "+00:00"))
    return run["conclusion"], stamp


def newest_series_date(data):
    newest = None
    for series in data.values():
        if isinstance(series, list) and series and isinstance(series[-1], list):
            try:
                day = datetime.fromisoformat(series[-1][0]).date()
            except (TypeError, ValueError):
                continue
            newest = day if newest is None or day > newest else newest
    return newest


def check_site(site, now, problems):
    base = site.rstrip("/") + "/"
    for name in ("world.json", "segments.json", "international.json"):
        try:
            data = get_json(base + name)
            if not data:
                problems.append(f"{name} is empty")
        except Exception as e:
            problems.append(f"{name} unreachable: {e}")

    try:
        news = get_json(base + "news.json")
        as_of = datetime.fromisoformat(news["asOf"].replace("Z", "+00:00"))
        age = now - as_of
        if age > MAX_NEWS_AGE:
            problems.append(f"news.json asOf is {age.days}d {age.seconds // 3600}h old (limit {MAX_NEWS_AGE})")
    except Exception as e:
        problems.append(f"news.json check failed: {e}")

    try:
        history = get_json(base + "history.json")
        checked = [datetime.fromisoformat(v["checked"]).date() for v in history.values() if isinstance(v, dict) and v.get("checked")]
        newest = max(checked)
        age = (now.date() - newest).days
        if age > MAX_HISTORY_AGE.days:
            problems.append(f"history.json newest checked date is {newest} ({age}d old, limit {MAX_HISTORY_AGE.days}d)")
    except Exception as e:
        problems.append(f"history.json check failed: {e}")

    for name, limit in (("prices.json", MAX_PRICES_AGE), ("closes.json", MAX_CLOSES_AGE)):
        try:
            data = get_json(base + name)
            newest = newest_series_date(data)
            if newest is None:
                problems.append(f"{name} has no dated series")
                continue
            age = (now.date() - newest).days
            if age > limit.days:
                problems.append(f"{name} newest observation is {newest} ({age}d old, limit {limit.days}d)")
        except Exception as e:
            problems.append(f"{name} check failed: {e}")


def check_runs(now, problems):
    for workflow, label in (("pages.yml", "Publish World0"), ("revenue.yml", "Revenue disclosures")):
        run = latest_run(workflow)
        if run is None:
            continue  # no token or no runs: the site checks above still apply
        conclusion, stamp = run
        age = now - stamp
        if conclusion != "success":
            problems.append(f"latest {label} run concluded '{conclusion}' at {stamp.isoformat()}")
        elif workflow == "pages.yml" and age > RUN_MAX_AGE:
            problems.append(f"latest {label} run is {int(age.total_seconds() // 3600)}h old; publishes are due every 6h")


def issue_request(method, path, payload=None):
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        return None
    body = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(
        f"{API}/repos/{REPO}{path}", method=method,
        headers={**UA, "Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        data=body)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        print(f"issue API {method} {path} -> {e.code}: {e.read()[:200]}", file=sys.stderr)
        return None


def find_open_issue():
    q = urllib.parse.quote(f"repo:{REPO} is:issue is:open in:title \"{ISSUE_TITLE}\"")
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if not token:
        return None
    req = urllib.request.Request(f"{API}/search/issues?q={q}", headers={**UA, "Authorization": f"Bearer {token}"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            items = json.loads(r.read())["items"]
    except (urllib.error.URLError, KeyError, json.JSONDecodeError):
        return None
    return items[0]["number"] if items else None


def report_body(problems, now):
    lines = [f"Automated freshness check at {now.isoformat()} found:", ""]
    lines += [f"- {p}" for p in problems]
    lines += ["", "The publish workflows mark refresh steps `continue-on-error`, so a green run",
              "does not prove the data refreshed. This issue updates in place and closes",
              "itself once every check passes again."]
    return "\n".join(lines)


def sync_issue(problems, now, dry_run):
    existing = find_open_issue()
    if not problems:
        if existing is not None and not dry_run:
            issue_request("POST", f"/issues/{existing}/comments",
                          {"body": f"All freshness checks pass as of {now.isoformat()}. Closing."})
            issue_request("PATCH", f"/issues/{existing}", {"state": "closed"})
            print(f"closed issue #{existing}: all checks pass")
        return
    body = report_body(problems, now)
    if dry_run:
        print("\n" + body)
        return
    if existing is not None:
        issue_request("PATCH", f"/issues/{existing}", {"body": body})
        print(f"updated issue #{existing} with {len(problems)} problem(s)")
    else:
        issue_request("POST", "/issues", {"title": ISSUE_TITLE, "body": body, "labels": [LABEL]})
        print(f"opened '{ISSUE_TITLE}' with {len(problems)} problem(s)")


def main():
    args = sys.argv[1:]
    dry_run = "--dry-run" in args
    site = args[args.index("--site") + 1] if "--site" in args else SITE
    now = datetime.now(timezone.utc)

    problems = []
    check_site(site, now, problems)
    check_runs(now, problems)

    for p in problems:
        print("STALE:", p)
    if not problems:
        print(f"all freshness checks pass against {site}")
    sync_issue(problems, now, dry_run)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
