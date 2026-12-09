# Compact Tier View and follow-up engineering handoff

## Scope and baseline

New working branch: `compact-tier-view`, based on `dashboard-improvements` at `55906308f2ca06d864119897028a41ade84a6e8f` (December 8, 2026). The base includes the three Wishlist subpages, static read-only Edit page, Mechtogan support, actual collection snapshots, approved hybrid Support layout, page crossfades and Playwright checks. Collection checks passed at the base commit. This document is the actionable follow-up; retain `HANDOFF.md` as historical context, not as a reason to repeat completed work. Compact Tier View is now implemented on this branch; the remaining engineering priorities below are still open.

Keep `main` and `dashboard-improvements` unchanged. Use ordinary descriptive commit messages and the repository owner's authorized identity (`nmishra459` as author and committer). No attribution footers or generated-work labels in source, documentation or commits. Do not merge or publish to the original GitHub Pages site without owner approval.

## Priority 1: Compact Tier View (implemented; verification pending)

Implementation: `dashboard/pieces.js` owns the toggle, localStorage preference and 280ms Web Animations FLIP-style ball repositioning/height interpolation; `dashboard/core.js` retains the complete matching tier DOM and toggles extra-item visibility without rebuilding on view changes, preserving the separate expanded state; `dashboard/index.html` adds a nine-dot toggle; `dashboard/style.css` scopes compact rules to the Bakugan tier list. The compact mode uses 24px balls on desktop and 18px on phones. Metadata hides immediately on entry and fades in on return; newly shown balls fade in. Keyboard Enter/Space opens cards. Reduced motion disables toggle animation. Browser tests added at `c92299b9b9e6667ccf0a18fc0f83309d38446fd7` for desktop normal motion and mobile reduced motion, node retention, visible metadata, ordering, keyboard open, persistence and full-view restoration. Independent visual review remains necessary.

### Product intent

The owner likes the current mobile Price Spread fallback: vertically arranged price bands showing dense rows of recognizable ball icons. Add an optional condensed, balls-only mode for the **Inventory tier list** on desktop and mobile, with a smooth reversible transition between the existing full presentation and the new mode. The objective is to admire the collection without names, labels and financial information dominating it, not to create another page or a new chart. Do not replace the existing mobile Price Spread visualization.

### Interaction and design

- Add one small, clearly identifiable compact-view icon toggle next to the existing Tiers/Table switch. Use the established control styling, accessible name/title and aria-pressed state. Avoid a large new segmented control, settings panel or extra toolbar.
- Default to the existing full view. Remember the selection across visits with a dedicated `bk-*` preference (suggested `bk-tier-compact`); handle unavailable localStorage gracefully.
- Compact mode displays only the existing procedural ball artwork within the tier list: hide tier headings/ranges, counts, percentages (if present), totals, per-piece names and prices, and other visible text within the gallery. Retain a small, consistent gap between price tiers so their grouping and order remain perceptible. Keep search/filter/navigation controls outside the gallery available.
- Use dense wrapping rows of consistently sized icons similar to the mobile Price Spread fallback, without changing procedural molds, attributes, finishes or card-opening behavior. Maintain descending value ordering and all current filters. Do not flatten or reorder tiers.
- Show the entire matching priced collection in compact mode; avoid silently hiding pieces behind a text-heavy Show all button. Preserve the full mode's pre-existing expanded/collapsed tier state independently, so returning to Full restores it. This is a proposed implementation detail consistent with the visual gallery goal; verify it against the actual renderer and performance.
- Animate metadata opacity and vertical collapse together with icon reflow; aim for a quick, smooth transition matching current page transitions (roughly 200–350ms). Prefer retained keyed DOM and CSS or FLIP for moving icons rather than a full rebuild or staggered re-entry animation. Cancel/settle stale transitions during rapid toggles, filter changes, resizing and navigation. Honor reduced motion with immediate stable state.
- Ball icons must retain click/tap to inspect, accessible names and keyboard interaction. Hide text visually without removing essential screen-reader context. No unintended focus loss or horizontal overflow on phones.
- Scope the toggle to Bakugan Tiers initially; hide/disable it when Table or Support Inventory is active, preserve its preference when returning. Do not change Support layout or Table as part of the feature. This scope is a recommended default because the request explicitly describes balls; consult owner if extending to Support.
- Respect dark/light themes, screenshot export and existing sticky filter behavior. A compact screenshot should remain visually clean.

