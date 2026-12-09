# Current engineering handoff

As of 9 December 2026, all approved work is on `main`. `HANDOFF.md` is history; where it disagrees with this document, this one wins. `README.md` describes the features and files.

## Working rules

- One task per branch, from the latest `main`. The owner approves merges into `main`.
- No pull requests, issues or GitHub comments.
- Commits are under the owner's name. Nothing in the repo, docs or commit messages mentions an AI tool.
- Before pushing, `node --test tests/*.test.cjs` and `python3 tools/update_data.py --check` must pass. Visible changes come with screenshots at 1280px and 390px in both themes.
- Design:
  - flat solid colours, with no gradients, glows or gradient text;
  - symbols for controls, with the small labels under the view icons kept;
  - centred, balanced grids;
  - transitions that cross-fade in place, with nothing moving vertically;
  - no dropped frames.
- Data:
  - The Google Sheet is the record. Snapshots in `data/` are written only by `tools/update_data.py`, one compact line per file.
  - The public site and the desktop app never add or edit pieces.

## Compact tier view (desktop)

The nine-dot toggle turns Inventory tiers into strips of 15px balls with band headers (range, count, share, value, median) and no names or prices. It is hidden at 600px and below. The choice is stored in `bk-tier-compact`, set aside on phones and restored on desktop.

Motion is FLIP on the real ball nodes (`dashboard/pieces.js`); only `transform` and `opacity` animate:

1. Read every laid-out ball once.
2. Toggle the layout and read again.
3. Move each ball back with an inline transform, force one layout, then let the transition run for 500ms.

Rules that must not regress:
- **Every ball on screen moves.** Every ball on screen at either end of the toggle moves.
- **Folded balls.** Balls the full view folds away fly into their tier's "Show all" button as stand-ins, shrinking and fading; balls coming back fly out of it.
- **Pills.** Pills and their text fade in together as the balls land.
- **Clean-up.** It is timed from the first drawn frame, not from the click.
- **Interruptions.** A resize, filter, search or view change finishes the motion at once.
- **Reduced motion.** The switch is instant.
- **Filter changes in compact view.** These animate the same way, with keyed ball transitions, and the tier list reuses its chip nodes across filter changes.

`window.bkTierMotionStats` and `window.bkTierRenderStats` record the last run.

Measured in headless Chromium with software rendering (upper bounds; a real GPU does better):
- A toggle sets up in about 35–50ms. About 175 balls move into compact view; leaving it, about 107 move and 68 fly into "Show all".
- Filter change to next frame: the median dropped from 145ms to 119ms with chip reuse, and the 95th percentile from 225ms to 149ms.
- Not checked on real hardware, Safari or Firefox.

## Data and schema

- `dashboard/schema.js` holds the one definition of attributes, seasons, accents, Support categories and their seasons, sheet headers, and Wishlist kinds and statuses. It is read by the page, `standalone/model.js` and the importer.
- The importer covers all five tabs, B2, B1, BakuTech, Support and Wishlist, and writes them atomically. `--check` also rejects files not in the importer's compact format.
- Support has no Diecast column: a diecast piece says so in its notes. Old backups with the column are converted on restore.
- The sheet has dropdowns for repeated values on every tab.

## Backups

- **Formats:** JSON (version 2), and a ZIP that also carries the photos.
- **Checks:** every part is validated before anything changes. That covers paths, sizes, counts, checksums, image types, the manifest and settings.
- **Storage:** restored photos live in IndexedDB.
- **Safety:** operations are serialized across tabs, and rollback failures are reported.
- **Return to published data:** keeps the visitor's preferences.

## Desktop app

The Windows app (Tauri 2), described in `DESKTOP.md`:
- **Builds:** the installer is built by the "Windows desktop installer" workflow on every push to `main`.
- **Automated test:** `tests/desktop.test.cjs` runs the staged app files in Chromium. It applies the app's own security policy, refuses all outside network access and stubs the native command. It covers loading, the snapshot button, JSON and ZIP backup and restore, persistence across a reload, and returning to published data.
- **Not yet checked by hand:** installing and clicking through the real Windows app.

## Tests and CI

- **Collection checks** runs:
  - the tests (74);
  - the snapshot check;
  - the performance benchmark;
  - a screenshot comparison against the commit pinned in `.github/workflows/checks.yml`. It fails above 2.5% of any screen; move the pin only after reviewing an intentional change.
- **Windows desktop installer** builds the app.

## Branches

| Branch | Status |
|---|---|
| `offline-pwa` | Parked. Installable offline web app; revisit only if the owner asks. |
| `collection-storage` | Rejected: editing on the public site, a local database, undo/redo and untested Supabase sync. Do not merge or cherry-pick. |
| Everything else | Merged. |

## Rejected; do not build or bring back

- wishlist priorities, target prices, budgets, wishlist search, filters or sort, and "possibly owned" hints;
- a Diecast column;
- a mold completion matrix;
- valuation history;
- a custom Bakugan designer;
- a virtual display cabinet;
- accounts or cloud sync;
- editing pieces on the public site.
