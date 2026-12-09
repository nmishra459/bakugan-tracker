# Bakugan Tracker

A dashboard for my Bakugan collection. There are two ways to run it:

- **Static site (this repo on its own).** `index.html` at the top of the repo runs the page from a snapshot of the sheet committed in `data/`. No accounts, connectors or network calls are needed.
- **Live dashboard.** `dashboard/` is the same page as it runs inside a dashboard runtime, reading straight from my Bakugan Inventory Google Sheet, with editing in place.

## Running the static site

Serve the repo folder over HTTP and open it:

```
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` straight from disk won't work, since browsers block the data files over `file://`. It also runs on GitHub Pages (Settings → Pages → Deploy from a branch → `main`, `/ (root)`), at https://nmishra459.github.io/bakugan-tracker/.

The static copy shows the Collection, Wishlist and Edit pages: the piece cards, search, filters, light mode, CSV export and save-as-image. Edit is look-only here: the tables can be browsed and searched, but nothing can be added, changed or removed, and wishlist photos can't be added or moved.

### Backup and restore (static site)

Use **Backup** in the top bar to export the four collection datasets, Wishlist (including Cards), and dashboard preferences. Version 2 JSON backups contain the Wishlist photo ID manifest, not the image files themselves; the photos still need to exist in the published `data/photos/` directory. Keep that directory separately if you need a portable archive.

Before restoring, review additions, removals and changes by dataset. Version 1 backups are supported and preserve the currently loaded Wishlist. Restore only affects the current browser, never the published repository or live sheet. The restored snapshot persists across reloads and can mask subsequent published updates. Use **Return to published data** in the Backup dialog to discard the local override after confirmation; this preserves dashboard preferences. Export first if you need to retain local changes.

### Updating the data

Download each tab of the sheet as CSV (File > Download > Comma-separated values) and run:

```
python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv
```

This rewrites `data/priced.json`, `data/b1.json`, `data/bakutech.json` and `data/support.json`. Commit them and the site updates.

The wishlist is `data/wishlist.json` (the Wishlist tab) with its photos in `data/photos/`, one file per photo, named by the dashboard's photo id.

## What's on the page

### Collection

- **Breakdown**: every piece as an armored ball, packed into clusters by attribute, season (inside a season's cluster, Battle Brawlers B1 and B2, BakuTech 32mm and 36mm, and Mechtanium Surge Arc 1 and Arc 2 each gather on their own side; click B1, Arc 2 and so on under a season to highlight just those), price or mold, next to a donut of value. Picking a slice greys out the other balls without regrouping them
- **Champions**: the five most valuable pieces in each attribute, or an overall shelf of the 12 priciest (or cheapest) pieces with its own filters
- **Support**: Traps, Battle Gear, Mobile Assaults, BakuNano and Battle Suits from the Support tab, one row per type, each drawn as a flat shape for its type in its attribute's colour, with a Copper, Gold or Silver stripe and a rivet for diecast. They count toward the header's Value and have their own figure, a line under their season in the Breakdown's Season list, and a Support side in the Inventory (price spread, search, type, attribute and accent filters that combine, a tier list or sortable table, CSV), but never appear among the balls. The Breakdown and Champions each have a Bakugan / Support switch: the Breakdown's Support side packs the pieces into bubbles grouped by type beside its own donut, with attribute and accent buttons that highlight matching pieces, and Champions shows the five priciest of each type or, under Overall, the priciest or cheapest pieces of all, with search and filters under Overall
- **Inventory**: one search box and filter bar (several attributes and seasons at once, plus B1/B2, 32mm/36mm+ and Arc 1/Arc 2 within their season) driving three views:
  - a price spread with every piece placed by price, and the value, piece count and share of value in each price band
  - a tier list, S through F by price
  - a sortable table; tapping a row opens its card
- **Export**: the CSV button downloads the inventory as shown, with a total row. The camera button on each section, and "Save as image" on each piece card, saves what's on screen as a PNG
- **Piece cards**: tap any ball, chip or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check
- **Find** (`/`): jump to any piece by name
- **Open the ball**: on a piece card, drag the ball to spin it, or click it to open it: it snaps upright and splits along its own panel lines, each piece swinging out with a mirrored twin on the other side. Click again to fold it back

### Edit

Edit the B2, B1, BakuTech and Support tabs straight from the page: change any cell, add a piece or delete one. Search, tab switching and the delete check work instantly in the page; saves go to the sheet in the background, one after another, and the page reloads the tab once you stop typing. Edits made in the sheet show up within a minute.

### Wishlist planning

Search by known name, section, tag or ID, and filter by status or priority. Open a photo to set its High/Normal/Low priority and optional target price. The summary reports acquired pieces, high-priority wanted pieces, and the sum of known target prices with coverage counts; missing prices are not treated as estimates. Planning metadata is browser-local and included in JSON backups. The hosted sheet and static inventory are not changed by planning controls. Existing hosted acquisition controls remain separate.

### Also

- Light and dark themes, remembered per browser
- Works on phones: compact top bar, one strip per price band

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
  mold.js           mold names ("Blue Neo Dragonoid (Diecast)" is a Neo Dragonoid)
  core.js           loaders, calcs, ball art, filters, Breakdown, Champions and Inventory
  facts.js          per-piece rank, tier and copies for the cards
  card.js           the trading card (and Brawl state)
  rows.js           evens out rows of cards and centres them
  pieces.js         Inventory views (Tiers / Table) and redraws for views shown after being hidden
  champs.js         Champions: switching between per-attribute and the overall shelf
  support.js        Support pieces: their shapes, the header figure, their Breakdown and Champions views, and the Inventory's Support side
  reveal.js         sections fade in as they scroll into view
  config.js         the Edit tab
  h2i.js            html-to-image 1.11.11 (MIT, see LICENSE-html-to-image.txt), used to save sections as PNGs
  snap.js           the save-as-image buttons
  meta.json         dashboard title
  datasets/         live sources: the B2, B1 and BakuTech tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
index.html          the static site: loads d3, the runtime stand-in and the page above
standalone/         runtime.js (a small stand-in for the dashboard runtime) and page chrome
data/               snapshot of the sheet tabs, in the same shape the Google Sheets API returns
tools/              update_data.py: rebuild data/ from CSV exports
vendor/             d3 7.9.0 (ISC license)
```

The sheet also has a **Seasons** tab mapping each mold to the season it debuted in; the B2 tab's Season column looks it up.

`dashboard/index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings), `d3`, and a `runtime` object for connector, user, asset and download access. `standalone/runtime.js` provides the same `dash` calls for the static site, reading `data/` instead. In the live dashboard the datasets read the sheet through the Google Sheets connector with the viewer's own Google access.
