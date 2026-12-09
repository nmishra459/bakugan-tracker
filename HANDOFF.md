# Dashboard improvements: engineering handoff

> **Historical.** This records the `dashboard-improvements` work of 8 December 2026 and the owner's inventory
> corrections. The Vercel staging project, open tasks and branch names below are out of date. The current state is in
> `HANDOFF-COMPACT-VIEW.md`; where the two disagree, that document wins.

## Scope and release status

Work is on `dashboard-improvements`. Keep `main` and the published GitHub Pages collection unchanged until the owner approves the preview. Do not change collection records as part of the engineering work; the separately documented inventory reconciliation requires owner approval before updating snapshots.

As of December 8, 2026:

- Latest functional commit before this documentation update: `c5dec6374a8e5d697160786f32c64e218811db98`.
- GitHub Actions **Collection checks** completed successfully for that exact commit, including the Support packing tests.
- Separate Vercel staging project: `bakugan-tracker-preview`, https://bakugan-tracker-preview.vercel.app.
- Last confirmed ready staging deployment: `c5dec6374a8e5d697160786f32c64e218811db98` (deployment `dpl_EKZWDN9JA82YgUQhNwFMusDiZQnj`). It includes the integrated backup/model work, actual Support inventory and final hybrid Support layout. The owner approved the layout after previewing it. This documentation-only update does not change the deployed application.
- Browser-level verification has not been completed. A successful build or syntax check is not evidence that interactions or visuals work correctly.

## Follow-up update (December 8, 2026)

The deferred work below is now implemented. The Wishlist and Edit pages live in the hosted dashboard (the Google Sheet-backed version); this public copy still leaves them out, as before.

