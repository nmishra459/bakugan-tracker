# Dashboard improvements: engineering handoff

## Scope and release status

Work is on `dashboard-improvements`. Keep `main` and the published GitHub Pages collection unchanged until the owner approves the preview. Do not change collection records as part of this work.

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

## Definition of done

- Unit and browser regression tests exist and pass on the final commit.
- Backup export, review, restore, persistence and failure handling work end to end in standalone mode.
- Improved seam hinges and simultaneous opening are verified visually.
- Centralized snapshot model is integrated and data/error handling is consistent.
- Champions and Inventory are isolated; no excessive empty space or unnecessary UI controls.
- Latest exact commit is deployed and verified in staging.
- Deferred features and existing inventory records remain unchanged; main remains untouched until approved.

Use ordinary descriptive commit messages and the repository owner's authorized commit identity. Keep this handoff updated if the scope or verification results change.
