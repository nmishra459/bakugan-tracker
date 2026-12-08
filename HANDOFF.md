# Dashboard improvements: engineering handoff

## Scope and release status

Work is on `dashboard-improvements`. Keep `main` and the published GitHub Pages collection unchanged until the owner approves the preview. Do not change collection records as part of the engineering work; the separately documented inventory reconciliation requires owner approval before updating snapshots.

As of December 7, 2026:

- Branch head before this document: `3aff5e50f54fe339dc4868c5f9dc1915f591c68b`.
- GitHub Actions **Collection checks** completed successfully for that commit.
- Separate Vercel staging project: `bakugan-tracker-preview`, https://bakugan-tracker-preview.vercel.app.
- Last confirmed ready staging deployment: `9505552122f1f2035d4762a2f8a6043561b54eb9`. It predates the backup UI, model integration and test workflow. Deployment of the current branch is still required.
- Browser-level verification has not been completed. A successful build or syntax check is not evidence that interactions or visuals work correctly.

## Product requirements

Preserve the existing dashboard's visual language. Avoid unnecessary controls, changes to layout density, or unrelated redesigns.

- Breakdown retains Attribute, Season, Price and Mold modes. Season filter buttons show abbreviated season names, not prices; prices remain in summaries and charts.
- Multiple filters within one dimension combine with OR; different dimensions combine with AND. Clicking a selected chip again deselects it. No separate Clear button.
- Champions adapts its height to the active Bakugan/Support and By attribute/By type/Overall view. Crossfade and resize smoothly without reserving the taller hidden view's height. Keep cards at natural widths and center incomplete rows.
- Switching Inventory between Tiers and Table must not restart or reconstruct unrelated Champions cards.
- Ball opening panels start simultaneously. Opening should follow plausible seam hinges, with coherent depth and a reversible close. Preserve drag, flick, spin, rapid-click behavior and reduced-motion support.
- Defer Wishlist, Edit, new Support categories and Titans until their separate implementation is integrated. Do not create parallel implementations or reclassify existing records.

## Implementation map

| File | Current changes |
| --- | --- |
| `dashboard/core.js` | Multi-select Breakdown filters, combined summaries, chip toggle state, viewport-deferred swarm/tier rendering, layout cache invalidation based on record contents rather than count and sum alone. |
| `dashboard/champs.js`, `dashboard/style.css` | Active-view height transitions; outgoing panels overlay during crossfade instead of occupying layout space. |
| `dashboard/support.js` | Support Champions and Overall shelf skip DOM reconstruction when relevant data is unchanged. |
| `dashboard/card.js` | Simultaneous panel motion, guarded animation cycles, precomputed seam segmentation, bounded seam cache, seam-based hinge anchors with center-nearest fallback. |
| `standalone/runtime.js` | Scoped visibility redraws, shared snapshot store integration, backup loading/restoration, calculation dependency traversal fix. |
| `standalone/model.js` | Shared snapshot schema validation, source status, versioned backup validation, row-level diff and snapshot store. |
| `standalone/backup.js`, `standalone/standalone.css`, `index.html` | Backup export/import dialog and styling, explicit restore review, local persistence. |
| `tools/update_data.py` | Validate all supplied CSV inputs before writing snapshots, stage files before replacement, `--check` mode. |
| `tests/model.test.cjs`, `.github/workflows/checks.yml` | Snapshot, backup roundtrip, invalid backup, diff, store, mold normalization, script syntax and Python validation checks. |

The standalone site loads the dashboard scripts and styles into the root document. Its runtime registers loaders and derived calculations via `dash.loader`, `dash.calc`, `dash.data` and `dash.draw`. The committed source snapshots are `data/priced.json`, `data/b1.json`, `data/bakutech.json`, and `data/support.json`. The existing Google Sheet-backed runtime is a separate environment; static mode does not write to it.

## Backup and data model

The version 1 backup format contains `format: "bakugan-tracker"`, `version: 1`, all four raw datasets, and dashboard settings. Export is intended to preserve source data rather than only derived chart totals. Restore validates every dataset before applying, displays per-dataset added/removed/changed counts and requires an explicit restore action. Restored snapshots persist locally under `bk-collection-restore-v1`; settings are stored under existing `bk-*` keys. Restoration reloads the page so stored preferences can be applied.

This implementation is for the standalone site and browser-local data only. It does not restore Google Sheet rows, uploaded images, or deferred Wishlist/Card datasets. Do not describe it as a full account backup.

Review the restore path for storage quota failures, reserved keys, malformed settings, repeated restore, and stale locally restored snapshots masking newer published inventory. Provide a deliberate way to return to published snapshots if needed, using the existing backup dialog rather than adding another prominent dashboard control. Check that errors surface appropriately and that validation failures never partially replace data. The CSV importer validates before writes but does not provide a multi-file filesystem transaction if an I/O failure occurs during the final replacement phase.

## Remaining engineering work (priority order)

### 1. Verify actual browser behavior and fix regressions

Serve the branch locally:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Check console errors and network failures, including initial load and switching between every dashboard mode. Test desktop and narrow mobile widths, dark and light themes, and reduced motion.

Specific regression checks:

- Select Support Champions, switch Inventory Tiers/Table repeatedly, and verify existing Champions DOM nodes retain identity and do not replay entry animation.
- Switch Champions Bakugan/Support and By attribute/By type/Overall. Confirm container height settles to the active content, no large empty bottom region, no clipped cards, and no stuck height after rapid switching or resizing.
- Select two or more season chips, toggle one off, then toggle the last off. Verify pressed state, totals, donut slices and bubble highlights agree. Repeat with Price and Season modes and their combinations. Check season subdivision filters and label overflow. The current implementation uses sets; inspect remaining consumers for assumptions of scalar selections.
- Inspect value bars under combined filters: verify visual emphasis agrees with selected rows and totals. Check unpriced entries and attribute-less pieces.
- Open a representative set of balls including simple, intricate, translucent, split-attribute and rainbow designs. Verify all moving pieces start together; no geometry swaps during motion; close restores the original sphere. Check mirrored anchors, stationary core, fallback segmentation, rapid clicking and drag/spin. Shared-edge detection may fall back to nearest-center anchors where rasterized seam pixels separate regions; improve this if necessary.
- Verify first-time offscreen charts render when approaching the viewport and are not left blank after changing views.
- Export a backup, inspect all four datasets, import a modified copy, check the diff, cancel once, then restore and reload. Confirm expected local counts and totals; verify a malformed file leaves the collection unchanged. Test on a disposable browser context, not the owner's actual inventory. Check local persistence, storage failure behavior and returning to published snapshots.

### 2. Expand automated coverage

Existing unit checks passed on the pre-handoff branch head. Re-run after fixes:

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


## Definition of done

- Unit and browser regression tests exist and pass on the final commit.
- Backup export, review, restore, persistence and failure handling work end to end in standalone mode.
- Improved seam hinges and simultaneous opening are verified visually.
- Centralized snapshot model is integrated and data/error handling is consistent.
- Champions and Inventory are isolated; no excessive empty space or unnecessary UI controls.
- Latest exact commit is deployed and verified in staging.
- Deferred features and existing inventory records remain unchanged; main remains untouched until approved.

Use ordinary descriptive commit messages and the repository owner's authorized commit identity. Keep this handoff updated if the scope or verification results change.