- **Wishlist:** Bakugan, Support and Cards subpages behind one switch, with a quick in-place fade. Support photos are grouped by the category set in the Wishlist tab's Tag column (Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits, Mechtogans); untagged photos stay under To sort, and editors file them from the photo viewer. Got it adds a Support photo to the Support tab and only marks a card as got.
- **Edit:** the categories read B2, B1, BakuTech and Support. B2 is a label for the Priced sheet, which keeps its name and IDs. B2 rows noting another size or line (Beambrak, the 36 mm BakuBlaster) are marked for review, not moved.
- **Mechtogans:** the six support categories are defined once (`BK_SUP` in `dashboard/mold.js`) and every view, filter, editor and validator reads them. Mechtogans have their own artwork and colour. Filters for an empty category stay hidden until a piece is added. The Support layout spreads smaller categories evenly over rows, so six groups never leave a lone tile.
- **Support zoom:** zooming into a group hides its neighbours instead of leaving their edges in view.
- **Backup:** version 1 backups keep working; the validators accept Mechtogans. The public copy has no Wishlist or Cards data, so the backup still covers the four collection datasets.
- **Data:** Commandix Dragonoid (#341, already in the Sheet) is now in the snapshot; Beambrak moves to #342. The Sheet's Support, BakuTech and Priced tabs match the snapshot.
- **Public copy:** the static site now includes the Wishlist (photos in `data/photos/`) and a look-only Edit page with no add, delete or sync controls.
- **Tests:** `tests/categories.test.cjs` covers the shared categories, Mechtogan validation, legacy backups and six-group layout. `tests/browser.test.cjs` loads the site in Chromium at desktop and phone widths and checks for errors, horizontal scroll, Support zoom, the Champions and Inventory switches, light theme and backup export. CI installs Playwright and the browser tests are required there.

## Product requirements

Preserve the existing dashboard's visual language. Avoid unnecessary controls, changes to layout density, or unrelated redesigns.

- Breakdown retains Attribute, Season, Price and Mold modes. Season filter buttons show abbreviated season names, not prices; prices remain in summaries and charts.
- Multiple filters within one dimension combine with OR; different dimensions combine with AND. Clicking a selected chip again deselects it. No separate Clear button.
- Champions adapts its height to the active Bakugan/Support and By attribute/By type/Overall view. Crossfade and resize smoothly without reserving the taller hidden view's height. Keep cards at natural widths and center incomplete rows.
- Switching Inventory between Tiers and Table must not restart or reconstruct unrelated Champions cards.
- Preserve the owner-approved hybrid Support Breakdown layout: rectangular category regions with organic, price-scaled icons packed inside them. Do not revert to nested circular clusters or rigid icon rows. Smaller categories share a balanced row and must not leave an unused quadrant. This is specific to Support; the Bakugan layout stays circular.
- Ball opening panels start simultaneously. Opening should follow plausible seam hinges, with coherent depth and a reversible close. Preserve drag, flick, spin, rapid-click behavior and reduced-motion support.
- Wishlist, Edit and the Support category expansion (including Mechtogans) are implemented; see the follow-up update above.

## Implementation map

| File | Current changes |
| --- | --- |
| `dashboard/core.js` | Multi-select Breakdown filters, combined summaries, chip toggle state, viewport-deferred swarm/tier rendering, layout cache invalidation based on record contents rather than count and sum alone. |
| `dashboard/champs.js`, `dashboard/style.css` | Active-view height transitions; outgoing panels overlay during crossfade instead of occupying layout space. |
| `dashboard/support.js` | Support Champions and Overall shelf skip DOM reconstruction when relevant data is unchanged. Support Breakdown consumes rectangular layout coordinates, retains existing icon interactions, and fits zoom to the rectangular region dimensions. |
| `dashboard/support-layout.js`, `dashboard/index.html`, `dashboard/style.css` | Isolated responsive organic packing helper, script registration and Support-only rectangular region styling. |
| `tests/support-layout.test.cjs` | Responsive packing, collision/bounds checks, shared price scaling, adaptive category proportions and expensive-piece coverage. |
| `dashboard/card.js` | Simultaneous panel motion, guarded animation cycles, precomputed seam segmentation, bounded seam cache, seam-based hinge anchors with center-nearest fallback. |
| `standalone/runtime.js` | Scoped visibility redraws, shared snapshot store integration, backup loading/restoration, calculation dependency traversal fix. |
| `standalone/model.js` | Shared snapshot schema validation, source status, versioned backup validation, row-level diff and snapshot store. |
| `standalone/backup.js`, `standalone/standalone.css`, `index.html` | Backup export/import dialog and styling, explicit restore review, local persistence. |
| `tools/update_data.py` | Validate all supplied CSV inputs before writing snapshots, stage files before replacement, `--check` mode. |
| `tests/model.test.cjs`, `.github/workflows/checks.yml` | Snapshot, backup roundtrip, invalid backup, diff, store, mold normalization, script syntax and Python validation checks. |

The standalone site loads the dashboard scripts and styles into the root document. Its runtime registers loaders and derived calculations via `dash.loader`, `dash.calc`, `dash.data` and `dash.draw`. The committed source snapshots are `data/priced.json`, `data/b1.json`, `data/bakutech.json`, and `data/support.json`. The existing Google Sheet-backed runtime is a separate environment; static mode does not write to it.

## Support Breakdown layout: approved design

### Design rationale and history

The original Support visualization reused the Bakugan algorithm: circular packing inside each category followed by circular packing of the categories themselves. That produced circles within circles and irregular unused space. The first rectangular implementation (`71340409a623f56cf6386fb984e08043ac5b2f9f`) used shelf packing. It removed the circular category outlines but introduced rigid rows in which a single expensive icon determined the height of the entire row. It also assigned a full-width column region to a single Battle Suit and left an awkward empty quadrant.

The final hybrid layout (`6f423919958298e9d315820d4ea14ee99a9d6b7a`, with regression tests at `c5dec6374a8e5d697160786f32c64e218811db98`) retains rectangular category boundaries and places smaller icons around larger ones without fixed internal rows. The owner explicitly approved this result. Treat it as the design baseline rather than an unfinished layout experiment.

### Algorithm and integration

- `dashboard/support-layout.js` exports a deterministic layout function as `window.bkSupportLayout` in the browser and via CommonJS for tests. Input: category objects with `key`, optional `name` and `rs` records; available width in CSS pixels. Output: `{width, height, tiles}`, with each tile containing `key, x, y, w, h, nodes`. Node coordinates are relative to the tile, with `row` and radius `r`.
- Radius is proportional to `max(value || 0, 3)^0.425`, with a common scale across all categories. The scale responds to width and is capped to keep exceptionally expensive pieces within the minimum available region. This preserves the distinction between valuable pieces and ordinary ones; do not normalize each category separately.
- Categories are sorted by piece count, with deterministic key tie-breaking. At widths of at least 570px, the two largest groups share the first row and subsequent groups share rows of up to three. For the current inventory this produces Battle Gear and Traps above BakuNano, Mobile Assaults and Battle Suits. At 360–569px large groups occupy their own row and small groups may share a row; below 360px regions stack. If minimum widths cannot fit, groups fall back to full-width rows.
- Region widths account for largest icon diameter, label length and aggregate icon footprint. Siblings in a row share a height; smaller arrangements are centered vertically. The outer layout uses 12px gaps and inner placement reserves 12px padding, a 34px header and 7px icon separation.
- Within each region, icons are sorted largest-first. For each subsequent icon, candidate positions are sampled around the tangent perimeter of already placed icons (48 angles), at horizontal boundaries and center, and along the top or below the current arrangement. Reject out-of-bounds or colliding candidates. Score valid positions by compact vertical extent and distance from the preferred center. Center the final horizontal footprint. This is bounded organic packing, not a force simulation or conventional treemap.
- `dashboard/support.js` maps tile-relative positions to the existing absolute-positioned Support bubble DOM. It preserves price-scaled icon artwork, category labels and counts, dimming, hover, zoom and card-opening behavior. Group zoom uses actual rectangular width and height instead of a circular enclosing radius.
- `dashboard/style.css` scopes rectangular category backgrounds and header styling to `.bk-sbox`; do not change the corresponding Bakugan circular styles. `dashboard/index.html` loads the helper before `support.js`.

### Verification and maintenance

The current 80-piece Support inventory contains 32 Battle Gear, 31 Traps, 12 BakuNano, four Mobile Assaults and one Battle Suit. The final layout at 840px is approximately 414px high versus approximately 507px for the rigid shelf version (18% less height). Programmatic geometry checks passed at 280, 400, 570, 840 and 1200px, and the GitHub Actions Collection checks passed for the deployed commit. Tests cover containment, non-overlapping icons and regions, equal radii for equal prices across categories, large-category and small-category row alignment, and very expensive items.

The owner approved the rendered design on staging; independent browser regression coverage remains outstanding. Verify label fit, responsive resizing, hover magnification, dimming, zoom transitions, wheel/back/Escape interactions, and light/reduced-motion behavior. Geometry tests cover the resting positions, not every rendered interaction or animation. Preserve the approved layout if future categories are integrated; do not add Mechtogans or change the inventory schema as part of this layout alone.

## Backup and data model

The version 1 backup format contains `format: "bakugan-tracker"`, `version: 1`, all four raw datasets, and dashboard settings. Export is intended to preserve source data rather than only derived chart totals. Restore validates every dataset before applying, displays per-dataset added/removed/changed counts and requires an explicit restore action. Restored snapshots persist locally under `bk-collection-restore-v1`; settings are stored under existing `bk-*` keys. Restoration reloads the page so stored preferences can be applied.

This implementation is for the standalone site and browser-local data only. It never restores Google Sheet rows. (Superseded: version 2 backups now include the Wishlist and Cards, and a ZIP format carries the photos; see `HANDOFF-COMPACT-VIEW.md`.)

Review the restore path for storage quota failures, reserved keys, malformed settings, repeated restore, and stale locally restored snapshots masking newer published inventory. Provide a deliberate way to return to published snapshots if needed, using the existing backup dialog rather than adding another prominent dashboard control. Check that errors surface appropriately and that validation failures never partially replace data. (Resolved: the CSV importer now stages every file and puts back any it already swapped if a later write fails.)

## Remaining engineering work (priority order)

### 1. Verify actual browser behavior and fix regressions

Serve the branch locally:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Check console errors and network failures, including initial load and switching between every dashboard mode. Test desktop and narrow mobile widths, dark and light themes, and reduced motion.

Specific regression checks:

- Verify the approved hybrid Support Breakdown layout at desktop and mobile widths, including labels, hover, zoom and card opening. Keep the large two-region top row and compact smaller-category row at appropriate widths. Do not revert to rigid internal rows or nested circular category packing.
- Select Support Champions, switch Inventory Tiers/Table repeatedly, and verify existing Champions DOM nodes retain identity and do not replay entry animation.
- Switch Champions Bakugan/Support and By attribute/By type/Overall. Confirm container height settles to the active content, no large empty bottom region, no clipped cards, and no stuck height after rapid switching or resizing.
- Select two or more season chips, toggle one off, then toggle the last off. Verify pressed state, totals, donut slices and bubble highlights agree. Repeat with Price and Season modes and their combinations. Check season subdivision filters and label overflow. The current implementation uses sets; inspect remaining consumers for assumptions of scalar selections.
- Inspect value bars under combined filters: verify visual emphasis agrees with selected rows and totals. Check unpriced entries and attribute-less pieces.
- Open a representative set of balls including simple, intricate, translucent, split-attribute and rainbow designs. Verify all moving pieces start together; no geometry swaps during motion; close restores the original sphere. Check mirrored anchors, stationary core, fallback segmentation, rapid clicking and drag/spin. Shared-edge detection may fall back to nearest-center anchors where rasterized seam pixels separate regions; improve this if necessary.
- Verify first-time offscreen charts render when approaching the viewport and are not left blank after changing views.
- Export a backup, inspect all four datasets, import a modified copy, check the diff, cancel once, then restore and reload. Confirm expected local counts and totals; verify a malformed file leaves the collection unchanged. Test on a disposable browser context, not the owner's actual inventory. Check local persistence, storage failure behavior and returning to published snapshots.

### 2. Expand automated coverage

Existing unit checks, including the new Support layout tests, passed on the latest deployed functional commit. Re-run after fixes:

```sh
node --test tests/*.test.cjs
python3 tools/update_data.py --check
```

Add browser integration and visual regression tests, preferably with Playwright and deterministic viewport, fonts and animation settings. Test the interactions above rather than relying solely on screenshot comparison. Capture representative ball artwork, Breakdown, Support Champions and responsive layouts. Use isolated browser contexts and fixture backups. Add tests for the CSV importer's rejection of an invalid batch without modifying any valid snapshot. Ensure CI actually runs the new tests, including browser installation where required. Check the workflow result for the final exact commit.

### 3. Finish model consistency and performance review

The shared model is integrated at the standalone runtime boundary; core/card/support still contain their existing domain helpers and rendering logic. Review status/error handling and avoid maintaining redundant normalization logic across Python, browser validation and loader code. Do not broaden schema categories without owner approval. Preserve stable IDs, legitimate empty prices and attributes, split attributes, and IDs reused across separate datasets.

Review cache keys, redraw scope, observer lifetimes and offscreen work. Measure before further optimization. Ensure changes do not degrade existing card interactions or first-load experience.

### 4. Deploy and obtain approval

Deploy the final exact `dashboard-improvements` SHA to the existing dedicated Vercel staging project, not the published GitHub Pages site. Static settings: no framework, no install/build command, output directory repository root. The staging project's production alias is intentionally used for the stable preview URL; it is not the original collection site.

Verify deployment state is READY and the preview alias resolves to that SHA. Run a final browser smoke test against the deployed URL. Do not merge into `main` without owner approval.

## Inventory reconciliation: owner-provided corrections (December 8, 2026)

**The former Support records were placeholders. The owner authorized replacement on December 8, 2026, and the development branch now contains the 80 listed entries.** The following owner-provided inventory supersedes them for the next approved data update. This is a separate inventory reconciliation task, not a request to modify the published snapshot during the engineering handoff. Once approved, replace the placeholder Support dataset rather than appending the real collection to it.

There are 68 listed non-Nano support entries and 12 BakuNano entries (80 listed entries before resolving possible duplicates). Preserve every listed occurrence and variant until spelling, classification and quantities have been confirmed. The names below retain the owner's original spelling. Do not silently merge entries, invent prices, or infer attributes or categories solely from name. For the authorized staging update, unspecified prices are $5 placeholders, explicitly marked in record notes. Values supplied are in USD.

### Support inventory (excluding BakuNano)

| # | Owner-provided piece and variant | Estimated value (USD) |
| ---: | --- | ---: |
| 1 | Ventus Zeon Hylash | 10 |
| 2 | Pryus Crossbuster (Gold Accents) | 40 |
| 3 | Darkus Doomtronic | 50 |
| 4 | Darkus Boomix (Copper) |  |
| 5 | Darkus Falcon Fly |  |
| 6 | Darkus Falcon Fly (Diecast) |  |
| 7 | Pyrus Hyalsh |  |
| 8 | Pyrus Zoompha |  |
| 9 | Darkus Zoompha |  |
| 10 | Darkus Boomix (Silver) |  |
| 11 | Pyrus Vicer (Copper, JP Version) |  |
| 12 | Pyrus Vicer (Gold, Black Version, US) |  |
| 13 | Ventus Hylash |  |
| 14 | Subterra Chompixx (Silver) |  |
| 15 | Aquos Razoid (Silver) |  |
| 16 | Ventus Carlsnaut |  |
| 17 | Pyrus Raethus |  |
| 18 | Pyrus Raptilor |  |
| 19 | Aquos Pythantus |  |
| 20 | Pyrus Metalfencer |  |
| 21 | Haos Metalfencer |  |
| 22 | Darkus Metalfencer |  |
| 23 | Subterra Triad Sphinx |  |
| 24 | Haos Dyanmo |  |
| 25 | Subterra Hexador |  |
| 26 | Pyrus Scorpion |  |
| 27 | Aquos Tripod Epsillon |  |
| 28 | Aqupo Tripod Theta |  |
| 29 | Haos Legionoid |  |
| 30 | Haos Triad El Condor |  |
| 31 | Darkus Fortress |  |
| 32 | Haos Zoack |  |
| 33 | Darkus Legionoid |  |
| 34 | Subterra Baliton |  |
| 35 | Haos Hexstar |  |
| 36 | Darkus Lansor (Gold Accents) |  |
| 37 | Subterra Piercian |  |
| 38 | Pyrus Battle Sabre (Gold Accents) |  |
| 39 | Pyrus Jetkor (Silver Accents) |  |
| 40 | Pyrus Jetkor (Copper Accents) |  |
| 41 | Pyrus Twin Destructor (Copper Accents) |  |
| 42 | Aquos Gigarth (Gold Accents) |  |
| 43 | Aquos Terrorcrest (Copper Accents) |  |
| 44 | Ventus Zoack |  |
| 45 | Haos Spartablaster (Gold) |  |
| 46 | Haos Spartablaster (Silver) |  |
| 47 | Ventus Battle Turbine (Copper) |  |
| 48 | Ventus Vilantor Gear (Silver) |  |
| 49 | Subterra Rock Hammer (Copper) |  |
| 50 | Ventus Swayther (Gold) |  |
| 51 | Haos Spatarblaster (Gold) |  |
| 52 | Haos Battle Crusher (Copper) |  |
| 53 | Darkus Airkor (Gold Accents) |  |
| 54 | Darkus Airkor (Copper Accents) |  |
| 55 | Subterra Lashor (Gold Accents) |  |
| 56 | Pyrus Axator Gear (Silver Accents) |  |
| 57 | Pyrus Beamblitzer (Silver Accents) |  |
| 58 | Pyrus Blasteroid (Silver Accents) |  |
| 59 | Pyrus Nukix Gear (Siver Accents) |  |
| 60 | Pyrus Twin Destuctor (Gold Accents) |  |
| 61 | Pyrus Zukanator (Copper Accents) |  |
| 62 | Pyrus Destrakon (Gold Accents) |  |
| 63 | Dakus Dark Hound (Maxus Coloring) |  |
| 64 | Subterra Grakas Hound (Maxus Coloring) |  |
| 65 | Aqous Brachium (Maxus Coloring) |  |
| 66 | Haos Gradias (Maxus Coloring) |  |
| 67 | Pyrus Spiderfencer (Maxus Coloring) |  |
| 68 | Ventus Spitarm (Maxus Coloring) |  |

### BakuNano inventory

| # | Owner-provided piece and variant | Estimated value (USD) |
| ---: | --- | ---: |
| 1 | Sonicanon (Silver Accents) | |
| 2 | Sonicanon (Copper Accents) | |
| 3 | Sonicanon (Gold Accents) | |
| 4 | Hyper Pulsor (Silver Accents) | |
| 5 | Crossstriker (Gold Accents) | |
| 6 | Crossstriker (Silver Accents) | |
| 7 | Bombablode (Silver Accents) | |
| 8 | Bombaplode (Gold Accents) | |
| 9 | Slingpike (Copper) | |
| 10 | Hammeramor (Gold) | |
| 11 | Hammeramor (Copper) | |
| 12 | Lanzato (Recast, Gold) | |

No attributes or values were supplied for the BakuNano entries. Keep the recast designation for Lanzato in its notes. Keep metallic accents, diecast, regional variants and Maxus coloring distinct. Review apparent spelling variants (including Hylash/Hyalsh, Spartablaster/Spatarblaster, Twin Destructor/Twin Destuctor, and Bombablode/Bombaplode) before normalizing. In particular, the two Gold Haos Spartablaster spellings may be separate owned copies; do not remove either without confirmation. The trailing dash for Aquos Tripod Epsillon was not accompanied by a price.

### Additional Bakugan acquisitions

| Name | Attribute | Line / season | Size | Estimated value (USD) |
| --- | --- | --- | --- | ---: |
| Os Press | Darkus | BakuTech | 36 mm | 60 |
| Sech Tavanel | Haos | BakuTech | 32 mm | 90 |
| Beambrak | Pyrus | Mechtanium Surge, Arc 2; BakuBlaster | 36 mm | |

The two BakuTech prices are approximate owner estimates. Beambrak is specifically a 36 mm BakuBlaster despite belonging to Mechtanium Surge Arc 2; preserve that distinction and do not classify it as BakuTech merely because of its size. Its price is not yet provided. Check existing records before adding acquisitions to avoid unintended duplicates. Verify that BakuTech size notes and the Arc 2 classification are preserved by existing filters, backup validation and derived calculations.

### Applied staging update

The Support snapshot has been replaced, with all 80 occurrences retained, and the three acquisitions added. Obvious spelling variants were normalized against existing names, with original listings retained in notes where changed. Support grouping is provisional for unusual pieces; Zeon Hylash is retained in Support as requested. Unknown values use $5 placeholders (77 Support records and Beambrak). Original placeholder data is recoverable from the pre-update Git history. No published main-branch data was changed.

### Reconciliation acceptance checks

- Replace placeholder Support data only after owner approval; retain a backup of the prior snapshot.
- Verify every listed entry and variant is represented; resolve spelling and possible duplicate quantities with the owner rather than guessing.
- Determine support type and season where needed for the existing schema; keep unknown fields explicit and do not fabricate values to pass validation.
- Add the three Bakugan acquisitions to the appropriate datasets with supplied attributes, sizes and values; use a $5 placeholder for Beambrak until priced.
- Run snapshot checks and regression tests after the inventory update, then verify counts and totals in the staging dashboard.


## Feature specifications (implemented December 8, 2026)

Kept for reference. The separate Wishlist and Edit implementations are not yet integrated into this branch. Integrate those existing pages and inspect their actual schemas and navigation first; do not build duplicate pages or assume the current static configuration panel is the intended Edit page. Keep this work separate from the approved Support Breakdown layout.

### 1. Wishlist: three subpages

- Split the existing Wishlist into Bakugan, Support and Cards subpages, using the same visual language and navigation conventions as the rest of the site.
- Provide a compact subpage switcher with clear active state, fast crossfade transitions and natural content height. Avoid a hidden taller page holding open empty space; preserve keyboard accessibility and honor reduced-motion preferences.
- Keep each subpage's relevant search, filters, sorting and presentation appropriate to its own item type. Preserve existing wishlist records, notes, variants, target prices and other metadata during integration; do not copy wishlist items into owned inventory.
- Group Support wishlist items into Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits and Mechtogans. Use explicit categories, not automatic classification from names alone. Preserve unclassified items for review.
- Cards must have their own subpage and record representation rather than being rendered as spherical Bakugan or Support icons. Inspect the integrated card schema before choosing filters or fields.
- Acceptance: all three subpages are independently navigable; switching is smooth and does not trigger unrelated dashboard redraws; existing items remain intact and accessible; empty states and mobile layouts work.

### 2. Edit: category navigation and data integrity

- Replace the user-facing Priced category with four Edit categories: B2, B1, BakuTech and Support.
- Retain existing underlying sheet names, dataset identifiers, IDs and write mappings where required for compatibility. A display-label change must not silently rename a source sheet or break the existing Priced dataset.
- B1 refers to the smaller original ball size; B2 refers to the standard larger ball size. Do not infer B2 solely from not being B1 or from a piece being present in Priced. Inspect existing size, generation and season metadata; preserve unusual sizes and flag ambiguous entries for review rather than silently reclassifying them. In particular, preserve the Pyrus Beambrak 36mm BakuBlaster as Mechtanium Surge Arc 2, not BakuTech.
- Preserve all existing edit operations, validations, values, attributes, finishes, notes and variant distinctions. Make sure each edit targets the correct underlying record even if different datasets reuse numeric IDs.
- Acceptance: each category shows the correct records, edits persist to the intended source, unknown classifications are not lost, and saved changes refresh only relevant dashboard data. Test using disposable fixtures before writing to the owner's actual collection.

### 3. Support category expansion: Mechtogans

The intended six category labels are:

| Category | Canonical singular/type key (proposed; reconcile with integrated schema) |
| --- | --- |
| Traps | Trap |
| Battle Gear | Battle Gear |
| Mobile Assaults | Mobile Assault |
| BakuNano | BakuNano |
| Battle Suits | Battle Suit |
| Mechtogans | Mechtogan |

Use **Mechtogans**, not Titans, as the sixth category. The exact internal key must be reconciled with the existing data model during integration.

- Extend the shared category definitions, validators, import/export paths, Edit options, Wishlist filters, Inventory filters, Champions and Breakdown consistently. Avoid scattered incompatible category lists.
- Add visually distinct Mechtogan iconography and category styling consistent with the existing procedural Support artwork. Do not reuse the Bakugan sphere layout for this category.
- Integrate Mechtogans into the approved hybrid Support Breakdown layout: rectangular adaptive category regions with organic collision-aware, price-scaled icon placement. Six groups must fit responsive rows without overlap, arbitrary empty quadrants or loss of hover/zoom/card interactions.
- Do not create fictional inventory entries or automatically move existing Battle Suits, Traps or other pieces into Mechtogans. Preserve actual ownership and classify only from verified metadata or manual review. Category expansion remains deferred even though the current Support inventory reconciliation is complete.
- Acceptance: Mechtogans work throughout the site, including when empty, and all existing five categories continue to work. Add geometry and browser regression tests for six groups and varying quantities/prices.

### 4. Extend backup, restore and the centralized model

- Once Wishlist, Cards and Edit are integrated, expand the versioned backup format to cover their actual datasets, inventory prices, metadata and applicable settings. Inspect the integrated schemas before defining field mappings.
- Preserve backward compatibility with existing version 1 backups of Priced, B1, BakuTech and Support. Define and test explicit migration behavior; missing newer datasets in a legacy backup must not silently erase existing data.
- Validate the entire proposed restore before applying changes. Present a review of added, removed and changed records and require confirmation before overwriting. Preserve data on validation or storage failure.
- Clearly distinguish browser-local restore from any authorized persistent source update. Do not imply Google Sheet or account data is restored by the existing standalone backup system.
- Acceptance: roundtrip tests, migration tests, invalid backup rejection, cancel and confirmed restore, persistence after reload, and regression coverage for all integrated datasets pass.

### Integration sequence

1. Bring in the existing Wishlist and Edit implementations and inspect their actual data and navigation contracts.
2. Implement the Wishlist subpages and Edit category mapping without data loss.
3. Integrate Mechtogans consistently across category definitions, data and applicable views.
4. Extend backup/restore and model validation for the integrated datasets.
5. Run unit and browser regression checks, verify the approved Support layout remains intact, and deploy the exact tested commit to staging. Keep main untouched until owner approval.

## Definition of done

- Unit and browser regression tests exist and pass on the final commit.
- Backup export, review, restore, persistence and failure handling work end to end in standalone mode.
- Improved seam hinges and simultaneous opening are verified visually.
- Centralized snapshot model is integrated and data/error handling is consistent.
- Champions and Inventory are isolated; no excessive empty space or unnecessary UI controls.
- Latest exact commit is deployed and verified in staging.
- Preserve the approved hybrid Support layout and the reconciled inventory; deferred features remain out of scope and main remains untouched until approved.

Use ordinary descriptive commit messages and the repository owner's authorized commit identity. Keep this handoff updated if the scope or verification results change.