### Implementation map (verified at base)

- `dashboard/index.html`: Inventory is `#all-pieces`, with `.bk-pvhead`, `.bk-pvsw` Tiers/Table buttons, `#tier-list` and `.bk-tl[data-draw=tierlist]`. Put the toggle adjacent to the switch.
- `dashboard/pieces.js`: handles Tiers/Table selection, `bk-pview` persistence, visibility changes and cascade animation. Integrate preference/state without causing unrelated dashboard redraws.
- `dashboard/core.js`: `dash.draw('tierlist')` constructs `.bk-tlrow`, `.bk-tlbadge` and `.bk-chips` containing `.bk-chip` elements (dot, name span, price b). It sorts by value then name, applies shared `tierF`, caches a signature, and truncates large tiers with `.bk-more` and `st.open`. Compact mode should retain or reconcile existing nodes, not introduce a second independent dataset or silently bypass filtering. Review cache keys if compact state changes which records render.
- `dashboard/core.js` Price Spread renderer (`swarm`) and `dashboard/style.css` phone Price Spread strips are the reference for the mobile ball-only visual density. Leave their existing functionality unchanged.
- `dashboard/style.css` / `dashboard/light.css`: scope new visual rules to the tier view and compact state; avoid global modifications to ball artwork, Support packing or cards.
- `standalone/model.js` / runtime: preferences already use `bk-*` settings; include the new setting in backup/restore handling.

### Acceptance checks

- Full mode is visually unchanged on first visit. Toggle compact and back without losing filters, ordering, expansion state, card interactions or preference.
- Compact view has no visible pricing/name/count text within the tier gallery; all eligible records appear exactly once, grouped by original price bands, with stable icon artwork and reasonable gaps.
- Check widths 320, 390, 768 and 1280px; no horizontal overflow, clipped balls, excessive blank space or jumpy height. Test light/dark, keyboard, touch, reduced motion and normal motion.
- Rapidly toggle, filter, switch Tiers/Table and Bakugan/Support, navigate away/back and reload; no duplicate nodes, stale animation state or unrelated Champions reconstruction. Verify actual computed visibility and DOM identity where practical.
- Add browser tests covering both motion preferences, filter equivalence, icon count/order, click-to-card, persistence and restoration of full mode. Capture desktop and phone screenshots for review.

## Priority 2: Outstanding backup and model work

The current public site includes `data/wishlist.json` (251 records at base, including Cards) and `data/photos/` (251 committed images). However, `standalone/model.js` still exports version 1 backups of exactly four datasets (`priced`, `b1`, `bakutech`, `support`); runtime explicitly excludes Wishlist from export and restore. Wishlist validation currently checks headers and string rows only. The public Edit view is read-only by design; do not enable hosted sheet writes from static mode.

- Inspect the real Wishlist schema (`ID, Section, Group, Kind, Tag, Photo, Status, Name`), photo resolver and existing hosted workflows. Cards are represented within Wishlist, not a separate confirmed dataset. Do not fabricate a Cards schema.
- Design a versioned expanded backup for collection, Wishlist/Card records and applicable settings/metadata, with explicit photo handling. Decide whether to embed photo bytes or export a manifest referencing shipped images; document limitations and avoid claiming a complete portable photo backup if images are not included. Keep static site restore browser-local and distinguish it from persistent hosted sheet changes. Do not introduce unauthorized write access.
- Maintain compatibility with legacy version 1 backups; missing Wishlist/Card data must preserve existing newer data, never silently erase it. Define migration and stable record identities (Wishlist IDs are strings, unlike numeric collection IDs). Extend validation, diff, preview and atomic restore consistently.
- Exercise complete export/import/preview/cancel/confirmed restore/reload, malformed data, duplicate or missing IDs, reserved keys, invalid settings, repeated restore, quota/storage failures and rollback. Use disposable browser contexts and fixture data.
- Add a deliberate return-to-published-snapshots/reset path inside the existing Backup dialog; avoid another prominent dashboard control. Ensure locally restored snapshots do not unknowingly mask newer published inventory. Review importer batch atomicity and test invalid batch rejection without modifying valid snapshots.
- Centralize Support categories across browser views, standalone validation and Python CSV importer. `BK_SUP` in `dashboard/mold.js` is shared by views, but `standalone/model.js` and `tools/update_data.py` still carry separate literal type sets. Prefer a shared schema or generated definitions with parity tests rather than incompatible lists. Preserve six types including Mechtogan, existing stable IDs, legal empty prices/attributes and unusual size metadata.

