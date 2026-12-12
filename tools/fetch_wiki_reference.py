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
    # The archive contains malformed XML near its end. Parse complete page
    # elements independently; reject malformed matched pages rather than
    # allowing one damaged page or closing tag to discard the whole export.
    count = 0
    rejected = []
    for filename in sys.argv[1:]:
        print("Reading", filename, flush=True)
        page = None
        title = None
        active = False
        with open(filename, "rb") as stream:
            for line in stream:
                stripped = line.strip()
                if stripped == b"<page>":
                    if page is not None and active:
                        rejected.append({"title": title, "reason": "missing closing page tag"})
                    page = [line]
                    title = None
                    active = False
                    continue
                if page is None:
                    continue
                if title is None and stripped.startswith(b"<title>") and stripped.endswith(b"</title>"):
                    try:
                        title = ET.fromstring(stripped).text or ""
                    except ET.ParseError:
                        title = ""
                    active = norm(title) in wanted
                if active or title is None:
                    page.append(line)
                if stripped != b"</page>":
                    continue
                count += 1
                if active:
                    try:
                        node = ET.fromstring(b"".join(page))
                        revisions = node.findall("{*}revision")
                        rev = max(revisions, key=lambda el: el.findtext("{*}timestamp") or "", default=None)
                        if rev is not None and (title not in latest or (rev.findtext("{*}timestamp") or "", int(rev.findtext("{*}id") or "0")) > (latest[title]["timestamp"], int(latest[title]["revision"] or "0"))):
                            latest[title] = {"title": title, "revision": rev.findtext("{*}id"),
                                             "timestamp": rev.findtext("{*}timestamp") or "",
                                             "text": rev.findtext("{*}text") or ""}
                    except ET.ParseError as exc:
                        rejected.append({"title": title, "reason": str(exc)})
                page = None
            if page is not None and active:
                rejected.append({"title": title, "reason": "truncated final page"})
    if not count or not latest:
        raise RuntimeError("No matching complete page elements; archive format needs inspection")
    print("Rejected matching pages:", json.dumps(rejected, ensure_ascii=False), flush=True)
    records = []
    for title, rev in sorted(latest.items()):
        physical = section(rev["text"])
        redirect = re.match(r"(?i)\s*#redirect\s*\[\[([^\]]+)", rev["text"])
        records.append({**{k:v for k,v in rev.items() if k != "text"}, "inventory_name": wanted[norm(title)],
                        "physical_game": physical, "article_wikitext": rev["text"], "redirect": redirect.group(1) if redirect else None})
    out = {"source": SOURCE, "license": "CC-BY-SA-3.0", "archive_date":"2020-02-22",
           "pages_scanned": count, "rejected_pages": rejected, "requested_titles": sorted(TITLES), "records":records}
    (ROOT / "wiki-export.json").write_text(json.dumps(out, ensure_ascii=False, indent=2)+"\n", encoding="utf-8")
    print("LATEST REVISION YEARS", json.dumps({y:sum(r["timestamp"].startswith(y) for r in records) for y in sorted({r["timestamp"][:4] for r in records})}), flush=True)
    print("SCANNED", count, "pages; matched", len(records), "records;", sum(r["physical_game"] is not None for r in records), "physical game sections", flush=True)
    # Print short factual excerpts for inspection, not entire articles.
    for r in records:
        if r["inventory_name"] in {"Taylean", "Vertexx", "Helix Dragonoid", "Lumino Dragonoid", "Mercury Dragonoid", "Boulderon"}:
            p = r["physical_game"] or ""
            lines = [line.strip() for line in p.splitlines() if re.search(r"\b(?:G[- ]?Power|Gs|Pyrus|Aquos|Haos|Darkus|Subterra|Ventus)\b", line, re.I)]
            print("SAMPLE", json.dumps({"title":r["title"],"revision":r["revision"],"lines":lines[:30]}, ensure_ascii=False), flush=True)

if __name__ == "__main__":
    main()
