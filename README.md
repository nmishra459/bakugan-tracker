# Bakugan Tracker

A dashboard for my Bakugan collection. There are two ways to run it:

- **Static site (this repo on its own).** `index.html` at the top of the repo runs the page from a snapshot of the sheet committed in `data/`. No accounts, connectors or network calls are needed.
- **Live dashboard.** `dashboard/` is the same page as it runs inside a dashboard runtime, reading straight from my Bakugan Inventory Google Sheet, with editing in place.
- **Windows app.** The static site packaged as a desktop app that works offline. See `DESKTOP.md`.

## Running the static site

Serve the repo folder over HTTP and open it:

```
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from disk won't work, since browsers block the data files over `file://`. It also runs on GitHub Pages (Settings → Pages → Deploy from a branch → `main`, `/ (root)`), at https://nmishra459.github.io/bakugan-tracker/.

The static copy shows the Collection, Wishlist and Edit pages: the piece cards, search, filters, light mode, CSV export and save-as-image. Edit is look-only here: the tables can be browsed and searched, but nothing can be added, changed or removed, and wishlist photos can't be added or moved.

### Backup and restore (static site)

**Backup** in the top bar opens three tiles: **JSON**, **ZIP + photos** and **Import**.

- **JSON**: the four collection datasets, the Wishlist (including Cards) and dashboard preferences. Photos are listed by ID and still come from the published `data/photos/`.
- **ZIP with photos**: the same `backup.json`, a `photos.json` manifest and every Wishlist photo this browser can read. Identical photos are stored once (by SHA-256). Restoring a ZIP keeps its photos in this browser (IndexedDB), so they show even if the published copies change or go away.

