
// Support categories, defined once for every view, filter, editor and wishlist: key, plural label and colour.
window.BK_SUP = (() => { const list = window.bkSchema.support;
return {types: list.map((x) => x[0]), plural: Object.fromEntries(list.map((x) => [x[0], x[1]])), color: Object.fromEntries(list.map((x) => [x[0], x[2]]))}; })();
// A piece's mold: its name without a trailing note in brackets or a colour word naming a one-off ("Blue Neo Dragonoid (Diecast)" is a Neo Dragonoid).
window.bkMold = (n) => String(n || '').replace(/\?$/, '').replace(/\s*\([^)]*\)\s*$/, '').replace(/^(Blue|Red|Gold|Silver|Black|White) (?=\S+ Dragonoid$)/, '').trim();
// The finer split inside a season: Battle Brawlers B1 / B2, BakuTech 32mm / 36mm+, Mechtanium Surge Arc 1 / Arc 2.
// Arc 1 is the first wave of Mechtanium Surge molds; every other Mechtanium Surge mold is Arc 2.
const MS_ARC1 = new Set(['titanium dragonoid', 'infinity trister', 'trister', 'wolfurio', 'taylean', 'boulderon', 'infinity helios', 'bolcanon', 'krakenoid',
'krowll', 'spyron', 'vertexx', 'horridian', 'razenoid', 'mutant elfin', 'meta dragonoid', 'iron dragonoid', 'flash ingram', 'cyclone percival',
'mercury dragonoid', 'mutant krakenoid', 'mutant krowll', 'mutant taylean', 'mutant helios', 'wolverine', 'x-force wolverine', 'spider-man', 'spiderman']);
window.bkSub = (r) => {
if (r.tab === 'B1') return 'B1';
if (r.tab === 'BakuTech') return /^32mm/.test(r.notes || '') ? '32' : /^36mm/.test(r.notes || '') ? '36' : '';
if (r.season === 'Battle Brawlers') return 'B2';
if (r.season === 'Mechtanium Surge') return MS_ARC1.has(window.bkMold(r.bakugan).toLowerCase()) ? 'A1' : 'A2';
return '';
};
window.bkSubName = {B1: 'B1', B2: 'B2', 32: '32mm', 36: '36mm', A1: 'Arc 1', A2: 'Arc 2'};

