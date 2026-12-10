# Bakugan Tracker

A collection manager and visual inventory for my Bakugan collection, covering B1, B2, BakuTech, Support pieces and Wishlist entries.

[![Collection checks](https://github.com/nmishra459/bakugan-tracker/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/nmishra459/bakugan-tracker/actions/workflows/checks.yml)
[![Latest release](https://img.shields.io/github/v/release/nmishra459/bakugan-tracker)](https://github.com/nmishra459/bakugan-tracker/releases/latest)

## Get started

| Platform | Access |
|---|---|
| Web | [Open Bakugan Tracker](https://nmishra459.github.io/bakugan-tracker/) |
| Windows x64 | [Download the latest installer (.exe)](https://github.com/nmishra459/bakugan-tracker/releases/latest/download/Bakugan-Tracker-standard-x64-setup.exe) |

The web version needs no account or installation. The Windows version packages the dashboard, collection data and Wishlist photos for offline use, and automatically checks for new releases. Install once, then accept updates directly inside the app.

### Windows installation

Download and run the standalone EXE from GitHub Releases. No ZIP extraction, Git, terminal or separate developer tools are required. The standard installer downloads Microsoft WebView2 if needed; the installed app works offline.

The installer is signed with a persistent self-signed Windows certificate. Windows may show an unknown-publisher or SmartScreen warning because this is not a publicly trusted certificate. See [desktop documentation](DESKTOP.md) for verification and trust details. The updater uses its own cryptographic signing key to verify downloaded updates.

### Highlights

- Interactive collection breakdowns, price distributions, Showcase and sortable inventory.
- Procedural SVG Bakugan artwork, individual piece cards and animated opening panels.
- Normal and compact price tiers with smooth filter transitions and stable piece identities.
- Universal search, Wishlist galleries (Bakugan, Support and Cards), CSV export and PNG capture.
- Light and dark themes, responsive mobile layouts and viewport-constrained piece cards.
- Portable JSON and ZIP backups with optional photos and local restore.
- Read-only inventory preview on the public site and Windows app; editing is coming soon.
- Automated, tested and signed desktop releases from the main branch.

## Running the static site

Serve the repo folder over HTTP and open it:

```
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from disk won't work, since browsers block the data files over `file://`. It also runs on GitHub Pages (Settings → Pages → Deploy from a branch → `main`, `/ (root)`), at https://nmishra459.github.io/bakugan-tracker/.

The static site reads the bundled snapshot in `data/`. Collection, Wishlist and Edit share the same implementation as the Windows app. Edit is a read-only preview: the tables can be browsed and searched, but pieces and Wishlist photos cannot be added, changed, removed or reordered in the public builds. The separate live dashboard runtime can connect to the Google Sheet.

### Backup and restore (static site)

**Backup** in the top bar opens three tiles: **JSON**, **ZIP + photos** and **Import**.

- **JSON**: the four collection datasets, the Wishlist (including Cards) and dashboard preferences. Photos are listed by ID and still come from the published `data/photos/`.
- **ZIP with photos**: the same `backup.json`, a `photos.json` manifest and every Wishlist photo this browser can read. Identical photos are stored once (by SHA-256). Restoring a ZIP keeps its photos in this browser (IndexedDB), so they show even if the published copies change or go away.

Choose either file to restore. Before anything changes the dialog shows added, removed and changed rows per dataset, how many photos the archive carries, and how many unknown settings it will skip. Every part is checked first: dataset headers, IDs and values; settings (only known preferences; caches and reserved keys are never restored); and for a ZIP, file names, sizes, file count, checksums, image types and the manifest. If any check or write fails, nothing changes. Version 1 backups still restore and keep the current Wishlist, and backups made before the Support tab lost its Diecast column are converted on restore (a ticked box becomes "Diecast" in the piece's notes).

A restore affects only this browser or Windows app profile, never the published site or the sheet. Browser and desktop profiles are separate. Restores persist across reloads and app updates, so a restored snapshot can hide newer bundled collection data. **Return to published data** in the same dialog drops the local collection and photos and keeps preferences.

### Updating the data

Download each tab of the sheet as CSV (File > Download > Comma-separated values) and run:

```
python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv Wishlist.csv
```

This rewrites `data/priced.json`, `data/b1.json`, `data/bakutech.json`, `data/support.json` and `data/wishlist.json`, in one compact line each so a changed cell is a one-line diff. Always update snapshots this way; `--check` rejects files in any other format. Every file is checked before any is written, and the batch is applied whole or not at all: if one file fails to validate or to write, every snapshot stays as it was. `python3 tools/update_data.py --check` validates the committed snapshots. Commit the snapshots to main to update GitHub Pages and trigger a new desktop release after Collection checks pass.

Attributes, seasons, accents, Support categories and their seasons, sheet headers and Wishlist kinds and statuses are defined once, in `dashboard/schema.js`. The page reads it as a script; the importer reads the JSON between its `/*SCHEMA*/` and `/*END*/` markers without running JavaScript.

The wishlist is `data/wishlist.json` (the Wishlist tab) with its photos in `data/photos/`, one file per photo, named by the dashboard's photo id.

## What's on the page

### Collection

- **Breakdown**: every piece as an armored ball, packed into clusters by attribute, season (inside a season's cluster, Battle Brawlers B1 and B2, BakuTech 32mm and 36mm, and Mechtanium Surge Arc 1 and Arc 2 each gather on their own side; click B1, Arc 2 and so on under a season to highlight just those), price or mold, or all together as one big round cluster (All), next to a donut of value. Picking a slice greys out the other balls without regrouping them; under All, the attribute list spotlights that attribute's balls inside the one cluster
- **Showcase**: the five most valuable pieces in each attribute, with opaque standard attribute emblems, or an overall shelf of the 12 priciest (or cheapest) pieces with its own filters
- **Support**: Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits and Mechtogans from the Support tab, one row per type, each drawn as a flat shape for its type in its attribute's colour, with a Copper, Gold or Silver stripe and a rivet for diecast. They count toward the header's Value and have their own figure, a line under their season in the Breakdown's Season list, and a Support side in the Inventory (price spread, search, type, attribute and accent filters that combine, a tier list or sortable table, CSV), but never appear among the balls. The Breakdown and Showcase each have a Bakugan / Support switch: the Breakdown's Support side packs the pieces into bubbles grouped by type (or all on one shelf with All, where the type list spotlights a type's pieces) beside its own donut, with attribute and accent buttons that highlight matching pieces, and Showcase shows the five priciest of each type or, under Overall, the priciest or cheapest pieces of all, with search and filters under Overall
- **Inventory**: one search box and filter bar (several attributes and seasons at once, plus B1/B2, 32mm/36mm+ and Arc 1/Arc 2 within their season) driving three views:
  - a price spread with every piece placed by price, and the value, piece count and share of value in each price band
  - a tier list, S through F by price
  - a sortable table; tapping a row opens its card
- **Export**: the CSV button downloads the inventory as shown, with a total row. The camera button on each section, and "Save as image" on each piece card, saves what's on screen as a PNG
- **Piece cards**: tap any ball, chip or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check
- **Search** (`/` or Ctrl/Cmd+K): one search across Bakugan, Support, the Wishlist and Cards, by name, attribute, finish, season, notes or ID; a result opens its card or photo
- **Open the ball**: on a piece card, drag the ball to spin it, or click it to open it: it snaps upright and splits along its own panel lines, each piece swinging out with a mirrored twin on the other side and lifting a little toward you, while the inside glows in the piece's attribute colour (green for Gundalian Invaders Darkus) and lights the centre plates. Click again to fold it back. The balls' shading follows their finish (sharp shine on gold, steel and chrome, a soft sheen on pearl and frost, almost none on matte), the plates catch the light along their upper edges, and see-through balls show their far side faintly
- **3D view**: the flat-ball / wireframe-sphere icon controls on a piece card swap the flat ball for a 3D model of the same design, wrapped onto a lit sphere using unlit material artwork (without the 2D highlights, shading or simulated rear panels), with its panel lines pressed in as grooves. It turns slowly on its upright axis (and holds still with reduced motion on); drag it sideways to turn it yourself. Tap it to open it like the 2D ball: it turns to face you and splits along the same pieces, which swing out on inferred hinges with inset inner skins and solid cut edges, and see-through finishes use angle-dependent pigment absorption and dielectric reflections while revealing a ribbed inner chassis whose core and insert glow in the piece's attribute colour; the ball shrinks a little as it opens so every piece stays clear of the name. Tap again to close it. The choice is remembered for the next card. In a browser without WebGL the tabs go away and the flat ball stays

### Edit

**Web and Windows:** browse and search the B2, B1, BakuTech and Support spreadsheets. The page is read-only and displays an Editing coming soon indicator. Local collection editing is not available in the public builds yet.

**Live dashboard runtime only:** change cells, add or delete pieces, and synchronize with the connected Google Sheet. This requires the separate dashboard runtime and authorized Google Sheets access.

### Wishlist Got it

In the connected live dashboard only, **Got it** marks the Wishlist row and adds the piece to the B2, B1, BakuTech or Support tab you choose. It checks the row first and remembers an unfinished add, so a retry after a failure never adds the piece twice.

### Also

- Light and dark themes, remembered per browser
- Works on phones: compact top bar, responsive inventory and scrollable piece cards that fit the viewport
- On desktop the nine-dot button turns the Inventory tiers into compact strips (15px balls, band headers, no names or prices). Every ball on screen glides to its new place; balls the full view folds away fly into their tier's "Show all" button, and come back out of it. Filtering in either mode animates retained pieces into their new positions, fades and shrinks exiting pieces, and brings returning pieces back in. The normal view moves entire labeled chips; compact mode moves the balls. Reduced motion switches instantly. The choice is remembered and set aside on phones.

### Brawl

Pick two Bakugan (or shuffle) and press **Brawl!** Both roll across a tabletop toward one shared Gate Card. A Bakugan opens when its magnetic base touches the card, and stops where it lands. Balls can collide while rolling, while opening, or with one already open, and a hard enough hit knocks a held Bakugan off the card. When everything settles, a Bakugan that is open and still held to the card has stood: one standing wins, both is a draw, neither is no contest. These are the simulator's own rules, not an official ruleset. Collection value, rarity and price play no part.

The settings button opens launch speed, aim and starting orientation for each side, a choice of one shared card or a card each, slow motion, camera controls, collision shapes, diagnostics and a replay timeline. Masses and inertia are estimated from each mold's shape, not measured. Brawl's files load the first time the section opens.

Bakugan of the day is built but hidden for now (`hidden` on `#spotlight` in `index.html`).

Brawl mode and Bakugan of the day are present but hidden in the production dashboard. The experimental mechanical 3D card renderer, 3D battle simulator, offline PWA and editable local storage branches are not part of the current main release.

## Ball art

Balls are drawn in SVG from six armored panel layouts plus a hexagon layout for attribute-less pieces. Each attribute has a base layout, used for its opaque icon and Showcase emblem; other molds pick a layout by name, and every copy of a mold shares one.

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
- **Treatments**: BakuGold, bronze and diecast change the trim and tint the shell. A plain Gold finish is solid metallic gold, the blue diecast Neo Dragonoid is bright blue, and translucent pieces get a see-through shell. Split pieces show one attribute per half.
- **Rainbow** pieces have a ring of six attribute-colored sections around a red or blue center.

## Files

```
dashboard/
  index.html        the page markup; loads the files below in order
  style.css         dark theme styles
  light.css         light theme overrides (scoped to .bk.light)
  extra.css         the header figures, filter layout and Bakugan / Support switches
  theme.js          light / dark switch, run first so the page never flashes
  schema.js         attributes, seasons, headers, accents, Support categories: the one definition everything reads
  mold.js           mold names ("Blue Neo Dragonoid (Diecast)" is a Neo Dragonoid)
  ball-art.js       procedural SVG artwork, palettes, cached images and opening geometry
  ball-3d.js        the piece card's 3D view: the ball art wrapped onto a lit, turning sphere (WebGL)
  filters.js        shared inventory and Showcase filter state and controls
  core.js           loaders, calcs, Breakdown, Showcase and Inventory
  facts.js          per-piece rank, tier and copies for the cards
  card.js           the trading card (and Brawl state)
  brawl.js          registers the Brawl section and loads the files below the first time it opens
  brawl-contact.js  Brawl shapes and contacts: rolling, panel hinge paths, collisions, spring-loaded panels
  brawl-sim.js      Brawl simulation: arena layouts, launches, magnetic attachment, outcomes, replay recording
  brawl-arena.js    Brawl rendering: mold collision shapes, the tabletop and Gate Card, camera framing (WebGL)
  brawl-ui.js       Brawl controls: fighters, battle flow, settings, replay
  brawl.css         Brawl styles
  rows.js           evens out rows of cards and centres them
  pieces.js         Inventory views (Tiers / Table), the compact tier toggle and its motion, redraws for views shown after being hidden
  champs.js         Showcase: switching between per-attribute and the overall shelf
  support.js        Support pieces: their shapes, the header figure, their Breakdown and Showcase views, and the Inventory's Support side
  reveal.js         sections fade in as they scroll into view
  config.js         the Edit tab
  wishdata.js       Wishlist loaders and photo sizes
  wish.js           the Wishlist: subpages, viewer, drag to reorder, Got it
  search.js         universal search
  search.css        search palette styles
  h2i.js            html-to-image 1.11.11 (MIT, see LICENSE-html-to-image.txt), used to save sections as PNGs
  snap.js           the save-as-image buttons
  meta.json         dashboard title
  datasets/         live sources: the B2, B1 and BakuTech tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
index.html          the static site: loads d3, the runtime stand-in and the page above
standalone/         runtime.js (a small stand-in for the dashboard runtime), model.js (validation, backups, migrations),
                    archive.js (the ZIP format), backup.js (the Backup dialog), photo-store.js (restored photos in
                    IndexedDB), desktop-update.js/.css (desktop version and update controls), and page chrome
src-tauri/          the Windows app (Tauri 2); package.json holds its build scripts, DESKTOP.md explains it
data/               snapshot of the sheet tabs, in the same shape the Google Sheets API returns
tools/              CSV importer, desktop asset staging, installer artwork, signing and release manifest utilities
tests/              node --test tests/*.test.cjs (the browser tests need Playwright and Chromium);
                    visual.cjs compares screenshots with a pinned reference, performance.cjs measures timings
vendor/             d3 7.9.0 (ISC license)
```

The sheet also has a **Seasons** tab mapping each mold to the season it debuted in; the B2 tab's Season column looks it up.

`dashboard/index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings), `d3`, and a `runtime` object for connector, user, asset and download access. `standalone/runtime.js` provides the same `dash` calls for the static site, reading `data/` instead. In the live dashboard the datasets read the sheet through the Google Sheets connector with the viewer's own Google access.

### Stylesheet structure

Dashboard stylesheets load in the order declared in `dashboard/index.html`. The original stylesheet is split at top-level section boundaries, preserving the cascade. `style.css` holds foundations, followed by `piece-card.css`, `navigation-wishlist.css`, `filters-shared-ui.css`, `breakdown.css`, `surface-editor.css`, `support.css` and `compact-wishlist.css`. Theme and small layout overrides (`light.css`, `extra.css`) and `search.css` follow these files. Keep relative asset paths and stylesheet order intact when moving rules.

Universal search (`/` or Ctrl/Cmd+K) indexes owned Bakugan, Support and Wishlist entries including cards. Search names, attributes, finishes, seasons, notes, IDs and Wishlist categories; results open the existing piece or photo viewer. Unnamed photos are indexed by their recorded category and ID, not inferred from their image.

### Tests and CI

Every push runs **Collection checks**: the unit and browser tests, `update_data.py --check`, the performance benchmark, and a screenshot comparison of every page, theme and width against a reviewed commit pinned in `.github/workflows/checks.yml`. Pixel differences above 2.5% of a screen produce advisory warnings and a GitHub Actions summary, not release failures. Reference, actual and difference images and the JSON report are still uploaded. Browser errors, missing required UI, screenshot capture failures and horizontal overflow remain blocking. Set `BK_VISUAL_STRICT=1` for an optional strict visual audit. Move the pinned commit only after reviewing an intentional change. Pushes to `main` also build a Windows installer for development. When Collection checks succeed on the current main commit and production releases are enabled, the Desktop release workflow builds and verifies a signed installer, checks its SHA-256, and publishes the EXE and signed updater assets together on GitHub Releases.

See [desktop documentation](DESKTOP.md) for the release lifecycle, signing credentials, installer editions and update behavior. The public download URL always points to the latest release rather than a temporary CI artifact.

### Performance measurements

Run `node tests/performance.cjs` after installing Playwright and Chromium. The benchmark measures startup, warm compact-tier filter changes, full-transition frame gaps, artwork cache usage, and search query time. Reports are uploaded by CI as `performance-results/report.json`. It checks that all matching pieces remain rendered and reuse their nodes; timings are informational until repeated runs establish a reliable baseline. No fixed animation count or FPS-driven visual degradation is used.

## Development

See [ENGINEERING.md](ENGINEERING.md) for the maintained engineering rules, architecture invariants, release checks and deferred work. See [DESKTOP.md](DESKTOP.md) for Windows build instructions and the installed-app manual checklist. Git history is the archive for superseded handoffs; do not use old handoffs as current specifications.
