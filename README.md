<h1 align="left"><img src="./web/favicon.svg" width="32" height="32" alt=""> Bakugan Tracker</h1>

Developed by **Pop459**

[![Open web app](https://img.shields.io/badge/Open_web_app-242b36?style=flat-square&logo=googlechrome&logoColor=white)](https://nmishra459.github.io/bakugan-tracker/)
[![Download for Windows](https://img.shields.io/badge/Download_for_Windows-2563a6?style=flat-square&logo=windows&logoColor=white)](https://github.com/nmishra459/bakugan-tracker/releases/latest/download/Bakugan-Tracker-standard-x64-setup.exe)
[![Latest release](https://img.shields.io/github/v/release/nmishra459/bakugan-tracker?style=flat-square&label=Release&color=586474)](https://github.com/nmishra459/bakugan-tracker/releases/latest)

[![Collection checks](https://github.com/nmishra459/bakugan-tracker/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/nmishra459/bakugan-tracker/actions/workflows/checks.yml)

A collection and wishlist tracker for B1, B2, BakuTech and Support pieces, with valuation charts and procedural SVG artwork. Available on the web and Windows.

## License

Copyright © 2026 Nishant Mishra (Pop459). Free for personal, noncommercial use under the [personal use license](LICENSE). Original protected software and covered contributions are not licensed for redistribution or reuse in other products. All bundled photographs (including Wishlist and card photos), user content, and third-party materials are excluded from the proprietary license and remain subject to their respective rights. See [third-party notices](legal/THIRD-PARTY-NOTICES.md).

Bakugan Tracker is an unofficial fan project, not affiliated with, sponsored by or endorsed by the Bakugan rights holders. Bakugan names, marks and franchise designs belong to their respective owners.

## Get started

The [web app](https://nmishra459.github.io/bakugan-tracker/) requires no account or installation.

For Windows x64, download and run the [standalone installer](https://github.com/nmishra459/bakugan-tracker/releases/latest/download/Bakugan-Tracker-standard-x64-setup.exe). No ZIP extraction, terminal or developer tools are needed. The installer downloads WebView2 if required. Once installed, the dashboard and bundled collection work offline, and new releases can be installed directly from the app.

Windows may display a SmartScreen or publisher warning because the installer uses a self-signed certificate. See [DESKTOP.md](docs/DESKTOP.md) for installation, signature verification and update details.

> The bundled collection is the starting point. Use Edit to add, change or delete local records; changes stay in your browser or desktop profile.

## Features

- **Collection breakdown:** Explore pieces by attribute, season, price or mold, with interactive clusters and value charts.
- **Showcase:** Browse the most valuable pieces by attribute or Support category, or view the overall highest and lowest priced pieces.
- **Inventory:** Price distributions, S–F tiers, compact tiers and sortable tables with combined filters and animated transitions.
- **Piece cards:** Value, rank, tier, owned copies, mold variants, eBay sold-listing links, interactive rotation and animated opening panels.
- **Support:** Dedicated artwork and views for Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits and Mechtogans.
- **Wishlist:** Bakugan, Support and Cards galleries with three photo sizes, full-size viewing, uploads, clipboard paste, removal and drag-and-drop ordering. Support photos can be moved between the six categories and Miscellaneous.
- **Search:** Press `/` or `Ctrl/Cmd + K` to search across owned and wanted pieces.
- **Interface:** Light and dark themes, responsive layouts, CSV and PNG exports, and a selectable six-design B2 footer emblem on web and Windows.

## Procedural artwork

Bakugan are drawn dynamically in SVG. Each mold uses a deterministic panel layout rather than a separate image asset, so its copies share geometry while retaining their own finishes.

The artwork engine includes:

- Six base armored layouts and a separate attribute-less design.
- Season-specific attribute palettes, simpler B1 geometry and more detailed BakuTech panels.
- Translucent, clear, metallic, pearlescent and textured finishes.
- Special treatment palettes including BakuSurge, BakuNeon, BakuStealth and individual Evil Twin variants.
- Split-attribute and six-color rainbow pieces.
- Cached artwork shared across collection visualizations and inventory, with related opening geometry for piece cards.

See the [engineering guide](docs/ENGINEERING.md) for the palette table, rendering architecture and implementation details.

The footer Bakugan picker also personalizes the browser tab icon and running Windows window icon. The choice is saved locally; installer and mobile home-screen icons are unchanged.

## Local collection editing

Open Edit and select a record or create a new one. Edits are validated against the collection schema and saved locally, with session undo and redo. Use [the collection storage guide](docs/ENGINEERING.md#shared-collection-storage) for persistence and migration details.

## Cross-device sync

In Edit → Sync, connect your own Supabase project using its URL, publishable or anon key and email/password account. Follow [SYNC.md](docs/SYNC.md) to initialize the database. Sync now transfers collection records, Wishlist entries and locally added photos between devices. Sync is manual, requires sign-in after reload, and has an approximately 19 MB payload limit. Conflicting edits require an explicit choice; local display preferences are not synced.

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
| Optional sync | Supabase Auth, PostgreSQL |
| Data processing | Python |
| Testing | Node.js, Playwright |
| Distribution | GitHub Pages, Actions and Releases |

The web and desktop apps share the dashboard implementation.

## Development

Build and serve the web application:

```bash
node tools/web-build.cjs
python3 -m http.server 8000 --directory web-dist
```

Open `http://localhost:8000`. Opening the HTML directly from disk will not load the data correctly.

To update the bundled collection, export the spreadsheet tabs as CSVs and run:

```bash
python3 tools/update_data.py B2.csv B1.csv BakuTech.csv Support.csv Wishlist.csv
```

To run the collection checks locally (Node.js 22 and Python 3.12 are used in CI):

```bash
npm ci --prefix tests
(cd tests && npx playwright install chromium)
python3 tools/offline_assets.py --check
node --test tests/*.test.cjs
cargo test --locked --manifest-path native-storage/Cargo.toml
python3 tools/update_data.py --check
```

CI also measures performance and compares screenshots across screen sizes and themes. Pixel differences are advisory; functional failures, capture failures and horizontal overflow remain blocking.

### Repository structure

```text
docs/          Engineering, desktop and sync guides
web/dashboard/ Dashboard, artwork, visualizations and interface
web/runtime/   Static runtime, editing, sync, backups and desktop integration
src-tauri/     Native Windows application
native-storage/ SQLite collection storage
sync/          Supabase database setup
web/data/      Collection snapshots and Wishlist photos
tools/         Data processing and build utilities
tests/         Functional, browser, performance and visual checks
web/vendor/    Bundled dependencies
legal/         Photo rights inventory and third-party notices
```

### Documentation

- [Engineering guide](docs/ENGINEERING.md) - architecture, data schema, artwork, interface behavior and CI.
- [Desktop guide](docs/DESKTOP.md) - Windows builds, installer verification, signing and release automation.
- [Sync setup](docs/SYNC.md) - Supabase configuration and conflict handling.

## Offline and on your phone

The site works offline after one online visit and can be installed as an app. On iPhone or iPad, open it in Safari, tap Share, then Add to Home Screen. On Android, open it in Chrome and choose Install app (or Add to Home screen) from the menu. Edit → Offline settings shows whether the app is ready offline and can download the published Wishlist and Card photos for offline viewing, or clear them.

Online visits always load the current version and refresh the offline copy; offline visits use the last copy seen. Imported backup photos stay in IndexedDB. Browsers can clear cached data when storage runs low, so keep a ZIP backup. Regenerate the committed manifest with `python3 tools/offline_assets.py` after changing runtime assets. CI checks the committed manifest without regenerating it. The first visit also caches the actual startup dependencies before reporting offline readiness; `tools/pwa_icons.cjs` regenerates the icons in `web/icons/` from `web/favicon.svg`.

## In development

- Interactive mechanical 3D Bakugan rendering
- Physics-based 3D Brawl simulator
- Mold-specific artwork and geometry

These features are maintained in separate development branches and are not included in the current production release.
