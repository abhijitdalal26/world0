"""Maintain the separately sourced annual disclosures for non-US exchanges."""
import json
import sys
from asia import update
from europe import collect,ROOT

path=ROOT/"public/international.json"
state=json.loads(path.read_text(encoding="utf8")) if path.exists() else {"companies":{}}
if "--reparse" in sys.argv:
    state["companies"]={k:v for k,v in state["companies"].items() if v.get("provider")!="ESEF"}
listings={c["id"] for c in json.loads((ROOT/"public/world.json").read_text(encoding="utf8"))["companies"] if not c.get("private")}
for ticker,report in collect("--cached" in sys.argv).items():
    prior=state["companies"].get(ticker)
    if ticker in listings and (not prior or max(prior["years"])<=max(report["years"])):
        state["companies"][ticker]=report
if "--cached" not in sys.argv:
    update(state,listings)
print(len(state["companies"]),"international filings")
tmp=path.with_suffix(".tmp")
tmp.write_text(json.dumps(state,ensure_ascii=False,separators=(",",":")),encoding="utf8")
tmp.replace(path)
