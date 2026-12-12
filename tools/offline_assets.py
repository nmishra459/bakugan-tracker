"""Generate a content-addressed service-worker shell inventory."""
import hashlib
import json
from pathlib import Path
import sys

root = Path(__file__).resolve().parents[1]
paths = {root / "index.html", root / "favicon.svg", root / "manifest.webmanifest", root / "version.json"}
for directory in ("dashboard", "standalone", "vendor"):
    paths.update(p for p in (root / directory).rglob("*") if p.is_file() and p.suffix in {".js", ".css", ".html", ".woff2", ".png"})
paths.update(root / p for p in ["LICENSE","CHANGELOG.md","THIRD-PARTY-NOTICES.md","vendor/LICENSE-d3.txt","dashboard/LICENSE-html-to-image.txt","dashboard/fonts/OFL-ChakraPetch.txt","dashboard/fonts/OFL-RussoOne.txt"])
paths.update((root / "data").glob("*.json"))
paths.update((root / "icons").glob("*.png"))
ordered = sorted(paths)
digest = hashlib.sha256()
for p in [*ordered, root / "sw.js"]:
    # Hash each file's Git-compatible blob ID, computed from its actual bytes.
    # This also allows regeneration from the exact Git tree without a checkout.
    digest.update(p.relative_to(root).as_posix().encode())
    digest.update(b"\0")
    data = p.read_bytes()
    blob_id = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
    digest.update(blob_id.encode())
    digest.update(b"\0")
result = "const BK_OFFLINE = " + json.dumps({"version": digest.hexdigest()[:24], "assets": [p.relative_to(root).as_posix() for p in ordered]}, indent=2) + ";\n"
target = root / "offline-assets.js"
if "--check" in sys.argv:
    if target.read_text() != result:
        sys.exit("Offline inventory is stale: run python3 tools/offline_assets.py")
else:
    target.write_text(result)
