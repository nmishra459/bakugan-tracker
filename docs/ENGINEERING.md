# Engineering guide

Technical reference for Bakugan Tracker. For downloads and the feature overview, see [README.md](../README.md). For native builds and signing, see [DESKTOP.md](DESKTOP.md).

## Running the static site

Stage the web application and serve it over HTTP:

```
node tools/web-build.cjs
python3 -m http.server 8000 --directory web-dist
# then open http://localhost:8000
```

Opening `web/index.html` straight from disk won't work, since browsers block the data files over `file://`. It also runs on GitHub Pages (Settings → Pages → Source → GitHub Actions), at https://nmishra459.github.io/bakugan-tracker/.

The static site reads the bundled snapshot in `web/data/`. Collection, Wishlist and Edit share the same implementation as the Windows app. Collection records and Wishlist entries can be edited locally; the published snapshot remains unchanged. Optional cross-device sync is documented in [SYNC.md](SYNC.md). The separate live dashboard runtime can connect to the Google Sheet.

### Backup and restore (static site)

**Backup** in the top bar opens three tiles: **JSON**, **ZIP + photos** and **Import**.

- **JSON**: the four collection datasets, the Wishlist (including Cards) and dashboard preferences. Photos are listed by ID and still come from the published `web/data/photos/`.
- **ZIP with photos**: the same `backup.json`, a `photos.json` manifest and every Wishlist photo this browser can read. Identical photos are stored once (by SHA-256). Restoring a ZIP keeps its photos in this browser (IndexedDB), so they show even if the published copies change or go away.

