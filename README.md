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

The static copy shows the whole Collection tab, the piece cards, search, filters, light mode, CSV export and save-as-image. It leaves out what needs an account: the Edit tab and adding or marking wishlist photos. Wishlist photos aren't in the repo, so the wishlist shows its sections and counts only.

### Updating the data

Download each tab of the sheet as CSV (File > Download > Comma-separated values) and run:

```
python3 tools/update_data.py Priced.csv B1.csv BakuTech.csv Wishlist.csv
```

This rewrites `data/priced.json`, `data/b1.json`, `data/bakutech.json` and `data/wishlist.json`. Commit them and the site updates.

## What's on the page

### Collection

- **Breakdown**: every piece as an armored ball, packed into clusters by attribute, season, price or mold, next to a donut of value. Picking a slice greys out the other balls without regrouping them
- **Champions**: the five most valuable pieces in each attribute, or an overall shelf of the 12 priciest (or cheapest) pieces with its own filters
- **Inventory**: one search box and filter bar (several attributes and seasons at once, plus B1/B2 and 32mm/36mm+ sizes) driving three views:
  - a price spread with every piece placed by price, and the value, piece count and share of value in each price band
  - a tier list, S through F by price
  - a sortable table; tapping a row opens its card
- **Export**: the CSV button downloads the inventory as shown, with a total row. The camera button on each section, and "Save as image" on each piece card, saves what's on screen as a PNG
- **Piece cards**: tap any ball, chip or row to open a trading card with value, rank, tier, copies owned, which attribute versions of that mold you have, and an eBay sold-listings price check
- **Find** (`/`): jump to any piece by name
- **Open the ball**: on a piece card, drag the ball to spin it, or click it to open it: it snaps upright, the top quarters swing out like wings and the bottom quarters drop like legs, in time with a short opening sound. Click again to close it
- **Sound menu**: the speaker button opens volume sliders and on/off switches for all sounds, the music and the ball opening

### Wishlist

Photos from the Wishlist tab of the sheet, by section, with Pending first. Each section's photos are spread evenly over centered rows, and a size toggle switches between small, medium and large tiles. Open a photo to see it full size, name it, mark it as got (which adds it to the collection with its price) or remove it. Editors can add photos to any section.

### Edit

Edit the Priced, B1 and BakuTech tabs straight from the page: change any cell, add a piece or delete one. Search, tab switching and the delete check work instantly in the page; saves go to the sheet in the background, one after another, and the page reloads the tab once you stop typing. Edits made in the sheet show up within a minute.

### Also

- Light and dark themes, remembered per browser
- Background music, set from the sound menu
- Works on phones: compact top bar, one strip per price band, swipeable photo viewer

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
  theme.js          light / dark switch, run first so the page never flashes
  mold.js           mold names ("Blue Neo Dragonoid (Diecast)" is a Neo Dragonoid)
  core.js           loaders, calcs, ball art, filters, Breakdown, Champions and Inventory
  facts.js          per-piece rank, tier and copies for the cards
  card.js           the trading card (and Brawl state)
  wishdata.js       wishlist loader, sections, tabs and photo size
  wish.js           wishlist gallery, viewer and sheet writes
  rows.js           evens out rows of cards and centres them
  pieces.js         Inventory views (Tiers / Table) and redraws for views shown after being hidden
  champs.js         Champions: switching between per-attribute and the overall shelf
  reveal.js         sections fade in as they scroll into view
  music.js          background music
  config.js         the Edit tab
  h2i.js            html-to-image 1.11.11 (MIT, see LICENSE-html-to-image.txt), used to save sections as PNGs
  snap.js           the save-as-image buttons
  meta.json         dashboard title
  datasets/         live sources: the Priced, B1, BakuTech and Wishlist tabs of the sheet
  fonts/            Russo One and Chakra Petch (SIL Open Font License)
  music.m4a         background music
index.html          the static site: loads d3, the runtime stand-in and the page above
standalone/         runtime.js (a small stand-in for the dashboard runtime) and page chrome
data/               snapshot of the sheet tabs, in the same shape the Google Sheets API returns
tools/              update_data.py: rebuild data/ from CSV exports
vendor/             d3 7.9.0 (ISC license)
```

The sheet also has a **Seasons** tab mapping each mold to the season it debuted in; the Priced tab's Season column looks it up.

`dashboard/index.html` runs inside a dashboard runtime that supplies `dash` (data loading, calcs, drawings), `d3`, and a `runtime` object for connector, user, asset and download access. `standalone/runtime.js` provides the same `dash` calls for the static site, reading `data/` instead. In the live dashboard the datasets read the sheet through the Google Sheets connector with the viewer's own Google access.