## Priority 3: Regression and documentation cleanup

Existing `tests/browser.test.cjs` runs Chromium at desktop and phone sizes, checks initial load, Support zoom, Champions/Inventory switches, Wishlist photos/subpages, read-only Edit, light theme and export. It always requests reduced motion, so it does not verify animated crossfades. Extend rather than replace it.

- Add normal-motion tests for page, Wishlist and Edit crossfades, rapid switching, hidden page accessibility, actual DOM retention and scroll/height behavior. Verify no unrelated redraws, including switching Inventory Tiers/Table while Support Champions are visible.
- Verify multi-select Breakdown filter semantics and totals (OR within dimension, AND across dimensions), season subdivisions, labels, empty/unpriced data and offscreen rendering. Test representative ball opening/closing hinges, synchronized panels, spin/drag, rapid clicks and reduced motion. Capture visual regression screenshots for both themes and mobile/desktop. Review cache keys, observer lifetimes and error handling before optimizing further.
- Preserve owner-approved hybrid Support Breakdown (rectangular adaptive regions, organic collision-aware price-scaled icons), including six-category row balancing and hiding neighboring regions during zoom. Do not revert to nested circular clusters or rigid rows. Preserve the existing mobile Price Spread fallback and all three Wishlist subpages.
- Reconcile historical contradictions in `HANDOFF.md`: public site now includes Wishlist and read-only Edit; hosted code uses B2 sheet name while internal snapshot ID/file remains `priced`; Mechtogan integration is implemented; expanded backup remains incomplete; browser tests exist and pass but coverage is incomplete. Actual Google Sheet contents and hosted write operations were not independently verified in the review. Do not claim otherwise.
- Preserve actual inventory and all variants, including the new Commandix Dragonoid, Beambrak, Os Press and Sech Tavanel. No repricing or classification changes unless separately authorized.

## Priority 4: Test and deploy

- Run `node --test tests/*.test.cjs` with Playwright/Chromium installed (CI installs it), and `python3 tools/update_data.py --check`. Verify the workflow result for the exact final commit, not an older SHA. Perform an actual browser smoke/visual check, including normal-motion compact toggling.
- Before Compact View implementation, the verified Vercel preview alias `https://bakugan-tracker-preview.vercel.app` served `259e4e0967825976365ff4db0ee64a1bc608eea4`, which includes all integrated pages but not Compact View. Verify the new exact SHA after deployment.
- Deploy the final tested `compact-tier-view` SHA to the dedicated staging project `bakugan-tracker-preview` (project `prj_RYF3nkUUd4UAWcSAhxY4QyDsyLN1`, team `team_EeXksXqJahC0cpaRgHUx0XfF`). Static settings: no framework, no build/install command, output root. Verify READY, alias, exact SHA and browser smoke test. Keep original GitHub Pages production and both existing branches untouched.
- Update this document with implementation decisions, test outcomes, deployment status and any remaining blockers. Do not mark a task complete solely because code exists or CI passed a narrower test.

## Definition of done

Compact mode is smooth, visually clean, responsive, persistent, accessible and reversible; full mode, artwork, ordering, filters and interactions are preserved. Outstanding backup/model improvements, regression tests and documentation cleanup are completed or explicitly documented as blocked with evidence. Latest exact tested commit is deployed to staging and reviewed by the owner before any production merge.
