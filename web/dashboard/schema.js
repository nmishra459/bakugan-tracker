// The one definition of the collection's shape, shared by the dashboard views, the static site's snapshot and
// backup checks, and the Python CSV importer. The object between the SCHEMA markers is plain JSON, so the
// importer reads it directly without running any JavaScript. Change a list here and every reader follows;
// tests/schema.test.cjs fails if any reader keeps its own copy.
(function (root) {
const SCHEMA = /*SCHEMA*/{
  "attributes": ["Pyrus", "Aquos", "Darkus", "Haos", "Subterra", "Ventus"],
  "seasons": ["Battle Brawlers", "New Vestroia", "Gundalian Invaders", "Mechtanium Surge", "BakuTech"],
  "accents": ["Gold", "Silver", "Copper"],
  "support": [["Trap", "Traps", "#3cc49a"], ["Battle Gear", "Battle Gear", "#9b6bff"], ["Mobile Assault", "Mobile Assaults", "#5b8cff"],
    ["BakuNano", "BakuNano", "#a9b4c4"], ["Battle Suit", "Battle Suits", "#e6b450"], ["Mechtogan", "Mechtogans", "#ef6fae"]],
  "supportSeasons": {"Trap": "New Vestroia", "Battle Gear": "Gundalian Invaders", "Mobile Assault": "Gundalian Invaders",
    "BakuNano": "Mechtanium Surge", "Battle Suit": "Mechtanium Surge", "Mechtogan": "Mechtanium Surge"},
  "headers": {
    "priced": ["#", "Bakugan", "Attribute", "Finish / Edition", "Notes", "Est. Value (USD)", "Season", "G-Power"],
    "b1": ["#", "Bakugan", "Attribute", "Finish / Edition", "Notes", "Value (USD)", "G-Power"],
    "bakutech": ["#", "Bakugan", "Attribute", "Finish / Edition", "Notes", "Value (USD)", "G-Power"],
    "support": ["#", "Name", "Type", "Season", "Attribute", "Accent", "Est. Value (USD)", "Notes"],
    "wishlist": ["ID", "Section", "Group", "Kind", "Tag", "Photo", "Status", "Name"]
  },
  "wishlistGroups": {"Figures": "Figure", "Gate Cards": "Card", "Ability Cards": "Card"},
  "wishlistKinds": ["Figure", "Card"],
  "wishlistStatuses": ["Wanted", "Got"]
}/*END*/;
const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const api = freeze(SCHEMA);
if (typeof module === 'object' && module.exports) module.exports = api; else root.bkSchema = api;
})(typeof window === 'object' ? window : globalThis);
