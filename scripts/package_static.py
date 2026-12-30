"""Bundle a verified production tree for serving from a static host."""
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
import json
import re

base = Path(__file__).resolve().parents[1]
dist = base / "dist"
out = base / "output" / "World0-static.zip"
out.parent.mkdir(exist_ok=True)
world = json.loads((dist / "world.json").read_text(encoding="utf8"))
html = (dist / "index.html").read_text(encoding="utf8")
files = {"surf/index.html", "surfing/index.html", "index.html", "atlas.svg", "world.json", "history.json", "prices.json", "closes.json", "segments.json", "news.json", "international.json", "exploration.mp3", "CREDITS.txt"}
files.update("audio/"+name+".mp3" for name in ["island-current","night-drift","undertow","beacon","roar","submerge"])
files.update("models/"+name+".glb" for name in ["Satellite","Starbase","Volt","AmazonSpheres","GigaTexas","BayView","SalesforceTower"])
roster=json.loads((base/"src/leadership.json").read_text(encoding="utf8"))
for line in [*roster["people"].values(),roster["hosts"]]:
    files.update(person["photo"].replace("portraits/", "figures/")+".png" for person in line)
files.update("models/figures/" + p.name for p in (dist / "models/figures").glob("*.glb"))
studio = json.loads((base / "src/studioPeople.json").read_text(encoding="utf8"))
files.update(f"figures/studio/{slug}.png" for slug in studio)
files.update(f"models/standing/{slug}.glb" for slug in studio)
files.add("elon-marker.png")
files.update(["models/ApplePark.glb","models/NvidiaCampus.glb"])
files.update(name+".png" for name in "satya jensen sam mark sundar jeff bill dario tim john".split())
files.update("marks/" + c["id"] + ".png" for c in world["companies"])
files.update(p.relative_to(dist).as_posix() for p in (dist / "assets").iterdir() if p.is_file())
assert all(src in files for src in re.findall(r'(?:src|href)="(?:\./|/)?([^"]+)"',html))
with ZipFile(out, "w", ZIP_DEFLATED) as z:
    for filename in sorted(files):
        z.write(dist / filename, filename)
with ZipFile(out) as z:
    assert z.testzip() is None
    assert set(z.namelist()) == files
print(out, len(files), "files", out.stat().st_size, "bytes")
