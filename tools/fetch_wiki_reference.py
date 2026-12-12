"""Read a public CC-BY-SA Fandom archive without contacting the live wiki."""
import json
import pathlib
import re
import sys
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = "https://archive.org/details/wiki-bakuganfandomcom"
TITLES = {row[1].strip() for dataset in ("priced", "b1", "bakutech", "support")
          for row in json.loads((ROOT / "web" / "data" / (dataset + ".json")).read_text())["values"][1:]
          if len(row) > 1 and row[1].strip()}
def norm(s):
    return re.sub(r"\s+", " ", s.replace("_", " ")).strip().casefold()
wanted = {norm(t): t for t in TITLES}
for t in list(TITLES):
    wanted.setdefault(norm(t + " (Generation 1)"), t)
    wanted.setdefault(norm(t + " (Gen 1)"), t)
    wanted.setdefault(norm(re.sub(r"\s*\([^)]*\)\s*$", "", t)), t)
heading = re.compile(r"(?m)^(={2,6})\s*Physical Game\s*\1\s*$", re.I)
def section(s):
    hit = heading.search(s)
    if not hit:
        return None
    tail = s[hit.end():]
    stop = re.search(r"(?m)^={2}\s*[^=\n]+?\s*==\s*$", tail)
    return tail[:stop.start()] if stop else tail

def main():
    latest = {}
    # Stream revisions, retaining only the latest revision of matching pages.
    root = None
    title = None
    best = None
    active = False
    count = 0
    for event, el in ET.iterparse(sys.argv[1], events=("start", "end")):
        tag = el.tag.rsplit("}", 1)[-1]
        if root is None:
            root = el
        if event == "start" and tag == "page":
            title, best, active = None, None, False
        elif event == "end" and tag == "title":
            title = el.text or ""
            active = norm(title) in wanted
        elif event == "end" and tag == "revision":
            if active:
                stamp = el.findtext("{*}timestamp") or ""
                if best is None or stamp > best["timestamp"]:
                    best = {"title": title, "revision": el.findtext("{*}id"), "timestamp": stamp,
                            "text": el.findtext("{*}text") or ""}
            el.clear()
        elif event == "end" and tag == "page":
            count += 1
            if best:
                latest[title] = best
            el.clear()
            root.clear()
    records = []
    for title, rev in sorted(latest.items()):
        physical = section(rev["text"])
        redirect = re.match(r"(?i)\s*#redirect\s*\[\[([^\]]+)", rev["text"])
        records.append({**{k:v for k,v in rev.items() if k != "text"}, "inventory_name": wanted[norm(title)],
                        "physical_game": physical, "redirect": redirect.group(1) if redirect else None})
    out = {"source": SOURCE, "license": "CC-BY-SA-3.0", "archive_date":"2020-02-22",
           "pages_scanned": count, "requested_titles": sorted(TITLES), "records":records}
    (ROOT / "wiki-export.json").write_text(json.dumps(out, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print("SCANNED", count, "pages; matched", len(records), "records;", sum(r["physical_game"] is not None for r in records), "physical game sections", flush=True)
    # Print short factual excerpts for inspection, not entire articles.
    for r in records:
        if r["inventory_name"] in {"Taylean", "Vertexx", "Helix Dragonoid", "Lumino Dragonoid", "Mercury Dragonoid", "Boulderon"}:
            p = r["physical_game"] or ""
            lines = [line.strip() for line in p.splitlines() if re.search(r"\b(?:G[- ]?Power|Gs|Pyrus|Aquos|Haos|Darkus|Subterra|Ventus)\b", line, re.I)]
            print("SAMPLE", json.dumps({"title":r["title"],"revision":r["revision"],"lines":lines[:30]}, ensure_ascii=False), flush=True)

if __name__ == "__main__":
    main()
