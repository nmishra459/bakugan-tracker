# Compact Tier View and follow-up engineering handoff

## Scope and baseline

New working branch: `compact-tier-view`, based on `dashboard-improvements` at `55906308f2ca06d864119897028a41ade84a6e8f` (December 8, 2026). The base includes the three Wishlist subpages, static read-only Edit page, Mechtogan support, actual collection snapshots, approved hybrid Support layout, page crossfades and Playwright checks. Collection checks passed at the base commit. This document is the actionable follow-up; retain `HANDOFF.md` as historical context, not as a reason to repeat completed work. Compact Tier View is now implemented on this branch; the remaining engineering priorities below are still open.

Keep `main` and `dashboard-improvements` unchanged. Use ordinary descriptive commit messages and the repository owner's authorized identity (`nmishra459` as author and committer). No attribution footers or generated-work labels in source, documentation or commits. Do not merge or publish to the original GitHub Pages site without owner approval.

## Priority 1: Compact Tier View (implemented; desktop-only revision)

The owner clarified that Compact View should look like the existing mobile Price Spread strips, not a separate unlabeled gallery design. The feature is unavailable on mobile to avoid redundancy. This supersedes the initial balls-only proposal: retain the mobile strip's band headers (price range, count, value/share and median marker where applicable), but no individual piece names or prices. Match the existing strip typography, 15px ball size, 3px wrapping gap, 14px band spacing and transparent backgrounds; preserve descending tier order, artwork and interactions. The existing Price Spread chart is unchanged.

Implementation:
- `dashboard/core.js` retains all tier icon nodes, adds a strip-style header per tier based on the same filtered data, and preserves the full mode's Show all/fewer state. Each ball remains keyboard/click accessible.
- `dashboard/style.css` shares the phone Price Spread header rules with the compact tier headers; the compact layout matches the strip's spacing, size and density. The nine-dot toggle is hidden at viewport widths of 600px or less.
- `dashboard/pieces.js` persists the desktop choice in `bk-tier-compact`, suspends it on mobile and restores it when returning to desktop. It retains the 280ms height and FLIP-style ball transition, with reduced-motion support. Compact headers fade in; full metadata returns when toggled off.
- `tests/browser.test.cjs` covers desktop normal/reduced motion, visible strip headers, icon size, stable nodes, all matching pieces, keyboard activation, persistence, full restoration and mobile preference suspension on resize/reload.

Acceptance: visually match the mobile Price Spread strip treatment on desktop, keep the normal mobile tier list unchanged, preserve filters and existing interactions, and verify no overflow or unwanted redraws. Review desktop appearance and animation in a browser before merge. Existing compact implementation and follow-up changes are in this branch; do not recreate the feature or reinstate the mobile toggle.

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
