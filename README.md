<div align="center">
  <img src="./favicon.svg" width="72" height="72" alt="Bakugan Tracker icon">
  <h1>Bakugan Tracker</h1>
  <p>Developed by <strong>Poptrop459</strong></p>
  <p>
    <a href="https://nmishra459.github.io/bakugan-tracker/">Open Web App</a> ·
    <a href="https://github.com/nmishra459/bakugan-tracker/releases/latest/download/Bakugan-Tracker-standard-x64-setup.exe">Download for Windows (.exe)</a> ·
    <a href="https://github.com/nmishra459/bakugan-tracker/releases/latest">Releases</a>
  </p>
  <p>
    <a href="https://github.com/nmishra459/bakugan-tracker/actions/workflows/checks.yml"><img src="https://github.com/nmishra459/bakugan-tracker/actions/workflows/checks.yml/badge.svg?branch=main" alt="Collection checks"></a>
    <a href="https://github.com/nmishra459/bakugan-tracker/releases/latest"><img src="https://img.shields.io/github/v/release/nmishra459/bakugan-tracker" alt="Latest release"></a>
  </p>
</div>

A visual inventory of my Bakugan collection, covering B1, B2, BakuTech, Support pieces and Wishlist entries. Explore collection values, compare variants and interact with procedurally generated Bakugan artwork in the browser or Windows app.

## Get started

The [web app](https://nmishra459.github.io/bakugan-tracker/) requires no account or installation.

For Windows x64, download and run the [standalone installer](https://github.com/nmishra459/bakugan-tracker/releases/latest/download/Bakugan-Tracker-standard-x64-setup.exe). No ZIP extraction, terminal or developer tools are needed. The installer downloads WebView2 if required. Once installed, the dashboard and bundled collection work offline, and new releases can be installed directly from the app.

Windows may display a SmartScreen or publisher warning because the installer uses a self-signed certificate. See [DESKTOP.md](DESKTOP.md) for installation, signature verification and update details.

> The bundled collection is the starting point. Use Edit to add, change or delete local records; changes stay in your browser or desktop profile.

## Features

- **Collection breakdown:** Explore pieces by attribute, season, price or mold, with interactive clusters and value charts.
- **Showcase:** Browse the most valuable pieces by attribute or Support category, or view the overall highest and lowest priced pieces.
- **Inventory:** Price distributions, S–F tiers, compact tiers and sortable tables with combined filters and animated transitions.
- **Piece cards:** Value, rank, tier, owned copies, mold variants, eBay sold-listing links, interactive rotation and animated opening panels.
- **Support:** Dedicated artwork and views for Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits and Mechtogans.
- **Wishlist:** Bakugan, Support and Cards galleries with full-size photo viewing.
- **Search:** Press `/` or `Ctrl/Cmd + K` to search across owned and wanted pieces.
- **Interface:** Light and dark themes, responsive mobile layouts, CSV inventory export and PNG captures.

## Procedural artwork

Bakugan are drawn dynamically in SVG. Each mold uses a deterministic panel layout rather than a separate image asset, so its copies share geometry while retaining their own finishes.

The artwork engine includes:

- Six base armored layouts and a separate attribute-less design.
- Season-specific attribute palettes, simpler B1 geometry and more detailed BakuTech panels.
- Translucent, clear, metallic, pearlescent and textured finishes.
- Special treatment palettes including BakuSurge, BakuNeon, BakuStealth and individual Evil Twin variants.
- Split-attribute and six-color rainbow pieces.
- Cached artwork shared across collection visualizations and inventory, with related opening geometry for piece cards.

See the [engineering guide](ENGINEERING.md) for the palette table, rendering architecture and implementation details.

## Local collection editing

Open Edit and select a record or create a new one. Edits are validated against the collection schema and saved locally, with session undo and redo. Optional cross-device synchronization uses your own Supabase project; see [SYNC.md](SYNC.md). See [COLLECTION-STORAGE.md](COLLECTION-STORAGE.md) for persistence and migration details.

## Backups

Use **Backup** in the top bar to export or restore collection snapshots:

| Format | Contents |
|---|---|
| JSON | Collection datasets, Wishlist and preferences |
| ZIP with photos | JSON backup plus available Wishlist photos |
| Import | Validated restoration with a preview of changes |

Imported snapshots persist locally across reloads and app updates. They do not modify the published collection or the connected spreadsheet, and browser and desktop profiles are separate.

Imported data can hide newer bundled collection updates. Choose **Return to published data** to discard the local snapshot and photos while retaining preferences.

## Technology

| Component | Implementation |
|---|---|
| Frontend | JavaScript, HTML, CSS |
| Visualizations | D3.js |
| Artwork | Procedural SVG |
| Windows app | Tauri 2, Rust, NSIS |
| Local persistence | IndexedDB (web), SQLite (Windows) |
| Data processing | Python |
| Testing | Node.js, Playwright |
| Distribution | GitHub Pages, Actions and Releases |

The web and desktop apps share the dashboard implementation.

## Development

Serve the repository over HTTP:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000`. Opening the HTML directly from disk will not load the data correctly.

To update the bundled collection, export the spreadsheet tabs as CSVs and run:

```bash
python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv Wishlist.csv
```

To run the collection checks locally (Node.js 22 and Python 3.12 are used in CI):

```bash
npm install --no-save --no-package-lock @electric-sql/pglite@0.6.3 playwright@1.49.1 pngjs@7.0.0 pixelmatch@5.3.0 sharp@0.34.5
npx playwright install chromium
node tools/pwa_icons.cjs
python3 tools/offline_assets.py
node --test tests/*.test.cjs
cargo test --manifest-path native-storage/Cargo.toml
python3 tools/update_data.py --check
```

CI also measures performance and compares screenshots across screen sizes and themes. Pixel differences are advisory; functional failures, capture failures and horizontal overflow remain blocking.

### Repository structure

```text
dashboard/     Dashboard, artwork, visualizations and interface
standalone/    Static runtime, backups and desktop integration
src-tauri/     Native Windows application
data/          Collection snapshots and Wishlist photos
tools/         Data processing and build utilities
tests/         Functional, browser, performance and visual checks
vendor/        Bundled dependencies
```

### Documentation

- [Engineering guide](ENGINEERING.md) - architecture, data schema, artwork, interface behavior and CI.
- [Desktop guide](DESKTOP.md) - Windows builds, installer verification, signing and release automation.

## Offline and on your phone

The site works offline after one online visit and can be installed as an app. On iPhone or iPad, open it in Safari, tap Share, then Add to Home Screen. On Android, open it in Chrome and choose Install app (or Add to Home screen) from the menu. Edit → Offline settings shows whether the app is ready offline and can download the published Wishlist and Card photos for offline viewing, or clear them.

Online visits always load the current version and refresh the offline copy; offline visits use the last copy seen. Imported backup photos stay in IndexedDB. Browsers can clear cached data when storage runs low, so keep a ZIP backup. `tools/offline_assets.py` lists the files cached up front on the first visit; `tools/pwa_icons.cjs` regenerates the icons in `icons/` from `favicon.svg`.

## In development

- Interactive mechanical 3D Bakugan rendering
- Physics-based 3D Brawl simulator
- Mold-specific artwork and geometry

These features are maintained in separate development branches and are not included in the current production release.
