"""Build revenue data from the CC BY 4.0 RoboSystems SEC graph on Hugging Face.
Only the numeric column of the 8 GB Fact table is read. All joins use the
graph's row offsets so every file must come from the same snapshot.
"""
from concurrent.futures import ThreadPoolExecutor
import io
import json
import os
from pathlib import Path
import re
import threading
import time

import numpy as np
import pyarrow.parquet as pq
import requests

from segments import ANNUAL, OUTPUT, ROOT, TAGS, reconcile_slices

REPO = "robosystems/sec-xbrl-knowledge-graphs"
BASE = "https://huggingface.co"
LOCAL = threading.local()


def get(url, span=None):
    if not hasattr(LOCAL, "session"):
        LOCAL.session = requests.Session()
    for attempt in range(4):
        try:
            r = LOCAL.session.get(url, timeout=120, stream=True,
                                  headers={"Range": "bytes=" + span} if span else {})
            r.raise_for_status()
            if span and r.status_code != 206:
                r.close()
                raise ValueError("Required byte ranges are unavailable")
            return r
        except requests.RequestException:
            if attempt == 3:
                raise
            time.sleep(2 ** attempt)


def download(folder, revision):
    url = f"{BASE}/datasets/{REPO}/resolve/{revision}/icebug-disk/"
    files = ["nodes_" + n for n in ["Entity", "Report", "Unit", "Period", "Dimension", "Element"]]
    files += ["indices_" + edge for edge in ["REPORT_HAS_FACT", "FACT_HAS_ELEMENT",
              "FACT_HAS_PERIOD", "FACT_HAS_DIMENSION", "FACT_HAS_UNIT"]]
    files += ["indptr_" + edge for edge in ["REPORT_HAS_FACT", "FACT_HAS_DIMENSION", "FACT_HAS_UNIT"]]

    def copy(name):
        target = folder / (name + ".parquet")
        if not target.exists():
            with get(url + target.name) as r, target.with_suffix(".part").open("wb") as out:
                for block in r.iter_content(1024 * 1024):
                    out.write(block)
            target.with_suffix(".part").replace(target)

    with ThreadPoolExecutor(3) as pool:
        list(pool.map(copy, files))
    # Read only compressed numeric column chunks from the remote Parquet file.
    fact_url = url + "nodes_Fact.parquet"
    tail = folder / "tail"
    if not tail.exists():
        tail.write_bytes(get(fact_url, "-8388608").content)
    metadata = pq.read_metadata(io.BytesIO(tail.read_bytes()))
    column = metadata.schema.names.index("numeric_value")
    with requests.get(fact_url, stream=True, timeout=60) as r:
        r.raise_for_status()
        location = r.url

    def fetch(i):
        chunk = metadata.row_group(i).column(column)
        offset = chunk.dictionary_page_offset or chunk.data_page_offset
        path = folder / str(i)
        size = chunk.total_compressed_size
        if not path.exists() or path.stat().st_size != size:
            path.write_bytes(get(location, f"{offset}-{offset+size-1}").content)
            if path.stat().st_size != size:
                raise ValueError("Incomplete fact column")

    with ThreadPoolExecutor(5) as pool:
        list(pool.map(fetch, range(metadata.num_row_groups)))


def numeric_values(folder, ids):
    # Supply the original column offsets via a sparse file on the Linux runner.
    tail = (folder / "tail").read_bytes()
    metadata = pq.read_metadata(io.BytesIO(tail))
    column = metadata.schema.names.index("numeric_value")
    path = folder / "numeric.parquet"
    with path.open("wb") as f:
        f.write(b"PAR1")
        for i in range(metadata.num_row_groups):
            chunk = metadata.row_group(i).column(column)
            f.seek(chunk.dictionary_page_offset or chunk.data_page_offset)
            f.write((folder / str(i)).read_bytes())
        f.write(tail)
    try:
        return take(path, ["numeric_value"], ids)["numeric_value"]
    finally:
        path.unlink()


def take(path, names, ids):
    # Keep the original row IDs even when reading a subset of fields.
    table = pq.ParquetFile(path)
    order = np.argsort(ids)
    sorted_ids = ids[order]
    result = {name: np.full(len(ids), None, dtype=object) for name in names}
    start = 0
    for i in range(table.num_row_groups):
        end = start + table.metadata.row_group(i).num_rows
        lo, hi = np.searchsorted(sorted_ids, [start, end])
        if hi > lo:
            part = table.read_row_group(i, columns=names).take(sorted_ids[lo:hi] - start)
            for name in names:
                result[name][order[lo:hi]] = part[name].to_pylist()
        start = end
    return result


