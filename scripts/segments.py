"""Derive annual revenue mixes from single-axis disclosures in SEC Inline XBRL."""
from collections import defaultdict
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "public/segments.json"
TAGS = {"revenues", "revenue", "salesrevenuenet",
        "revenuefromcontractwithcustomerexcludingassessedtax",
        "revenuefromcontractwithcustomerincludingassessedtax"}
ANNUAL = {"10-K", "20-F", "40-F"}


def label(member):
    if member == "ProductAndServiceOtherMember":
        return "Other products and services"
    name = member.split(":")[-1].removesuffix("Member")
    name = name.replace("ialand", "ialAnd")
    name = re.sub(r"(?<=[a-z])(?<![Ll])(?<![Bb]r)(and|with|from)(?=[A-Z])", r" \1 ", name)
    name = re.sub(r"(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", " ", name)
    name = name.replace("_", " ").strip().removesuffix(" Segment").removesuffix(" Domain")
    name = {"Advertisingandotherrevenues": "Advertising and other revenues",
            "Naturalgassales": "Natural gas sales", "Clearingandtransactionfees": "Clearing and transaction fees",
            "Revenue from Contract with Customer Measurement Recurring": "Recurring revenue",
            "Revenue from Contract with Customer Measurement Nonrecurring": "Nonrecurring revenue"}.get(name, name)
    name = name.replace("I Phone", "iPhone").replace("I Pad", "iPad").replace("XBOX", "Xbox")
    name = name.replace("Three Six Five", "365").replace("Linked In Corporation", "LinkedIn")
    name = re.sub(r"\b(And|Of|With|From|For)\b", lambda m: m[0].lower(), name)
    name = {"Government Operating":"Government", "Other Revenue Other":"Other revenue",
            "Tjx Canada":"TJX Canada", "Long Horn Steakhouse":"LongHorn Steakhouse",
            "Sams Club US":"Sam’s Club US", "Datacenter":"Data center"}.get(name,name)
    return re.sub(r"(?<=[a-z])[12]$", "", name)


def dimension(name):
    if name == "AirlineDestinationsAxis":
        return "regions"
    if re.search("geograph|countr|region|territor|location|marketarea", name, re.I):
        return "regions"
    if "TimingOfTransfer" in name:
        return None
    if name in {"SegmentsAxis", "ContractWithCustomerSalesChannelAxis"} or re.search("product|businesssegment|operatingsegment|reportablesegment|endmarket|businessunit|division|typeofrevenue|revenuestream", name, re.I):
        return "business"


def categories(members, total):
    # Some filings tag both product/service totals and their children on one axis.
    values = {m: next(iter(v)) for m, v in members.items() if next(iter(v)) != 0}
    if any(v < 0 for v in values.values()):
        return {}
    if sum(values.values()) > total:
        for parent, parts in [("DataCenterMember", ("ComputeMember", "NetworkingMember"))]:
            if parent in values and all(m in values for m in parts) and sum(values[m] for m in parts) == values[parent]:
                for part in parts:
                    del values[part]
        for names in [("ProductMember", "ServiceMember"), ("ProductMember", "ServiceOtherMember"),
                      ("ProductMember",), ("ServiceMember",)]:
            if all(n in values for n in names) and sum(v for m, v in values.items() if m not in names) == total:
                values = {m: v for m, v in values.items() if m not in names}
                break
    return values


