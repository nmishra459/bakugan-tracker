"""Retrieve raw physical-game reference articles with authorized MediaWiki access."""
import json
import pathlib
import time
import urllib.request
import urllib.parse
import urllib.error

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "wiki-export.json"
TITLES = sorted({row[1].strip() for dataset in ("priced", "b1", "bakutech", "support")
                 for row in json.loads((ROOT / "web" / "data" / (dataset + ".json")).read_text())["values"][1:]
                 if len(row) > 1 and row[1].strip()})
ENDPOINTS = ["https://bakugan.wiki/api.php", "https://bakugan.wiki/w/api.php"]
AGENT = "BakuganTracker/1.0 (authorized G-Power reference export; github.com/nmishra459/bakugan-tracker)"

def query(api, **params):
    url = api + "?" + urllib.parse.urlencode({"format": "json", "formatversion": 2, "maxlag": 5, **params})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": AGENT, "Accept": "application/json"}), timeout=30) as response:
                data = json.load(response)
            if "error" in data:
                if data["error"].get("code") == "maxlag" and attempt < 2:
                    time.sleep(15 * (attempt+1))
                    continue
                raise RuntimeError(str(data["error"]))
            return data
        except urllib.error.HTTPError as exc:
            if exc.code in (401, 403):
                raise PermissionError("Access denied; stop rather than bypass") from exc
            if exc.code not in (429, 502, 503, 504) or attempt == 2:
                raise
            delay = exc.headers.get("Retry-After", "")
            time.sleep(max(15 * (attempt+1), int(delay) if delay.isdigit() else 0))
    raise RuntimeError("Retry limit")

def main():
    api = None
    for endpoint in ENDPOINTS:
        print("Testing", endpoint, flush=True)
        try:
            info = query(endpoint, action="query", meta="siteinfo", siprop="general")
            print("API reachable:", info.get("query", {}).get("general", {}).get("sitename"), flush=True)
            api = endpoint
            break
        except PermissionError:
            raise
        except (OSError, ValueError, RuntimeError) as exc:
            print(type(exc).__name__, str(exc), flush=True)
    if api is None:
        raise RuntimeError("No MediaWiki endpoint reachable")
    result = {"format": "bakugan-wiki-source-v1", "api": api, "requested_titles": TITLES, "batches": []}
    for i in range(0, len(TITLES), 20):
        batch = TITLES[i:i+20]
        time.sleep(3)
        data = query(api, action="query", prop="revisions", rvprop="ids|timestamp|content", rvslots="main", redirects=1, titles="|".join(batch))
        result["batches"].append({"requested": batch, "response": data})
        OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        pages = data.get("query", {}).get("pages", [])
        print("Batch", i//20+1, "returned", len(pages), "records;", sum(bool(p.get("missing") or p.get("invalid")) for p in pages), "unresolved", flush=True)
    print("Saved authorized source data:", OUT.stat().st_size, "bytes", flush=True)

if __name__ == "__main__":
    main()
