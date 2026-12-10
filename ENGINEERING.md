# Engineering guide

This is the maintained engineering contract. README.md describes current features and files; DESKTOP.md covers the Windows build and manual checks. Git history preserves previous handoffs and inventory reconciliation notes, not active instructions.

## Working rules

- One focused task per branch from current main, unless the owner explicitly requests continuation on an existing integration branch. Never merge into main without approval.
- No pull requests, issues or GitHub comments. Use the owner's authorized commit identity, Nishant Mishra (54038104+nmishra459@users.noreply.github.com); ordinary descriptive commit messages only.
- Do not edit collection data as part of engineering work. Report unrelated findings instead of expanding scope.
- Before pushing, run `node --test tests/*.test.cjs` and `python3 tools/update_data.py --check`. If the owner authorizes CI-only full verification because local dependencies are unavailable, run the available targeted checks, push the isolated branch, and report CI for the exact SHA. Do not claim tests or screenshots that were not run.
- Review visible changes at 1280px and 390px, light and dark themes; include before/after screenshots. Check reduced motion and interaction, not just static appearance. The visual baseline pin changes only after owner approval.

## Design and interaction invariants

- Flat solid interface colors; no decorative gradients, glows or gradient text. Procedural Bakugan artwork and core illumination are intentional exceptions. Hard-edged two-color value/slider bars. Use simple symbols and accessible labels for controls.
- Center balanced grids. Crossfade switches in place; do not slide pages vertically. Active content determines container height. Preserve the compact-tier FLIP motion as a deliberate exception.
- Filter selections combine OR within a dimension, AND across dimensions; clicking a selected chip deselects it. Preserve existing controls and avoid redundant Clear buttons.
- Keep Showcase and Inventory redraws isolated. Attribute emblems are standard opaque artwork; actual inventory items retain their finishes.
- Support Breakdown uses adaptive rectangular regions with organic collision-aware, price-scaled packing, balanced smaller groups, and working zoom/highlight/card interactions. Bakugan Breakdown stays circular.

## Procedural rendering

- `dashboard/ball-art.js` owns mold layouts, pigments and finish-specific artwork. Do not duplicate mold data. `ballBg` produces finished 2D art; `textureSvg` produces unlit material artwork for WebGL. Never bake 2D highlights, metallic reflection gradients or simulated rear panels into 3D textures.
- `dashboard/card.js` derives panel masks from the seam map. Keep symmetry, stationary center plates, reversible hinge-like movement and simultaneous opening. The label-only 3D path does not rasterize 2D art.
- `dashboard/ball-3d.js` uses a shared WebGL canvas, dynamic lighting, solid smoothed shell edges, translucent absorption and an illuminated core. Keep the central chassis detailing; shell interiors are smooth. Do not reintroduce visible metal rods or invented mold-specific mechanics. Preserve drag, reduced motion, preference persistence and 2D fallback.
- Procedural geometry is illustrative rather than an exact physical reconstruction. No external assets or runtime dependencies are needed.
- Modelled molds (`mold-kit.js`, `mold-render.js`, `mold-<name>.js`) replace the generic seams for one mold at a time. Every part is a persistent rigid mesh on a hinge hierarchy, used unchanged closed and open: no mesh swaps, scaling or parts appearing. Shell panels are cut from the sphere along smooth seam fields; interior parts are authored in their open pose from reference photos and folded closed through their hinges. `tests/mold.test.cjs` holds closed containment, rigidity, hinge attachment and collisions (between parts and through shell panels) at stages of the opening. The flat artwork for a modelled mold is traced from the model's own seams and paint. Hinge places and proportions come from photographs, not measurements; say so rather than claim accuracy.

## Compact tiers and performance

