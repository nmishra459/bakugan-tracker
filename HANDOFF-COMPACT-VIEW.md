# Current engineering handoff

Branch: `engineering-backup-reliability` (from `3792fa1`). `main` and the published GitHub Pages site are unchanged; nothing here is merged. `HANDOFF.md` is kept as history; where it disagrees with this document, this one is current.

Commits on this branch since `3792fa1`:

| Commit | What |
|---|---|
| `79b6abe` | Compact tier balls move with compositor transforms instead of a canvas |
| `dfefa78` | Ignore Python caches |
| `a29925f` | Wishlist planner (sorting, picks and hints later removed at the owner's request), safer Got it |
| `223fdfb` | One shared schema for the page, the standalone model and the CSV importer; atomic importer |
| `efd9120` | Portable ZIP backup with photos; settings whitelist; backup failure tests |
| `c758879` | Support layout guard, documentation |

## Compact tier view (desktop only)

Unchanged in look: 15px balls, 3px gap, 14px band spacing, the phone Price Spread strip headers (range, count, share, value, median), no names or prices. The nine-dot toggle is hidden at 600px and below; the choice is stored in `bk-tier-compact`, set aside on phones and restored on desktop.

**Motion.** The earlier version drew the move on a canvas, which repainted every frame. It now uses FLIP on the real ball nodes (`dashboard/pieces.js`):

1. Read each visible ball's position, row by row (at most 400 tracked balls).
2. Toggle `.compact`, read the new positions.
3. Give each ball an inline `translate`/`scale` from new to old, force one layout, then add `.bk-flip-run` so CSS transitions `transform` to none over 500ms (`cubic-bezier(.22,.61,.36,1)`).
4. Balls that leave the visible set (Show all/fewer) fade from fixed-position copies; headers and badges fade in.

Only `transform` and `opacity` animate, so the browser composites the motion without layout or paint per frame. Any resize, filter, search or view change finishes the motion at once. With reduced motion the switch is instant. `window.bkTierMotionStats` records the last run (mode, setup time, tracked and exiting balls, frame timings, how it ended).

**Measured** (headless Chromium, software rendering, so slower than a real GPU; treat as upper bounds):

- Earlier canvas version: 5 to 12 dropped compositor frames per toggle that affected smoothness, plus about 24 partial frames.
- Current version: 1 to 2 dropped frames per toggle. Setup (both layout reads and the one forced layout) about 2ms at 1x scale and 24 to 50ms at 2x scale with 59 tracked and 60 exiting balls.

Not verified on real hardware or Safari/Firefox. Check by eye on a desktop before merging.

## Wishlist planning

- Viewer: priority (▲ ● ▼) and an optional target price per photo, saved in this browser (`bk-wishlist-plan-v1`, `{id: {priority, target}}`) and included in backups. Tiles show a badge.
- The owner removed the planner bar (search, status and priority filters, sorting), budget picks and the "possibly owned" hint. A backup that still carries the old `bk-wishlist-budget-v1` key restores with that key skipped.
- Hosted **Got it**: a destination select (B2, B1, BakuTech; Support goes to Support), a pending marker in `bk-wish-got-pending` so a retry never adds twice, and a check of the row's Status column before adding. The static site stays read-only.

## Support tab: no Diecast column

The Support tab's Diecast checkbox column is gone; the one diecast piece (#6 Falcon Fly) says "Diecast" in its notes. The Support loader finds columns by header and treats a piece as diecast when its notes say so, so the rivet artwork and "Diecast" labels still appear. Columns are now `#, Name, Type, Season, Attribute, Accent, Est. Value (USD), Notes`.

## Sheet dropdowns

Repeated values are picked from dropdowns in the sheet: Attribute and Finish / Edition on B2, B1 and BakuTech, Confidence on B1 and BakuTech, Type, Season, Attribute and Accent on Support, and Section, Group, Kind, Tag and Status on the Wishlist. Lists that can need a new value (finishes, sections, tags, split attributes) warn rather than reject.

## Shared schema

`dashboard/schema.js` holds a JSON block between `/*SCHEMA*/` and `/*END*/`: attributes, seasons, accents, Support categories (type, plural, colour), Support seasons, sheet headers, Wishlist kinds and statuses, planning priorities. It is deep-frozen and exposed as `window.bkSchema` (or `module.exports`). The dashboard scripts, `standalone/model.js` and `tools/update_data.py` read it; the importer parses the JSON without running JavaScript. `tests/schema.test.cjs` checks that browser and Python see the same values, that snapshots match the headers, that `schema.js` loads before its readers, and that no dashboard script keeps its own copy of these lists.

The importer validates every CSV, then stages each new file, keeps a copy of each old one, and swaps them in; if any swap fails, the swapped files are put back. Tests cover a bad batch and a write that fails halfway.

## Backups

- **JSON (version 2):** the four collection datasets, Wishlist with Cards, settings, and a list of photo IDs. Version 1 still restores and keeps the current Wishlist.
- **ZIP:** `backup.json`, `photos.json` (`{format: "bakugan-tracker-photos", version: 1, files: {id: {path, sha256, bytes, type}}, missing: [...]}`) and `photos/<sha256>.<webp|png|jpg>`, each distinct photo once. Written uncompressed; deflated entries are accepted so an OS re-zip still restores. Full export of the current collection: 251 photos, 3.2 MB, under a second in headless Chromium.
- **Checks before use:** names limited to those three forms (no absolute paths, `..`, backslashes or other folders), no duplicates, no encryption, no ZIP64; at most 5,000 files, 300 MB archive, 400 MB unpacked, 20 MB per JSON, 15 MB per photo; CRC-32 per entry; magic bytes must match the extension; SHA-256 must match the manifest; every photo file must be listed and every listed ID must be one the backup uses.
- **Settings:** only known preferences with their allowed values (`bk-theme`, `bk-pview`, `bk-spview`, `bk-iside`, `bk-cview`, `bk-ckind`, `bk-bkind`, `bk-wsub`, `bk-wsize`, `bk-tier-compact`) and validated planning data (`bk-wishlist-plan-v1`). Reserved keys and anything outside `bk-` are refused; caches (`bk-swarm`) and hosted-only state (`bk-wish-got-pending`) and unknown keys are skipped, and the preview says how many.
- **Restore:** datasets are parsed first; ZIP photos go into IndexedDB (`bk-photos`, blobs keyed by SHA-256, plus an ID map); the map is switched, then local storage is written in one transaction. If storage fails, both go back. One operation at a time. Unreferenced blobs are cleaned up afterwards.
- **Return to published data:** fetches every published dataset first, then drops the restored snapshot and the local photo map. Preferences and planning stay.
- Tests (`tests/archive.test.cjs`, `tests/model.test.cjs`, browser tests) cover: round trip with duplicate photos, compressed archives, unsafe paths, damaged, truncated, duplicated, oversized, crowded and encrypted archives, fake images, checksum mismatch, manifest errors, invalid planning data, reserved keys, duplicate and missing IDs, quota failure with rollback, two operations at once, repeated restore, reload persistence, a failed reset fetch, reset keeping preferences, legacy restore keeping the Wishlist, malformed file and cancel in the dialog.

## Support Breakdown

Unchanged from `e9e2aa7`. A unit test now checks the real Support data packs at 840px wide in no more than 500px. On the page the container is narrower than 840 at most widths (about 765px at a 900px window, 672px at 1280); at those widths it measured 455 and 442px tall.

## Tests

```sh
node --test tests/*.test.cjs        # 51 tests; browser tests need Playwright and Chromium (CI installs them)
python3 tools/update_data.py --check
```

The planner's "no photo reloaded" check now watches the DOM for replaced images or changed sources instead of counting network entries, which counted photos still arriving lazily when the machine was busy.

## Not done

- **Staging deploy.** The Vercel project `bakugan-tracker-preview` (`prj_RYF3nkUUd4UAWcSAhxY4QyDsyLN1`, team `team_EeXksXqJahC0cpaRgHUx0XfF`) was not deployed: no Vercel access from this environment. Static settings stay: no framework, no build or install command, output at the repository root.
- **CI on this branch.** Run on push; the branch has not been pushed yet.
- **Real-device check** of the compact motion and the planner, and Safari/Firefox.
- Out of scope by the owner's decision: mold completion matrix, valuation history, a custom Bakugan designer, a virtual display cabinet.
