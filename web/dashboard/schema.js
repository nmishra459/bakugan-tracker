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
    "support": ["#", "Name", "Type", "Season", "Attribute", "Accent", "Est. Value (USD)", "Notes", "G-Power"],
    "wishlist": ["ID", "Section", "Group", "Kind", "Tag", "Photo", "Status", "Name"]
  },
  "wishlistGroups": {"Figures": "Figure", "Gate Cards": "Card", "Ability Cards": "Card"},
  "wishlistKinds": ["Figure", "Card"],
  "wishlistStatuses": ["Wanted", "Got"]
}/*END*/;
const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
// One cell holds the actual markings, never a list of unverified factory alternatives.
// A wheel is slash-separated; a BakuMutant is upper+smaller/larger.
// Component values are not ranked until their effective attribute and rules are established.
const parseGPower = value => {
  const text = String(value ?? '').trim();
  if (text.length > 256) return null;
  if (!text) return {kind:'unknown', text:'', numeric:null};
  if (text === 'unmarked' || text === 'unreadable') return {kind:text, text, numeric:null};
  const valid = n => /^\d+$/.test(n) && Number.isSafeInteger(Number(n));
  if (valid(text)) return {kind:'fixed', text, numeric:Number(text)};
  if (/^\d+\s*\+\s*\d+\s*\/\s*\d+$/.test(text)) {
    const parts = text.split(/[+/]/).map(s=>s.trim());
    if (parts.every(valid) && Number(parts[1]) <= Number(parts[2]))
      return {kind:'split', text, numeric:null, values:parts.map(Number)};
  } else if (/^\d+(?:\s*\+\s*\d+)+$/.test(text)) {
    const parts=text.split('+').map(s=>s.trim());
    if(parts.every(valid))return {kind:'boost',text,numeric:null,values:parts.map(Number)};
  } else if (/^\d+(?:\s*\/\s*\d+)+$/.test(text)) {
    const parts=text.split('/').map(s=>s.trim());
    if (parts.every(valid)) return {kind:'variable', text, numeric:Math.max(...parts.map(Number)), values:parts.map(Number)};
  }
  return null;
};
Object.defineProperty(SCHEMA,'parseGPower',{value:parseGPower});
const api = freeze(SCHEMA);
if (typeof module === 'object' && module.exports) module.exports = api; else root.bkSchema = api;
})(typeof window === 'object' ? window : globalThis);