- The nine-dot toggle uses 15px balls, aggregate band headers and no names/prices in compact mode. At 600px and below the desktop preference is set aside. Store it in `bk-tier-compact`.
- Every ball visible at either end of a toggle travels to its destination; folded balls fly into or out of the Show all button. Preserve the 500ms transition, reduced-motion instant switch, cancellation on resize/filter/view changes, and cleanup timed from the first rendered frame.
- `dashboard/pieces.js` measures old and new layouts, skips hidden folded chips and uses compositor transforms/opacity via CSS keyframes for the toggle. Do not allocate independent JS animation objects per ball for this toggle or truncate the collection to meet an animation budget.
- `dashboard/core.js` reuses keyed chip nodes, partitions sorted eligible rows, and invalidates caches on meaningful data changes. Compact filter motion preserves keyed identity.
- `bkTierMotionStats`, `bkTierRenderStats`, `bkCompactFilterMotionStats`, `bkBallArtStats()` and `bkStartupStats` support measurement. Track setup and frame gaps in both toggle directions. Measure before claiming speedups; software-rendered Chromium timings are not real-device guarantees.
- `tests/performance.cjs` records startup, filtering, search, artwork caches and full-transition frame gaps. CI uploads reports. Preserve full artwork and motion; no fixed animation-count caps or FPS-driven degradation.
- Support layout uses spatial collision buckets, cached results and idle precomputation; preserve exact placements and avoid synchronous reflow loops.

## Data, runtime and backup contracts

- Google Sheet is the record. Only `tools/update_data.py` writes snapshots; all five tabs are validated and written atomically in compact format. Preserve IDs, empty prices/attributes, split attributes, variant distinctions and dataset-specific write targets.
- `dashboard/schema.js` is the single definition for attributes, seasons, accents, six Support categories and their seasons, sheet headers and Wishlist kinds/statuses. Support has no Diecast column; legacy backups migrate it into notes.
- Preserve the portable static/hosted dashboard contract: plain JS/CSS, no bundler, optional host features via the runtime adapter, and stylesheet load order. Public and desktop copies are read-only for collection editing. Hosted edit and Wishlist operations target the proper source.
- Backup JSON v2 includes all five datasets and known preferences; ZIP adds validated photos. Validate everything before replacement, preserve v1 compatibility, serialize writes across tabs, report rollback failures, keep photos in IndexedDB and retain preferences when returning to published data. Never restore into the Google Sheet through the static app.
- Do not reclassify unusual sizes or generations automatically. Inventory corrections require separate owner approval; no invented prices or ownership.

## Verification and release

- Collection checks runs unit/browser tests, snapshot validation, performance measurements and visual comparison against the pinned commit. Review intentional changes before changing the pin; current screenshot tolerance is 2.5% per screen.
- Exercise desktop/mobile, both themes, reduced motion, rapid toggle/filter interactions, representative opaque/translucent/split/rainbow balls, 3D rotation/open/close/fallback, support zoom, search, and disposable backup fixtures. Confirm no console errors, horizontal overflow, stuck animation classes or unrelated redraws.
- Windows installer builds on main. Chromium tests under the app policy are not a substitute for the installed Windows checklist in DESKTOP.md.
- GitHub Pages serves main. The dedicated Vercel project's branch preview is for testing the exact integration SHA. Confirm READY and the correct commit; do not promote to production or merge main without approval.

## Current development and deferred work

- `card-3d-mechanical`: consolidated rendering integration, synchronized with main at the time of this guide. Verify CI, compact-to-full latency, actual desktop/mobile rendering and preview before approval. Do not assume current CI is green just because a prior commit passed.
- `offline-pwa`: parked installable web app; revisit only on request.
- `collection-storage`: rejected public-site editing, local database, undo/redo and untested Supabase sync. Do not merge or cherry-pick without explicit reconsideration.
- Do not revive wishlist priorities, target prices, budgets, wishlist-specific search/filter/sort or possibly-owned hints; universal search remains supported. Do not add a Diecast column, mold completion matrix, valuation history, custom designer, virtual display cabinet, accounts, cloud sync or public-site editing.
- Delete redundant branch references only after checking ancestry and equivalent changes, and verifying no needed deployment references. Keep main and the active integration branch until the release is approved.