def partitions(values, kind, total):
    """Test explicit reporting levels, never arbitrary combinations summing to 100%."""
    if not values or sum(values.values()) <= total:
        return
    if kind == "regions":
        # Country and continental views frequently appear on the same axis.
        levels = [
            {"NorthAmerica", "LatinAmerica", "EMEA", "AsiaPacific"},
            {"UnitedStatesAndCanada", "Europe", "RestOfWorld"},
            {"USCanada", "Europe", "AsiaPacific", "RestOfWorld"},
            {"EuropeMiddleEastAndAfrica", "Americas", "AsiaPacific"},
            {"US", "NonUs"}, {"US", "AllOtherCountries"},
            {"NorthAmerica", "International"}, {"NorthAmerica", "TotalInternational"},
        ]
        country = {m for m in values if re.fullmatch("[A-Z]{2}", m)}
        for other in ("AllOtherCountriesMember", "OtherCountriesMember"):
            if other in values:
                yield {m: values[m] for m in country | {other}}
        for aggregate in ("NonUsMember", "OutsideNorthAmericaMember", "TotalInternationalMember"):
            if aggregate in values:
                yield {m: v for m, v in values.items() if m != aggregate}
    else:
        levels = [{"Passenger", "CargoAndFreight", "ProductAndServiceOther"},
                  {"Product", "Service"}, {"Product", "ServiceAndOther"},
                  {"Product", "CollaborationandOtherRevenue"}]
    for level in levels:
        chosen = {m: v for m, v in values.items() if m.removesuffix("Member") in level}
        if len(chosen) == len(level):
            yield chosen


def reconcile(records, annual=()):
    totals, groups = defaultdict(set), defaultdict(lambda: defaultdict(set))
    for start, end, axis, member, unit, tag, value in records:
        key = (start, end, unit, tag)
        if not axis:
            totals[key].add(value)
        else:
            groups[key, axis][member].add(value)
    result = {}
    for (key, axis), members in groups.items():
        start, end, unit, tag = key
        # Detail may use the contract revenue tag while the total uses Revenues.
        candidates = {v for k, vs in totals.items() if k[:3] == key[:3] for v in vs}
        if not candidates or len(totals.get(key, ())) > 1 or any(len(v) != 1 for v in members.values()):
            continue
        total = max(candidates)
        # A tagged contract revenue subtotal can exclude interest, rents, etc.
        year = int(end[:4])
        references = {r[0]: r[1] for r in annual if r[1] and r[1] > 0}
        if unit == "USD" and year in references and not any(
                abs(total - amount) <= .02 * amount for y, amount in references.items()
                if y == year or (int(end[5:7]) <= 2 and y == year - 1)):
            continue
        values = categories(members, total)
        kind = dimension(axis)
        if not kind:
            continue
        if sum(values.values()) > total * 1.001:
            choices = [p for p in partitions(values, kind, total)
                       if abs(sum(p.values()) - total) <= total * .001]
            values = max(choices, key=len, default={})
        items = sorted([[label(m), v] for m, v in values.items()],
                       key=lambda p: (-p[1], p[0]))
        if total <= 0 or len(items) < 2 or len(items) > 40 or any(
                not name or value < 0 or len(name) > 100 for name, value in items):
            continue
        if any("Group Three" in name or "Group Two" in name or "Group One" in name for name, _ in items):
            continue
        if len(set(n for n, v in items)) != len(items) or len(items) < 2:
            continue
        if abs(sum(v for _, v in items) - total) > total * .001:
            continue
        kind = dimension(axis)
        if kind:
            if kind == "regions":
                for item in items:
                    if item[0] == "Non Us":
                        item[0] = "Outside the US" if len(items) == 2 else "Other countries outside the US"
                    if item[0] == "US Canada":
                        item[0] = "United States and Canada"
            data = result.setdefault(end, {"currency": unit, "total": total})
            if data["currency"] == unit and data["total"] == total and len(items) > len(data.get(kind, [])):
                data[kind] = items
    return dict(sorted(result.items(), reverse=True)[:3])


def reconcile_slices(records, slices, annual=()):
    """Combine only independently reconciled views of the same period and total."""
    years = reconcile(records, annual)
    totals = [r for r in records if not r[2]]
    for rows in slices.values():
        for period_end, data in reconcile(totals + rows, annual).items():
            current = years.setdefault(period_end, data)
            if (current["currency"],current["total"]) == (data["currency"],data["total"]):
                for key in ("business", "regions"):
                    if key in data:
                        current.setdefault(key, data[key])
    return dict(sorted(years.items(), reverse=True)[:3])
