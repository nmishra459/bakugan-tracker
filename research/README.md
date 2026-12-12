# G-Power research catalog

Research artifacts are not published site assets and never change owned-piece values.

The 2020 Fandom archive provides historical physical-game evidence. Modern wiki release records are maintained separately in `g-power-evidence.json`. The parser extracts explicit G-Power notation, GBase attributes, G-Power variation-table columns and Japanese descriptions. It preserves wheel and component notation for review. It does not establish manufacturing variant, generation, treatment or an actual printed value.

Run `python tools/build_g_power_reference.py path/to/wiki-export.json` (or the ZIP). The output includes a structured draft, a name-level gap report and an inventory-row review report. The research-only workflow uses the existing source artifact, so it does not repeatedly download the full wiki archive. That artifact expires; a new source export is required after expiration.

Current wiki sources are referenced by URL. The archive's text-derived evidence remains a research artifact under its source license, not proprietary app code. Traps require a separate attribute-mechanic classification.

Do not integrate unreviewed evidence into the live editor's reference candidates.