{
const load = ({answer}) => {
const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
const num = (x) => { if (x === undefined || x === null || String(x).trim() === '') return null; const n = Number(String(x).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const gCol = (v[0] || []).findIndex(h => String(h).trim() === 'G-Power');
const seasonCol = (v[0] || []).findIndex(h => String(h).trim() === 'Season');
const rows = v.slice(1).map((r, i) => [r, i + 2]).filter(([r]) => r && r[1] && String(r[1]).trim()).map(([r, row]) => {
const power = window.bkSchema.parseGPower(gCol < 0 ? '' : r[gCol]);
return ({
row, num: num(r[0]), bakugan: String(r[1]).trim(), attribute: String(r[2] || '').trim(),
finish: String(r[3] || '').trim(), notes: String(r[4] || '').trim(), value: num(r[5]), season: seasonCol < 0 ? '' : String(r[seasonCol] || '').trim(), gPower: power?.numeric ?? null, gPowerText: power?.text ?? '', gPowerKind: power?.kind ?? 'unknown'
}); });
return {columns: ['row', 'num', 'bakugan', 'attribute', 'finish', 'notes', 'value', 'season', 'gPower', 'gPowerText', 'gPowerKind'], rows};
};
const desc = 'Reads the tab as one row per piece, skipping blank rows and turning "$1,234" into 1234.';
['priced', 'b1', 'bakutech'].forEach((id) => dash.loader(id, {description: desc, fn: load}));
dash.loader('support', {description: 'Reads the Support tab: one row per Trap, Battle Gear, Mobile Assault, BakuNano, Battle Suit or Mechtogan, turning "$12" into 12. A piece is diecast when its notes say so.',
fn: ({answer}) => {
const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
const t = (x) => String(x == null ? '' : x).trim(), num = (x) => { if (t(x) === '') return null; const n = Number(t(x).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : null; };
// Columns are found by their headers, so the tab can gain or lose a column without the page misreading it.
const head = (v[0] || []).map((h) => t(h).toLowerCase()), at = (name, fb) => { const i = head.findIndex((h) => h.startsWith(name)); return i < 0 ? fb : i; };
const C = {type: at('type', 2), season: at('season', 3), attribute: at('attribute', 4), accent: at('accent', 5), value: at('est', 6), notes: at('notes', 7), die: head.indexOf('diecast'),power:head.indexOf('g-power')};
const rows = v.slice(1).map((r, i) => [r, i + 2]).filter(([r]) => r && t(r[1])).map(([r, row]) => { const notes = t(r[C.notes]);const power=window.bkSchema.parseGPower(C.power<0?'':r[C.power]);
return {id: 'sup-' + row, row, num: num(r[0]), name: t(r[1]), type: t(r[C.type]), season: t(r[C.season]), attribute: t(r[C.attribute]), accent: t(r[C.accent]),
diecast: /\bdiecast\b/i.test(notes) || (C.die >= 0 && /^(true|yes|y|1|x)$/i.test(t(r[C.die]))), value: num(r[C.value]), notes,gPower:power?.numeric??null,gPowerText:power?.text??'',gPowerKind:power?.kind??'unknown'}; });
return {columns: ['id', 'row', 'num', 'name', 'type', 'season', 'attribute', 'accent', 'diecast', 'value', 'notes','gPower','gPowerText','gPowerKind'], rows};
}});

dash.calc('all', {title: 'Every piece', description: 'The B2, B1 and BakuTech tabs stacked, with a grouped attribute.',
inputs: ['priced', 'b1', 'bakutech'],
fn: (priced, b1, bakutech) => {
const six = [...window.bkSchema.attributes];
const SEASONS = window.bkSchema.seasons.filter((x) => x !== 'BakuTech');
const tag = (rows, tab) => rows.map((r) => ({...r, tab, id: tab + '-' + (r.num ?? r.bakugan),
season: tab === 'Priced' ? (SEASONS.includes(r.season) ? r.season : '') : tab === 'B1' ? 'Battle Brawlers' : tab === 'BakuTech' ? 'BakuTech' : '',
group: six.includes(r.attribute) ? r.attribute : 'Attribute-less'}));
const out = [...tag(priced, 'Priced'), ...tag(b1, 'B1'), ...tag(bakutech, 'BakuTech')];
// The most valuable piece in each attribute gives its base design to its whole mold, so every copy of a mold
// shares one design. If two attributes' top pieces share a mold, the more valuable one wins.
const base = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'Attribute-less'];
const moldOf = (r) => window.bkMold(r.bakugan);
const claims = base.map((g, i) => ({i, top: out.filter((r) => r.group === g && r.value != null).sort((a, b) => b.value - a.value)[0]})).filter((c) => c.top)
.sort((a, b) => b.top.value - a.top.value);
const byMold = new Map();
claims.forEach((c) => { if (!byMold.has(moldOf(c.top))) byMold.set(moldOf(c.top), c.i); });
out.forEach((r) => { if (byMold.has(moldOf(r))) r.variant = byMold.get(moldOf(r)); });
return out;
}});

dash.calc('summary', {title: 'Collection totals', description: 'Totals, average, median and how concentrated the value is.',
inputs: ['all'],
fn: (all) => {
const vals = all.map((r) => r.value).filter((v) => v != null).sort((a, b) => b - a);
const value = vals.reduce((s, v) => s + v, 0);
const top = all.filter((r) => r.value != null).sort((a, b) => b.value - a.value)[0] || {};
const low = all.filter((r) => r.value != null && r.value < 25);
const mid = vals.length ? (vals.length % 2 ? vals[(vals.length - 1) / 2] : (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2) : null;
return [{pieces: all.length, value, avg: vals.length ? value / vals.length : null, median: mid,
molds: new Set(all.map((r) => window.bkMold(r.bakugan))).size,
top10Share: value ? vals.slice(0, 10).reduce((s, v) => s + v, 0) / value : null,
topName: top.bakugan ? (top.attribute ? top.attribute + ' ' : '') + top.bakugan : null, topValue: top.value ?? null,
lowPieceShare: all.length ? low.length / all.length : null,
lowValueShare: value ? low.reduce((s, r) => s + r.value, 0) / value : null}];
}});

dash.calc('byAttribute', {title: 'Value by attribute', inputs: ['all'],
fn: (all) => {
const order = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'Attribute-less'];
const total = all.reduce((s, r) => s + (r.value || 0), 0);
return order.map((a) => { const rs = all.filter((r) => r.group === a); const value = rs.reduce((s, r) => s + (r.value || 0), 0);
return {attribute: a, pieces: rs.length, value, share: total ? value / total : 0}; }).filter((r) => r.pieces > 0).sort((a, b) => b.value - a.value);
}});

dash.calc('attrSeason', {title: 'Value by attribute and season', description: 'Each attribute split by the season its pieces debuted in; season is blank for BakuTech and unidentified pieces.', inputs: ['all'],
fn: (all) => {
const out = [];
d3.rollup(all, (rs) => ({pieces: rs.length, value: rs.reduce((s, r) => s + (r.value || 0), 0)}), (r) => r.group, (r) => r.season || '')
.forEach((m, attribute) => m.forEach((v, season) => out.push({attribute, season, ...v})));
return out;
}});

dash.calc('tiers', {title: 'Value bands', description: 'Pieces and value in each price band.', inputs: ['all'],
fn: (all) => {
const bands = [[0, 10, 'Under $10'], [10, 25, '$10–24'], [25, 50, '$25–49'], [50, 100, '$50–99'], [100, 200, '$100–199'], [200, Infinity, '$200+']];
const rs = all.filter((r) => r.value != null); const tv = rs.reduce((s, r) => s + r.value, 0);
return bands.map(([lo, hi, tier]) => { const b = rs.filter((r) => r.value >= lo && r.value < hi); const value = b.reduce((s, r) => s + r.value, 0);
return {tier, pieces: b.length, value, pieceShare: rs.length ? b.length / rs.length : 0, valueShare: tv ? value / tv : 0}; });
}});

dash.calc('tierList', {title: 'Tier list', description: 'Pieces and value in each letter tier: S $200+, A $100–199, B $50–99, C $25–49, D $10–24, F under $10.', inputs: ['all'],
fn: (all) => {
const tiers = [['S', 200, Infinity], ['A', 100, 200], ['B', 50, 100], ['C', 25, 50], ['D', 10, 25], ['F', 0, 10]];
const rs = all.filter((r) => r.value != null);
return tiers.map(([tier, lo, hi]) => { const b = rs.filter((r) => r.value >= lo && r.value < hi);
return {tier, pieces: b.length, value: b.reduce((s, r) => s + r.value, 0)}; });
}});

dash.calc('attrTop', {title: 'Top pieces per attribute', description: 'The five most valuable pieces in each of the six attributes.', inputs: ['all'],
fn: (all) => [...window.bkSchema.attributes].flatMap((a) => all.filter((r) => r.group === a && r.value != null)
.sort((x, y) => y.value - x.value || x.bakugan.localeCompare(y.bakugan)).slice(0, 5)
.map((r, i) => ({attribute: a, rank: i + 1, id: r.id, bakugan: r.bakugan, finish: r.finish, notes: r.notes, value: r.value})))});

dash.calc('bySeason', {title: 'Value by season', description: 'Pieces and value from each season of the show, by the season the mold debuted in (from the Seasons tab).', inputs: ['all'],
fn: (all) => {
const total = all.reduce((s, r) => s + (r.value || 0), 0);
return [...window.bkSchema.seasons].map((s, i) => {
const rs = all.filter((r) => r.season === s), value = rs.reduce((a, r) => a + (r.value || 0), 0);
const top = rs.filter((r) => r.value != null).sort((a, b) => b.value - a.value)[0] || {};
return {season: s, n: i + 1, pieces: rs.length, value, share: total ? value / total : 0, topId: top.id || '', topName: top.bakugan || '', topAttr: top.attribute || '', topValue: top.value ?? null};
});
}});

dash.calc('top', {title: 'Top 12 pieces', inputs: ['all'],
fn: (all) => all.filter((r) => r.value != null).sort((a, b) => b.value - a.value || a.bakugan.localeCompare(b.bakugan)).slice(0, 12)});

dash.calc('molds', {title: 'Most-collected molds', description: 'Copies of each mold across all tabs.', inputs: ['all'],
fn: (all) => {
const m = d3.group(all, (r) => window.bkMold(r.bakugan));
return [...m].map(([mold, rs]) => ({mold, copies: rs.length, value: rs.reduce((s, r) => s + (r.value || 0), 0), groups: rs.map((r) => r.group).join(','), ids: rs.map((r) => r.id).join('|')}))
.sort((a, b) => b.copies - a.copies || b.value - a.value).slice(0, 12);
}});
}
