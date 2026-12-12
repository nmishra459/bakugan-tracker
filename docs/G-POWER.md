# G-Power

The editable G-Power column records markings on the owned physical piece. Blank means not yet recorded. Use `0` for a printed zero, `unmarked` or `unreadable` when appropriate, `650/700/750` for multiple readings on one piece, and `670+130/210` for a BakuMutant (upper + smaller/larger lower markings). Preserve repeated wheel readings. Do not enter separate manufacturing alternatives as a wheel.

Inventory sorting uses the fixed number or maximum wheel reading. Split readings and missing data sort last because a BakuMutant's effective G-Power depends on the attributes of its halves. No totals or averages combine those different mechanics.

The small initial reference catalog in `web/dashboard/g-power-reference.js` is separate from the collection. Its sources are the physical game sections of the Bakugan Wiki pages for [Taylean](https://bakugan.wiki/wiki/Taylean), [Infinity Helios](https://bakugan.wiki/wiki/Infinity_Helios), [Mutant Taylean](https://bakugan.wiki/wiki/Mutant_Taylean), and [Mercury Dragonoid](https://bakugan.wiki/wiki/Mercury_Dragonoid) (partial). [BakuMutant rules](https://bakugan.wiki/wiki/BakuMutant) explain which lower marking applies. Reference values are suggestions, not a complete catalog or proof of a printing. No reference values are written automatically. The current lookup deliberately excludes special finishes, records with notes, and other generations; expand it only with verified release-specific information.

The older connected Google Sheets editor remains unchanged until its actual sheet headers are migrated. Web and desktop share the local editor and new field. See [sync compatibility](SYNC.md#g-power-schema-compatibility).

In Edit, search `g:missing` to hide catalogued pieces (including explicit unmarked/unreadable statuses). Universal search accepts `650G` or `650 G` to match a recorded marking exactly, including individual wheel readings or split components.
