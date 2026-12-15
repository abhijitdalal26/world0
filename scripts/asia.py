"""Optional direct regulator clients. Credentials never enter URLs saved to the site."""
from datetime import date, timedelta
from io import BytesIO
import os
import re
import time
from zipfile import ZipFile, BadZipFile

from lxml import etree
import requests

if __package__:
    from .segments import reconcile, TAGS
else:
    from segments import reconcile, TAGS


def xml(content):
    return etree.fromstring(content, etree.XMLParser(no_network=True, resolve_entities=False))


def documents(blob, japanese):
    with ZipFile(BytesIO(blob)) as files:
        for f in files.infolist():
            if f.file_size > 100_000_000 or not f.filename.lower().endswith(".xbrl"):
                continue
            if japanese and "/publicdoc/" not in ("/"+f.filename.lower()):
                continue
            yield xml(files.read(f))


def financials(doc):
    units = {}
    for unit in doc.iter("{*}unit"):
        code = (unit.findtext("{*}measure") or "").split(":")[-1]
        if re.fullmatch("[A-Z]{3}", code):
            units[unit.get("id")] = code
    periods = {}
    for c in doc.iter("{*}context"):
        start, end = c.findtext(".//{*}startDate"), c.findtext(".//{*}endDate")
        if not start or not end or not 350 <= (date.fromisoformat(end)-date.fromisoformat(start)).days <= 379:
            continue
        if c.find(".//{*}typedMember") is not None:
            continue
        axes = [(m.get("dimension","").split(":")[-1],(m.text or "").split(":")[-1])
                for m in c.iter("{*}explicitMember")]
        if any("NonConsolidated" in m or "SeparateFinancialStatements" in m for _,m in axes):
            continue
        axes = [(a,m) for a,m in axes if m not in ("ConsolidatedMember","ConsolidatedFinancialStatementsMember")]
        if len(axes)>1:
            continue
        axis,member = axes[0] if axes else ("","")
        if axis in ("ReportableSegmentsAxis","OperatingSegmentsAxis","BusinessSegmentsAxis"):
            axis="SegmentsAxis"
        periods[c.get("id")] = start,end,axis,member
    for item in doc:
        ctx = periods.get(item.get("contextRef"))
        unit = units.get(item.get("unitRef"))
        if not ctx or not unit or not item.text:
            continue
        tag = etree.QName(item).localname.lower()
        if tag not in TAGS | {"netsales","revenuesifrs","revenueifrs","salesrevenue",
                             "revenuesfromexternalcustomers","revenuesfromexternalcustomersifrs",
                             "netsalestoexternalcustomers","revenuefromexternalcustomers"}:
            continue
        if "externalcustomers" in tag and not ctx[2]:
            continue
        if re.fullmatch(r"-?\d+(?:\.0+)?",item.text.strip()):
            yield (*ctx,unit,tag,int(item.text.split(".")[0]))


def request(url, params, delay=1):
    time.sleep(delay)
    try:
        r = requests.get(url, params=params, timeout=30, allow_redirects=False)
        if r.status_code==200:
            return r.content
    except requests.RequestException:
        pass
    raise ValueError("Regulator request unavailable")


def korea(key, listings):
    base="https://opendart.fss.or.kr/api/"
    auth={"crtfc_key":key}
    with ZipFile(BytesIO(request(base+"corpCode.xml",auth))) as z:
        firms=xml(z.read("CORPCODE.xml"))
    for entry in firms.iter("list"):
        stock=(entry.findtext("stock_code") or "").strip()+".KS"
        if stock not in listings:
            continue
        params=dict(auth,corp_code=entry.findtext("corp_code"),pblntf_detail_ty="A001",
                    bgn_de=(date.today()-timedelta(days=420)).strftime("%Y%m%d"),last_reprt_at="Y")
        info=xml(request(base+"list.xml",params))
        receipt=info.findtext("list/rcept_no")
        if receipt and re.fullmatch(r"\d{14}", receipt):
            yield stock, receipt, "https://dart.fss.or.kr/dsaf001/main.do?rcpNo="+receipt


def japan(key, listings, dates):
    import json
    for day in dates:
        data=json.loads(request("https://api.edinet-fsa.go.jp/api/v2/documents.json",
                                {"date":day,"type":2,"Subscription-Key":key},3))
        if str(data.get("metadata",{}).get("status"))!="200":
            raise ValueError("EDINET index unavailable")
        for item in data.get("results",[]):
            code=item.get("secCode") or ""
            stock=code[:4]+".T"
            doc=item["docID"]
            if (stock in listings and code.endswith("0") and item.get("docTypeCode")=="120"
                    and item.get("xbrlFlag")=="1" and re.fullmatch(r"[A-Z0-9]{8}",doc)):
                yield stock,doc,"https://disclosure2dl.edinet-fsa.go.jp/searchdocument/pdf/"+doc+".pdf"
        yield None,day,None


def update(state, listings):
    for provider in ("EDINET","OPENDART"):
        key=os.getenv(provider+"_API_KEY")
        if not key:
            print(provider, "not configured")
            continue
        jp=provider=="EDINET"
        # One year of initial coverage, then revisit the past ten days.
        scanned=set(state.get("edinetDays",[]))
        recent=[(date.today()-timedelta(days=i)).isoformat() for i in range(376)]
        dates=[d for i,d in enumerate(recent) if i<10 or d not in scanned]
        try:
            rows=japan(key,listings,dates) if jp else korea(key,listings)
            for stock,ref,url in rows:
                if not stock:
                    scanned.add(ref)
                    continue
                old=state["companies"].get(stock,{})
                if old.get("url")==url:
                    continue
                if jp:
                    blob=request("https://api.edinet-fsa.go.jp/api/v2/documents/"+ref,
                                 {"type":1,"Subscription-Key":key},3)
                else:
                    blob=request("https://opendart.fss.or.kr/api/fnlttXbrl.xml",
                                 {"crtfc_key":key,"rcept_no":ref,"reprt_code":"11011"})
                for doc in documents(blob,jp):
                    years=reconcile(list(financials(doc)))
                    if years and max(years)>=max(old.get("years",{}),default=""):
                        state["companies"][stock]=dict(url=url,provider=provider,years=years)
                        break
        except (ValueError, KeyError, BadZipFile, etree.XMLSyntaxError):
            print(provider, "incomplete refresh, preserving saved results")
        if jp:
            state["edinetDays"]=sorted(scanned.intersection(recent))
