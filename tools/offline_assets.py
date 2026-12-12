"""Generate a content-addressed service-worker shell inventory from deployed paths."""
import hashlib
import json
from pathlib import Path
import sys

repo = Path(__file__).resolve().parents[1]
web = repo / "web"
paths = {name: web / name for name in ("index.html", "favicon.svg", "manifest.webmanifest", "version.json")}
for directory in ("dashboard", "runtime", "vendor"):
    paths.update({p.relative_to(web).as_posix(): p for p in (web / directory).rglob("*") if p.is_file() and p.suffix in {".js", ".css", ".html", ".woff2", ".png"}})
for name in ("vendor/LICENSE-d3.txt", "dashboard/LICENSE-html-to-image.txt", "dashboard/fonts/OFL-ChakraPetch.txt", "dashboard/fonts/OFL-RussoOne.txt"):
    paths[name] = web / name
for name in ("LICENSE", "CHANGELOG.md", "legal/THIRD-PARTY-NOTICES.md"):
    paths[name] = repo / name
for directory, pattern in (("data", "*.json"), ("icons", "*.png")):
    paths.update({p.relative_to(web).as_posix(): p for p in (web / directory).glob(pattern)})
ordered = sorted(paths)
digest = hashlib.sha256()
for name, p in [(name, paths[name]) for name in ordered] + [("sw.js", web / "sw.js")]:
    digest.update(name.encode())
    digest.update(b"\0")
    data = p.read_bytes()
    blob_id = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
    digest.update(blob_id.encode())
    digest.update(b"\0")
result = "const BK_OFFLINE = " + json.dumps({"version": digest.hexdigest()[:24], "assets": ordered}, indent=2) + ";\n"
target = web / "offline-assets.js"
if "--check" in sys.argv:
    if target.read_text() != result:
        sys.exit("Offline inventory is stale: run python3 tools/offline_assets.py")
else:
    target.write_text(result)