def extract(folder, public):
    def file(name):
        return folder / (name + ".parquet")

    def idx(name, ids):
        return np.asarray(take(file(name), ["target"], ids)["target"], dtype=np.int64)

    def pointers(name):
        return pq.read_table(file("indptr_" + name))["ptr"].to_numpy()

    entities = pq.read_table(file("nodes_Entity"), columns=["ticker", "cik", "name"]).to_pylist()
    symbols = {int(e["cik"]): e["ticker"] for e in entities if e["ticker"] in public}
    # The graph keys Alphabet's filings by its class A listing.
    for entity in entities:
        if entity["ticker"] == "GOOGL" and "GOOG" in public and "Alphabet" in entity.get("name", ""):
            symbols[int(entity["cik"])] = "GOOG"
    reports = pq.read_table(file("nodes_Report"), columns=["form", "uri", "filing_date"]).to_pylist()
    chosen = {}
    for i, report in enumerate(reports):
        match = re.match(r"https://www\.sec\.gov/Archives/edgar/data/(\d+)/", report["uri"] or "")
        if not match or report["form"] not in ANNUAL:
            continue
        ticker = symbols.get(int(match[1]))
        if ticker and (ticker not in chosen or report["filing_date"] > reports[chosen[ticker]]["filing_date"]):
            chosen[ticker] = i
    ptr = pointers("REPORT_HAS_FACT")
    offsets = np.concatenate([np.arange(ptr[i], ptr[i+1], dtype=np.int64) for i in chosen.values()])
    ids = idx("indices_REPORT_HAS_FACT", offsets)
    elements = idx("indices_FACT_HAS_ELEMENT", ids)
    # Filter on concept before loading fact values, currency and dimensions.
    concepts, inverse = np.unique(elements, return_inverse=True)
    names = take(file("nodes_Element"), ["name"], concepts)["name"]
    allowed = np.array([(n or "").lower() in TAGS for n in names])
    mask = allowed[inverse]
    ids, offsets, tags = ids[mask], offsets[mask], names[inverse[mask]]
    print(len(chosen), "reports,", len(ids), "revenue facts", flush=True)
    periods = take(file("nodes_Period"), ["start_date", "end_date", "days_in_period"],
                   idx("indices_FACT_HAS_PERIOD", ids))
    up = pointers("FACT_HAS_UNIT")
    dp = pointers("FACT_HAS_DIMENSION")
    mask = (up[ids+1] - up[ids] == 1) & (dp[ids+1] - dp[ids] <= 2)
    mask &= np.array([350 <= (d or 0) <= 379 for d in periods["days_in_period"]])
    ids, offsets, tags = ids[mask], offsets[mask], tags[mask]
    start, end = periods["start_date"][mask], periods["end_date"][mask]
    units = take(file("nodes_Unit"), ["value"], idx("indices_FACT_HAS_UNIT", up[ids]))["value"]
    has = dp[ids+1] > dp[ids]
    dims = take(file("nodes_Dimension"), ["axis", "member"],
                idx("indices_FACT_HAS_DIMENSION", dp[ids[has]]))
    axes, members = np.full(len(ids), "", dtype=object), np.full(len(ids), "", dtype=object)
    axes[has], members[has] = dims["axis"], dims["member"]
    # Keep each second dimension separate, including its member. A slice
    # is useful only if it independently balances to consolidated revenue.
    paired = dp[ids+1] - dp[ids] == 2
    other = take(file("nodes_Dimension"), ["axis", "member"],
                 idx("indices_FACT_HAS_DIMENSION", dp[ids[paired]] + 1))
    second = dict(zip(np.flatnonzero(paired), zip(other["axis"], other["member"])))
    values = numeric_values(folder, ids)
    history = json.loads((ROOT / "public/history.json").read_text(encoding="utf8"))
    results = {}
    for ticker, i in chosen.items():
        records = []
        slices = {}
        for j in np.flatnonzero((offsets >= ptr[i]) & (offsets < ptr[i+1])):
            if not re.fullmatch("[A-Z]{3}", units[j] or "") or values[j] is None or not np.isfinite(values[j]):
                continue
            if has[j] and (not axes[j] or not members[j]):
                continue
            tail = units[j], tags[j].lower(), int(values[j])
            if j in second:
                first = axes[j], members[j]
                if all(second[j]) and first[0] != second[j][0]:
                    for fixed, detail in ((first, second[j]), (second[j], first)):
                        slices.setdefault(fixed, []).append((start[j], end[j], *detail, *tail))
            else:
                records.append((start[j], end[j], axes[j], members[j], *tail))
        annual = history.get(ticker, {}).get("rows", [])
        years = reconcile_slices(records, slices, annual)
        if years:
            results[ticker] = dict(url=reports[i]["uri"], years=years)
    return results


if __name__ == "__main__":
    revision = get(f"{BASE}/api/datasets/{REPO}").json()["sha"]
    folder = ROOT / ".cache" / "revenue" / revision
    folder.mkdir(exist_ok=True, parents=True)
    old = json.loads(OUTPUT.read_text(encoding="utf8")) if OUTPUT.exists() else {}
    if old.get("revision") == revision and not os.getenv("REBUILD"):
        print("Already using", revision)
    else:
        download(folder, revision)
        public = {c["id"] for c in json.loads((ROOT / "public/world.json").read_text(encoding="utf8"))["companies"] if not c.get("private")}
        data = extract(folder, public)
        if not data or len(data) < .85 * len(old.get("companies", {})):
            raise ValueError("Incomplete revenue import")
        # Keep the original report link when a newer filing lacks a verified split.
        for ticker, report in old.get("companies", {}).items():
            if ticker in public and (ticker not in data or max(data[ticker]["years"]) < max(report["years"])):
                data[ticker] = report
        OUTPUT.write_text(json.dumps(dict(revision=revision, companies=data), ensure_ascii=False, separators=(",", ":")), encoding="utf8")
        print(len(data), "companies")