Choose either file to restore. Before anything changes the dialog shows added, removed and changed rows per dataset, how many photos the archive carries, and how many unknown settings it will skip. Every part is checked first: dataset headers, IDs and values; settings (only known preferences; caches and reserved keys are never restored); and for a ZIP, file names, sizes, file count, checksums, image types and the manifest. If any check or write fails, nothing changes. Version 1 backups still restore and keep the current Wishlist, and backups made before the Support tab lost its Diecast column are converted on restore (a ticked box becomes "Diecast" in the piece's notes).

A restore affects only this browser or Windows app profile, never the published site or the sheet. Browser and desktop profiles are separate. Restores persist across reloads and app updates, so a restored snapshot can hide newer bundled collection data. **Return to published data** in the same dialog drops the local collection and photos and keeps preferences.

### Updating the data

Download each tab of the sheet as CSV (File > Download > Comma-separated values) and run:

```
python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv Wishlist.csv
```

This rewrites `web/data/priced.json`, `web/data/b1.json`, `web/data/bakutech.json`, `web/data/support.json` and `web/data/wishlist.json`, in one compact line each so a changed cell is a one-line diff. Always update snapshots this way; `--check` rejects files in any other format. Every file is checked before any is written, and the batch is applied whole or not at all: if one file fails to validate or to write, every snapshot stays as it was. `python3 tools/update_data.py --check` validates the committed snapshots. Commit snapshots to update GitHub Pages; bump the application version when publishing a new desktop release.

Attributes, seasons, accents, Support categories and their seasons, sheet headers and Wishlist kinds and statuses are defined once, in `web/dashboard/schema.js`. The page reads it as a script; the importer reads the JSON between its `/*SCHEMA*/` and `/*END*/` markers without running JavaScript.

The wishlist is `web/data/wishlist.json` (the Wishlist tab) with its photos in `web/data/photos/`, one file per photo, named by the dashboard's photo id.

## What's on the page

### Collection

- **Breakdown**: every piece as an armored ball, packed into clusters by attribute, season (inside a season's cluster, Battle Brawlers B1 and B2, BakuTech 32mm and 36mm, and Mechtanium Surge Arc 1 and Arc 2 each gather on their own side; click B1, Arc 2 and so on under a season to highlight just those), price or mold, or all together as one big round cluster (All), next to a donut of value. Picking a slice greys out the other balls without regrouping them; under All, the attribute list spotlights that attribute's balls inside the one cluster
- **Showcase**: the five most valuable pieces in each attribute, or an overall shelf of the 12 priciest (or cheapest) pieces with its own filters
- **Support**: Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits and Mechtogans from the Support tab, one row per type, each drawn as a flat shape for its type in its attribute's colour, with a Copper, Gold or Silver stripe. They count toward the header's Value and have their own figure, a line under their season in the Breakdown's Season list, and a Support side in the Inventory (price spread, search, type, attribute and accent filters that combine, a tier list or sortable table, CSV), but never appear among the balls. The Breakdown and Showcase each have a Bakugan / Support switch: the Breakdown's Support side packs the pieces into bubbles grouped by type (or all on one shelf with All, where the type list spotlights a type's pieces) beside its own donut, with attribute and accent buttons that highlight matching pieces, and Showcase shows the five priciest of each type or, under Overall, the priciest or cheapest pieces of all, with search and filters under Overall
- **Inventory**: one search box and filter bar (several attributes and seasons at once, plus B1/B2, 32mm/36mm+ and Arc 1/Arc 2 within their season) driving three views:
  - a price spread with every piece placed by price, and the value, piece count and share of value in each price band
  - a tier list, S through F by price
  - a sortable table; tapping a row opens its card
- **Export**: the CSV button downloads the inventory as shown, with a total row. The camera button on each section, and "Save as image" on each piece card, saves what's on screen as a PNG
- **Piece cards**: tap any ball, chip or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check
- **Search** (`/` or Ctrl/Cmd+K): one search across Bakugan, Support, the Wishlist and Cards, by name, attribute, finish, season, notes or ID; a result opens its card or photo
- **Open the ball**: on a piece card, drag the ball to spin it, or click it to open it: it snaps upright and splits along its own panel lines, each piece swinging out with a mirrored twin on the other side. Click again to fold it back

### Edit

**Web and Windows:** browse, search, create, edit and delete local collection records. Edits are schema-validated and support session undo and redo.

**Live dashboard runtime only:** change cells, add or delete pieces, and synchronize with the connected Google Sheet. This requires the separate dashboard runtime and authorized Google Sheets access.

### Wishlist Got it

In the connected live dashboard only, **Got it** marks the Wishlist row and adds the piece to the B2, B1, BakuTech or Support tab you choose. It checks the row first and remembers an unfinished add, so a retry after a failure never adds the piece twice.

### Also

- Light and dark themes, remembered per browser
- Works on phones: compact top bar, responsive inventory and scrollable piece cards that fit the viewport
- On desktop the nine-dot button turns the Inventory tiers into compact strips (15px balls, band headers, no names or prices). Every ball on screen glides to its new place; balls the full view folds away fly into their tier's "Show all" button, and come back out of it. Filtering in either mode animates retained pieces into their new positions, fades and shrinks exiting pieces, and brings returning pieces back in. The normal view moves entire labeled chips; compact mode moves the balls. Reduced motion switches instantly. The choice is remembered and set aside on phones.

Brawl mode and Bakugan of the day are present but hidden in the production dashboard. The experimental mechanical 3D card renderer and 3D battle simulator are not part of the current main release. Offline PWA support and editable local storage are available.

## Ball art

Balls are drawn in SVG from six armored panel layouts plus a hexagon layout for attribute-less pieces. Each attribute has an opaque base layout, used for its icon and Showcase emblem independently of the finish of its most valuable piece. Inventory molds pick a layout deterministically by normalized mold name; every copy of a mold shares one.

Colors depend on the season the mold debuted in:

| Attribute | BB / NV | GI | MS |
|---|---|---|---|
| Pyrus | red + orange-yellow | red + orange | red + silver |
| Subterra | dark brown + orange | light brown + dark brown | light brown + silver |
| Aquos | blue + sea green | blue + red | blue + silver |
| Darkus | black + purple | black + green | black + silver |
| Haos | grey + gold | white + yellow | white + silver |
| Ventus | teal + dark green | bright green + white | bright green + silver |

- **B1** pieces use a simpler version of their mold's layout (main plates only) and carry a B1 tag.
- **BakuTech** pieces use a busier version with a steel spine and steel plates.
- **Treatments**: The renderer selects shell, accent and secondary plate colors by finish and, where needed, by attribute or mold. Gold, bronze, steel, pearl, frost, crimson, flip, granite, shadow, camo, BakuBlue, BakuCore, matte, chrome, hex and eclipse have dedicated palettes or effects. A plain Gold finish is solid metallic gold, the blue diecast Neo Dragonoid is bright blue, and translucent pieces get a see-through shell. Split pieces show one attribute per half.
- **Additional palettes**: BakuSurge uses black/red; BakuStealth uses black/green for Ventus and muted light brown for Pyrus Lumino Dragonoid. BakuNeon uses translucent red-orange, pink or green; Pyrus BakuLyte uses translucent red with silver-white trim. Evil Twin Helix Dragonoid uses burgundy/steel-blue/ivory, Dharak pearl-white/ice-blue, and Coredem chocolate-brown/raspberry/slate. Gif Jinryu and Blan Shoult use black/gold. Pyrus BakuBlaster retains the standard season palette. Variant-specific treatment keys distinguish these palettes in the shared SVG cache. The Neon and Lyte palettes are approximations.
- **Rainbow** pieces have a ring of six attribute-colored sections around a red or blue center.

## Files

```
web/dashboard/
  index.html        the page markup; loads the files below in order
  style.css         dark theme styles
  light.css         light theme overrides (scoped to .bk.light)
  extra.css         the header figures, filter layout and Bakugan / Support switches
  theme.js          light / dark switch, run first so the page never flashes
  schema.js         attributes, seasons, headers, accents, Support categories: the one definition everything reads
  mold.js           mold names ("Blue Neo Dragonoid (Diecast)" is a Neo Dragonoid)
  ball-art.js       procedural SVG artwork, palettes, cached images and opening geometry
  filters.js        shared inventory and Showcase filter state and controls
  dom.js            Shared DOM creation and season abbreviations
  core.js           shared collection view dependencies, filters, counters and CSV export
  breakdown-field.js interactive Bakugan cluster layout and zoom
  breakdown-summary.js attribute, season, price and mold side panels; shared donut icons
  price-spread.js    price scatter/strips and deferred rendering helper
  inventory-tiers.js tier list rendering and retained chips
  inventory-table.js inventory table sorting and rendering
  showcase.js        ranking and showcase cards
  facts.js          per-piece rank, tier and copies for the cards
  card-motion.js    Procedural seam segmentation, opening and spin interactions
  card.js           Trading card rendering and shared Brawl state
  card-extras.js    Daily spotlight and Brawl arena
  rows.js           evens out rows of cards and centres them
  pieces.js         Inventory views (Tiers / Table), the compact tier toggle and its motion, redraws for views shown after being hidden
  champions.js      Showcase: switching between per-attribute and the overall shelf
  support.js        shared Support artwork, icons, filters and counters
  support-inventory.js Support inventory, price spread, tiers and CSV export
  support-showcase.js Support ranking cards and shelf
  support-breakdown.js Support clusters, donut and interaction
  reveal.js         sections fade in as they scroll into view
  config-fields.js  Inventory editor inputs, dropdowns and swatches
  config-legacy.js  Legacy Google Sheets inventory persistence adapter
  config.js         Inventory editor table and local persistence
  wish-data.js      Wishlist loaders and photo sizes
  wish.js           Wishlist shared state, category helpers and edit readiness
  wish-legacy.js    Legacy Google Sheets Wishlist persistence adapter
  wish-edit.js      Local Wishlist photo uploads and collection mutations
  wish-gallery.js   Wishlist navigation, gallery reconciliation, layout and drag to reorder
  wish-viewer.js    Wishlist photo viewer and acquisition form
  search.js         universal search
  search.css        search palette styles
  h2i.js            html-to-image 1.11.11 (MIT, see LICENSE-html-to-image.txt), used to save sections as PNGs
  snapshot-export.js the save-as-image buttons
  meta.json         dashboard title
  datasets/         live sources: the B2, B1 and BakuTech tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
web/index.html      the static site: loads d3, the runtime stand-in and the page above
web/runtime/        runtime.js (collection persistence and runtime integration), runtime-data.js (loaders and calculations),
                    runtime-draw.js (render scheduling), runtime-page.js (page assembly and startup), model.js (validation, backups, migrations),
                    archive.js (the ZIP format), backup.js (the Backup dialog), photo-store.js (restored photos in
                    IndexedDB), desktop-update.js (native update controls), desktop-update.css (shared footer), settings-dialogs.css (sync/offline dialogs), and page chrome
src-tauri/          the Windows app (Tauri 2); package.json holds its build scripts, docs/DESKTOP.md explains it
web/data/           snapshot of the sheet tabs, in the same shape the Google Sheets API returns
tools/              CSV importer, desktop asset staging, installer artwork, signing and release manifest utilities
tests/              node --test tests/*.test.cjs (the browser tests need Playwright and Chromium);
                    visual.cjs compares screenshots with a pinned reference, performance.cjs measures timings
web/vendor/         d3 7.9.0 (ISC license)
```

The sheet also has a **Seasons** tab mapping each mold to the season it debuted in; the B2 tab's Season column looks it up.

`web/dashboard/index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings), `d3`, and a `runtime` object for connector, user, asset and download access. `web/runtime/runtime.js` provides the same `dash` calls for the static site, reading `web/data/` instead. In the live dashboard the datasets read the sheet through the Google Sheets connector with the viewer's own Google access.

### Stylesheet structure

Dashboard stylesheets load in the order declared in `web/dashboard/index.html`. The original stylesheet is split at top-level section boundaries, preserving the cascade. `style.css` holds foundations, followed by `piece-card.css`, `navigation-wishlist.css`, `filters-shared-ui.css`, `breakdown.css`, `surface-editor.css`, `support.css` and `compact-wishlist.css`. Theme and small layout overrides (`light.css`, `extra.css`) and `search.css` follow these files. Keep relative asset paths and stylesheet order intact when moving rules.

Universal search (`/` or Ctrl/Cmd+K) indexes owned Bakugan, Support and Wishlist entries including cards. Search names, attributes, finishes, seasons, notes, IDs and Wishlist categories; results open the existing piece or photo viewer. Unnamed photos are indexed by their recorded category and ID, not inferred from their image.

### Tests and CI

Every push runs **Collection checks**: the unit and browser tests, `update_data.py --check`, the performance benchmark, and a screenshot comparison of every page, theme and width against a reviewed commit pinned in `.github/workflows/checks.yml`. Pixel differences above 2.5% of a screen produce advisory warnings and a GitHub Actions summary, not release failures. Reference, actual and difference images and the JSON report are still uploaded. Browser errors, missing required UI, screenshot capture failures and horizontal overflow remain blocking. Set `BK_VISUAL_STRICT=1` for an optional strict visual audit. Move the pinned commit only after reviewing an intentional change. Pushes to `main` also build a Windows installer for development. When Collection checks succeed on the current main commit and production releases are enabled, the Desktop release workflow builds and verifies a signed installer, checks its SHA-256, and publishes the EXE and signed updater assets together on GitHub Releases.

See [desktop documentation](DESKTOP.md) for the release lifecycle, signing credentials, installer editions and update behavior. The public download URL always points to the latest release rather than a temporary CI artifact.

### Dependencies

Installs are reproducible. `package-lock.json` pins the Tauri CLI (`@tauri-apps/cli` is an exact version in `package.json`), and `src-tauri/Cargo.lock` and `native-storage/Cargo.lock` pin the Rust crates. Desktop workflows use `npm ci`; the storage tests use `cargo test --locked`. The tools the tests and `tools/pwa_icons.cjs` need (Playwright, pngjs, pixelmatch, sharp, PGlite) live in `tests/package.json` with their own lockfile, install with `npm ci --prefix tests`, and are never installed by desktop builds. Update a lock deliberately in its own commit; keep the CLI and `tauri` crate on the same minor version. `node tools/version.cjs patch|minor|major|--sync` keeps `package-lock.json` in step with the application version.

### Performance measurements

Run `node tests/performance.cjs` after installing Playwright and Chromium. The benchmark measures startup, warm compact-tier filter changes, full-transition frame gaps, artwork cache usage, and search query time. Reports are uploaded by CI as `performance-results/report.json`. It checks that all matching pieces remain rendered and reuse their nodes; timings are informational until repeated runs establish a reliable baseline. No fixed animation count or FPS-driven visual degradation is used.

## Shared collection storage

The persistence contract in web/runtime/collection-store.js is independent of the rendering layer and storage engine. An adapter implements read() and atomic compareAndSwap(expectedRevision, nextEnvelope). The envelope has schema 1, a monotonic revision, a validated portable version-2 backup (or null for published defaults), and a content-addressed photo map. Reset increments the revision rather than deleting it, so older writers cannot resurrect deleted data.

The web adapter stores the envelope and photo map in one IndexedDB transaction in the existing bk-photos database. Imported photo blobs are written before the commit and referenced by SHA-256. Old localStorage backups are migrated only after validation and a successful commit. Existing JSON and ZIP exports keep their formats. UI preferences remain localStorage-based and are rolled back on rejected writes. Unreferenced blobs are retained for now so an older open window can still export its own revision; later garbage collection must account for active readers.

An older window must reload before changing a newer revision. The same adapter interface backs the browser (IndexedDB), the Windows app (SQLite, see below) and optional cross-device sync (see `SYNC.md`). The published dataset remains the initial source. On the static site, the Edit tab supports inline editing with fixed-value columns (attribute, season, accent, type, kind, status) picked from the schema's lists; edits are saved to this browser or app only, with undo and redo for the current session.

### Desktop integration

The desktop staging script inserts native-adapter.js before runtime.js. Tauri exposes narrowly scoped commands for reading and compare-and-swap writing a SQLite envelope and storing content-addressed photo blobs. SQLite lives in the application's local data directory. On first startup with an empty SQLite database, the app attempts to migrate an existing IndexedDB envelope or legacy localStorage backup and its photo bytes. The old IndexedDB data is retained; a migration failure does not permit writes. Web builds continue to use IndexedDB and do not load the native bridge. Migration reads have bounded waits. On failure, the published collection is shown with a visible warning and writes are refused; reload to retry. The packaged browser regression simulates native IPC, verifies failed migration preserves legacy data, and checks a successful retry and reopening with photos. Actual Windows upgrade verification is still required.

## Compact tier transitions

The nine-dot toggle turns Inventory tiers into strips of 15px balls with band headers (range, count, share, value, median) and no names or prices. It is hidden at 600px and below. The choice is stored in `bk-tier-compact`, set aside on phones and restored on desktop.

Motion is FLIP on the real ball nodes (`web/dashboard/pieces.js`); only `transform` and `opacity` animate:

1. Read every laid-out ball once.
2. Toggle the layout and read again.
3. Move each ball back with an inline transform, force one layout, then let the transition run for 500ms.

Rules that must not regress:
- **Every ball on screen moves.** Every ball on screen at either end of the toggle moves.
- **Folded balls.** Balls the full view folds away fly into their tier's "Show all" button as stand-ins, shrinking and fading; balls coming back fly out of it.
- **Pills.** Pills and their text fade in together as the balls land.
- **Clean-up.** It is timed from the first drawn frame, not from the click.
- **Interruptions.** A resize, filter, search or view change finishes the motion at once.
- **Reduced motion.** The switch is instant.
- **Filter changes in compact view.** These animate the same way, with keyed ball transitions, and the tier list reuses its chip nodes across filter changes.

`window.bkTierMotionStats` and `window.bkTierRenderStats` record the last run.

## Development conventions

- Use one task per branch from the latest `main`; direct changes to `main` require owner approval. Do not open pull requests, issues or comments unless requested.
- Run the checks documented in the README before pushing. For visible changes, capture desktop and mobile screenshots in both themes.
- Use flat solid colours, clear control symbols, balanced grids and in-place transitions. Preserve reduced-motion support and avoid dropped frames.
- Runtime modules in `web/runtime/` receive what they depend on as arguments (`bkCreateRuntimeData(modelApi, schedule)`, `bkCreateDrawScheduler(readData)`, `bkStartDashboard({…, datasetNames})`), so each can be tested on its own in `tests/runtime-modules.test.cjs`. Dashboard scripts share state only through named `window.bk*` objects such as `bkDom` and `bkBallArt`, never through top-level bindings.
- A drawing is mounted once per element. Listeners it attaches to `window` or `document` use an `AbortController` signal that its `unmount` aborts; observers and timers are released there too.
- Update published snapshots through `tools/update_data.py`; local edits and sync must not change the published data. Preserve the centralized schema and legacy backup migration, including conversion of the former Support Diecast column into notes.

### Web deployment

`web/` contains the deployable application sources. `node tools/web-build.cjs` stages them in `web-dist/` together with the root license, release history, and `legal/`. The production Pages job publishes that directory after Collection checks succeed on main. Set the repository Pages source to GitHub Actions before merging the layout migration. The published site URL, service-worker scope, storage identifiers and photo URLs remain unchanged. Vercel is for manual previews only; its output directory is `web-dist/`.