Choose either file to restore. Before anything changes the dialog shows added, removed and changed rows per dataset, how many photos the archive carries, and how many unknown settings it will skip. Every part is checked first: dataset headers, IDs and values; settings (only known preferences; caches and reserved keys are never restored); and for a ZIP, file names, sizes, file count, checksums, image types and the manifest. If any check or write fails, nothing changes. Version 1 backups still restore and keep the current Wishlist, and backups made before the Support tab lost its Diecast column are converted on restore (a ticked box becomes "Diecast" in the piece's notes).

A restore affects this browser only, never the published site or the sheet, and it persists across reloads, so it can hide later published updates. **Return to published data** in the same dialog drops the local collection and photos and keeps preferences.

### Updating the data

Download each tab of the sheet as CSV (File > Download > Comma-separated values) and run:

```
python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv Wishlist.csv
```

This rewrites `data/priced.json`, `data/b1.json`, `data/bakutech.json`, `data/support.json` and `data/wishlist.json`, in one compact line each so a changed cell is a one-line diff. Always update snapshots this way; `--check` rejects files in any other format. Every file is checked before any is written, and the batch is applied whole or not at all: if one file fails to validate or to write, every snapshot stays as it was. `python3 tools/update_data.py --check` validates the committed snapshots. Commit them and the site updates.

Attributes, seasons, accents, Support categories and their seasons, sheet headers and Wishlist kinds and statuses are defined once, in `dashboard/schema.js`. The page reads it as a script; the importer reads the JSON between its `/*SCHEMA*/` and `/*END*/` markers without running JavaScript.

The wishlist is `data/wishlist.json` (the Wishlist tab) with its photos in `data/photos/`, one file per photo, named by the dashboard's photo id.

## What's on the page

### Collection

- **Breakdown**: every piece as an armored ball, packed into clusters by attribute, season (inside a season's cluster, Battle Brawlers B1 and B2, BakuTech 32mm and 36mm, and Mechtanium Surge Arc 1 and Arc 2 each gather on their own side; click B1, Arc 2 and so on under a season to highlight just those), price or mold, or all together as one big round cluster (All), next to a donut of value. Picking a slice greys out the other balls without regrouping them; under All, the attribute list spotlights that attribute's balls inside the one cluster
- **Showcase**: the five most valuable pieces in each attribute, or an overall shelf of the 12 priciest (or cheapest) pieces with its own filters
- **Support**: Traps, Battle Gear, Mobile Assaults, BakuNano and Battle Suits from the Support tab, one row per type, each drawn as a flat shape for its type in its attribute's colour, with a Copper, Gold or Silver stripe and a rivet for diecast. They count toward the header's Value and have their own figure, a line under their season in the Breakdown's Season list, and a Support side in the Inventory (price spread, search, type, attribute and accent filters that combine, a tier list or sortable table, CSV), but never appear among the balls. The Breakdown and Showcase each have a Bakugan / Support switch: the Breakdown's Support side packs the pieces into bubbles grouped by type (or all into one round cluster with All, where the type list spotlights a type's pieces) beside its own donut, with attribute and accent buttons that highlight matching pieces, and Showcase shows the five priciest of each type or, under Overall, the priciest or cheapest pieces of all, with search and filters under Overall
- **Inventory**: one search box and filter bar (several attributes and seasons at once, plus B1/B2, 32mm/36mm+ and Arc 1/Arc 2 within their season) driving three views:
  - a price spread with every piece placed by price, and the value, piece count and share of value in each price band
  - a tier list, S through F by price
  - a sortable table; tapping a row opens its card
- **Export**: the CSV button downloads the inventory as shown, with a total row. The camera button on each section, and "Save as image" on each piece card, saves what's on screen as a PNG
- **Piece cards**: tap any ball, chip or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check
- **Search** (`/` or Ctrl/Cmd+K): one search across Bakugan, Support, the Wishlist and Cards, by name, attribute, finish, season, notes or ID; a result opens its card or photo
- **Open the ball**: on a piece card, drag the ball to spin it, or click it to open it: it snaps upright and splits along its own panel lines, each piece swinging out with a mirrored twin on the other side. Click again to fold it back

### Edit

Edit the B2, B1, BakuTech and Support tabs straight from the page: change any cell, add a piece or delete one. Search, tab switching and the delete check work instantly in the page; saves go to the sheet in the background, one after another, and the page reloads the tab once you stop typing. Edits made in the sheet show up within a minute.

### Wishlist Got it

On the hosted dashboard, **Got it** marks the Wishlist row and adds the piece to the B2, B1, BakuTech or Support tab you choose. It checks the row first and remembers an unfinished add, so a retry after a failure never adds the piece twice.

### Also

- Light and dark themes, remembered per browser
- Works on phones: compact top bar, one strip per price band
- On desktop the nine-dot button turns the Inventory tiers into compact strips (15px balls, band headers, no names or prices). Every ball on screen glides to its new place; balls the full view folds away fly into their tier's "Show all" button, and come back out of it. Filtering in compact view moves the balls the same way. Reduced motion switches instantly. The choice is remembered and set aside on phones.

Brawl mode and Bakugan of the day are built but hidden for now (`hidden` on `#brawl` and `#spotlight` in `index.html`).

## Ball art

Balls are drawn in SVG from six armored panel layouts plus a hexagon layout for attribute-less pieces. Each attribute has a base layout, used for its icon and for the mold of its most valuable piece; other molds pick a layout by name, and every copy of a mold shares one.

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
  extra.css         the header figures, filter layout and Bakugan / Support switches; loaded last
  theme.js          light / dark switch, run first so the page never flashes
  schema.js         attributes, seasons, headers, accents, Support categories: the one definition everything reads
  mold.js           mold names ("Blue Neo Dragonoid (Diecast)" is a Neo Dragonoid)
  ball-art.js       procedural SVG artwork, palettes, cached images and opening geometry
  filters.js        shared inventory and Showcase filter state and controls
  core.js           loaders, calcs, Breakdown, Showcase and Inventory
  facts.js          per-piece rank, tier and copies for the cards
  card.js           the trading card (and Brawl state)
  rows.js           evens out rows of cards and centres them
  pieces.js         Inventory views (Tiers / Table), the compact tier toggle and its motion, redraws for views shown after being hidden
  champs.js         Showcase: switching between per-attribute and the overall shelf
  support.js        Support pieces: their shapes, the header figure, their Breakdown and Showcase views, and the Inventory's Support side
  reveal.js         sections fade in as they scroll into view
  config.js         the Edit tab
  wishdata.js       Wishlist loaders and photo sizes
  wish.js           the Wishlist: subpages, viewer, drag to reorder, Got it
  search.js         universal search
  h2i.js            html-to-image 1.11.11 (MIT, see LICENSE-html-to-image.txt), used to save sections as PNGs
  snap.js           the save-as-image buttons
  meta.json         dashboard title
  datasets/         live sources: the B2, B1 and BakuTech tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
index.html          the static site: loads d3, the runtime stand-in and the page above
standalone/         runtime.js (a small stand-in for the dashboard runtime), model.js (validation, backups, migrations),
                    archive.js (the ZIP format), backup.js (the Backup dialog), photo-store.js (restored photos in
                    IndexedDB), desktop.js (the desktop app's snapshot button) and page chrome
src-tauri/          the Windows app (Tauri 2); package.json holds its build scripts, DESKTOP.md explains it
data/               snapshot of the sheet tabs, in the same shape the Google Sheets API returns
tools/              update_data.py: rebuild data/ from CSV exports
tests/              node --test tests/*.test.cjs (the browser tests need Playwright and Chromium);
                    visual.cjs compares screenshots with a pinned reference, performance.cjs measures timings
vendor/             d3 7.9.0 (ISC license)
```

The sheet also has a **Seasons** tab mapping each mold to the season it debuted in; the B2 tab's Season column looks it up.

`dashboard/index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings), `d3`, and a `runtime` object for connector, user, asset and download access. `standalone/runtime.js` provides the same `dash` calls for the static site, reading `data/` instead. In the live dashboard the datasets read the sheet through the Google Sheets connector with the viewer's own Google access.

### Stylesheet structure

Dashboard stylesheets load in the order declared in `dashboard/index.html`. The original stylesheet is split at top-level section boundaries, preserving the cascade. `style.css` holds foundations, followed by `piece-card.css`, `navigation-wishlist.css`, `filters-shared-ui.css`, `breakdown.css`, `surface-editor.css`, `support.css` and `compact-wishlist.css`. Theme and small layout overrides (`light.css`, `extra.css`) follow these files. Keep relative asset paths and stylesheet order intact when moving rules.

Universal search (`/` or Ctrl/Cmd+K) indexes owned Bakugan, Support and Wishlist entries including cards. Search names, attributes, finishes, seasons, notes, IDs and Wishlist categories; results open the existing piece or photo viewer. Unnamed photos are indexed by their recorded category and ID, not inferred from their image.

### Tests and CI

Every push runs **Collection checks**: the unit and browser tests, `update_data.py --check`, the performance benchmark, and a screenshot comparison of every page, theme and width against a reviewed commit pinned in `.github/workflows/checks.yml`. Small paint differences pass; anything above 2.5% of a screen fails, and the reference, actual and difference images are uploaded. Move the pinned commit only after reviewing an intentional change. Pushes to `main` also build the Windows installer.

### Performance measurements

Run `node tests/performance.cjs` after installing Playwright and Chromium. The benchmark measures startup, warm compact-tier filter changes, full-transition frame gaps, artwork cache usage, and search query time. Reports are uploaded by CI as `performance-results/report.json`. It checks that all matching pieces remain rendered and reuse their nodes; timings are informational until repeated runs establish a reliable baseline. No fixed animation count or FPS-driven visual degradation is used.
