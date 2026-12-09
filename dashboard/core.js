
{
const money = d3.format('$,.0f'), pct = d3.format('.0%'), int = d3.format(',');
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const {C, BASE7, kind, clear, ballBg, defs, ball, attrBall, attrIcon, attrUri, cssBall} = window.bkBallArt;
const openCard = (r, ev) => window.dispatchEvent(new CustomEvent('bk:open', {detail: {id: r.id, y: ev && ev.clientY != null ? ev.clientY : null}}));
window.bkOpen = openCard;
const jumpSel = document.getElementById('bk-jump');
if (jumpSel) jumpSel.addEventListener('change', () => {
const t = document.getElementById(jumpSel.value); jumpSel.value = '';
if (t) t.scrollIntoView({behavior: motion ? 'smooth' : 'auto', block: 'start'});
});

// One filter bar (search, attribute, season, and B1/B2, 32/36 or Arc 1/Arc 2 within a season), used by All Pieces and the Tier List.
const SIX = [...window.bkSchema.attributes];
let tierF = null; // the Prices filter bar, shared by the price chart and the tier list
const filterBar = (root, rerun) => {
const f = {attrs: new Set(), seasons: new Set(), size: '', sizes: {}};
if (!root) { f.pass = () => true; f.sig = () => ''; f.active = () => false; return f; }
const q = root.querySelector('.bk-tools input[type=search]');
// Typing waits for a short pause before redrawing, so each keystroke stays instant.
if (q) { let qt = 0; q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(rerun, 140); }); }
const chips = [...root.querySelectorAll('.bk-af[data-attr]')];
chips.forEach((b) => {
const g = b.dataset.attr === 'Other' ? 'Attribute-less' : b.dataset.attr;
if (g) b.style.setProperty('--c', C[g] || C.Other);
b.querySelectorAll('.bk-aico').forEach((i) => { i.style.background = ballBg(attrBall(g)); });
// Several attributes at once: each chip toggles; All clears them.
b.addEventListener('click', () => { const a = b.dataset.attr; if (!a) f.attrs.clear(); else if (f.attrs.has(a)) f.attrs.delete(a); else f.attrs.add(a);
chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.attr ? f.attrs.has(c.dataset.attr) : !f.attrs.size))); rerun(); });
});
const schips = [...root.querySelectorAll('.bk-af[data-season]')];
// B1 / B2 is a sub-filter of BB: it only appears while BB is selected. Tap a size again to show both.
const subs = [...root.querySelectorAll('.bk-sub')], zchips = [...root.querySelectorAll('.bk-af[data-size]')];
// Each size bar belongs to its season (B1/B2 to BB, 32mm/36mm+ to BT, Arc 1/Arc 2 to MS) and works alongside any other seasons picked.
zchips.forEach((b) => b.addEventListener('click', () => { const sn = b.closest('.bk-sub').dataset.for; f.sizes[sn] = f.sizes[sn] === b.dataset.size ? '' : b.dataset.size;
zchips.forEach((c) => c.setAttribute('aria-pressed', String(f.sizes[c.closest('.bk-sub').dataset.for] === c.dataset.size))); f.size = Object.values(f.sizes).filter(Boolean).join(','); rerun(); }));
schips.forEach((b) => b.addEventListener('click', () => {
const v = b.dataset.season; if (!v) f.seasons.clear(); else if (f.seasons.has(v)) f.seasons.delete(v); else f.seasons.add(v);
schips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.season ? f.seasons.has(c.dataset.season) : !f.seasons.size)));
// The size bars for BB (B1/B2) and BT (32mm/36mm+) slide in while their season is picked, whatever else is picked too.
subs.forEach((g) => { const on = f.seasons.has(g.dataset.for); g.classList.toggle('on', on); g.setAttribute('aria-hidden', String(!on)); g.querySelectorAll('button').forEach((x) => { x.tabIndex = on ? 0 : -1; });
if (!on && f.sizes[g.dataset.for]) { f.sizes[g.dataset.for] = ''; g.querySelectorAll('.bk-af').forEach((c) => c.setAttribute('aria-pressed', 'false')); } });
f.size = Object.values(f.sizes).filter(Boolean).join(',');
rerun();
}));
f.query = () => (q ? q.value : '').toLowerCase().trim();
f.pass = (r) => {
const qq = f.query();
return (!f.attrs.size || [...f.attrs].some((a) => (a === 'Other' ? !SIX.includes(r.group) : r.group === a))) && (!f.seasons.size || f.seasons.has(r.season))
&& (() => { const z = f.sizes[r.season]; return !z || window.bkSub(r) === z; })()
&& (!qq || [r.bakugan, r.finish, r.notes, r.attribute, r.season].join(' ').toLowerCase().includes(qq));
};
f.sig = () => [[...f.attrs].sort().join(','), [...f.seasons].sort().join(','), f.size, f.query()].join('|');
f.active = () => !!(f.attrs.size || f.seasons.size || f.size || f.query());
f.reset = () => { if (q) q.value = ''; root.querySelectorAll('.bk-af[data-attr=""],.bk-af[data-season=""]').forEach((b) => b.click()); rerun(); };
return f;
};
// One filter bar for the whole Pieces section, made up front so it works whichever view is showing.
// The shelf (under Top Pieces > Overall) has its own filter bar.
const shelfF = filterBar(document.querySelector('#attribute-champions .bk-tpv[data-cv=shelf]'), () => { dash.draw('shelf'); });
tierF = filterBar(document.getElementById('all-pieces'), () => { ['tierlist', 'swarm', 'shelf', 'shelfNote', 'table'].forEach((n) => dash.draw(n)); });
// Export: the Inventory, as filtered, downloads as a CSV that opens in Excel or Sheets.
{
const btn = document.getElementById('bk-export');
const cell = (v) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
if (btn) btn.addEventListener('click', async () => {
const all = dash.data('all'); if (!all || !all.data) return;
const rows = tierF && tierF.active() ? all.data.filter(tierF.pass) : all.data;
const head = ['Tab', '#', 'Bakugan', 'Attribute', 'Season', 'Finish', 'Notes', 'Value (USD)'];
const body = rows.map((r) => [r.tab, r.num, r.bakugan, r.attribute, r.season, r.finish, r.notes, r.value].map(cell).join(','));
const total = rows.reduce((s, r) => s + (r.value || 0), 0);
const csv = '\ufeff' + [head.join(','), ...body, ['', '', 'Total', '', '', '', '', total].join(',')].join('\r\n');
const d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const name = 'bakugan-collection' + (tierF && tierF.active() ? '-filtered' : '') + '-' + stamp + '.csv';
const blob = new Blob([csv], {type: 'text/csv'});
btn.classList.add('busy');
try {
const dl = await runtime.use('downloads');
if (dl) await dl.save({filename: name, data: blob});
else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
} catch (e) {} finally { btn.classList.remove('busy'); }
});
}


const one = (name, src, field, fmt, count) => dash.draw(name, {
mount: () => ({p: false}),
update: (el, st) => {
const d = dash.data(src);
if (d.status === 'loading') return;
el.classList.remove('dash-skeleton');
const v = d.status === 'ok' && d.data && d.data[0] ? d.data[0][field] : null;
d3.select(el).interrupt();
if (v == null) { el.textContent = '—'; return; }
if (false) {
st.p = true;
d3.select(el).transition().duration(1600).ease(d3.easeCubicOut)
.tween('text', () => { const i = d3.interpolateNumber(0, v); return (t) => { el.textContent = fmt(i(t)); }; })
.on('end interrupt', () => { el.textContent = fmt(v); });
} else { st.p = true; el.textContent = fmt(v); }
}
});
// Value in the header: the Bakugan plus any support pieces.
dash.draw('kValue', (el) => {
const d = dash.data('summary'); if (d.status === 'loading') return; el.classList.remove('dash-skeleton');
const v = d.status === 'ok' && d.data && d.data[0] ? d.data[0].value : null, s = dash.data('support');
const sv = s.status === 'ok' && Array.isArray(s.data) ? d3.sum(s.data, (r) => r.value || 0) : 0;
el.textContent = v == null ? '—' : money(v + sv);
});
one('sPieces', 'summary', 'pieces', int); one('sValue', 'summary', 'value', money); one('sTop10', 'summary', 'top10Share', pct);
one('sTopName', 'summary', 'topName', String); one('kPieces', 'summary', 'pieces', int, true);
one('kMolds', 'summary', 'molds', int); one('kAvg', 'summary', 'avg', money, true); one('kMedian', 'summary', 'median', money);
one('kTopValue', 'summary', 'topValue', money, true); one('kTopName', 'summary', 'topName', String);
one('lowPieces', 'summary', 'lowPieceShare', pct); one('lowValue', 'summary', 'lowValueShare', pct);

const failed = (el, d, msg) => { if (d.status === 'error') { el.textContent = msg; return true; } if (d.status !== 'ok') { if (!el.childElementCount) el.textContent = '—'; return true; } return false; };
const tipFor = (el) => { const t = document.createElement('div'); t.className = 'bk-tip'; t.hidden = true; el.append(t); return t; };
const tipFill = (tip, r) => {
if (tip._r === r) { tip.hidden = false; return; } tip._r = r; tip.replaceChildren();
const a = document.createElement('div'); a.style.fontWeight = '600'; a.textContent = r.bakugan;
const b = document.createElement('div'); b.className = 't2'; b.textContent = [r.attribute, r.finish, r.notes].filter(Boolean).join(' · ') || 'Standard';
const c = document.createElement('div'); c.textContent = (r.value == null ? 'No value' : money(r.value)) + (r.tab === 'Priced' ? '' : ' · ' + r.tab);
tip.append(a, b, c); tip.hidden = false;
};
const tipMove = (el, tip, x, y, w) => { tip.style.left = Math.max(0, Math.min(x + 14, w - 240)) + 'px'; tip.style.top = Math.max(0, y - 74) + 'px'; };
const showTip = (el, tip, r, x, y) => {
tip.replaceChildren();
const a = document.createElement('div'); a.style.fontWeight = '600'; a.textContent = r.bakugan;
const b = document.createElement('div'); b.className = 't2'; b.textContent = [r.attribute, r.finish, r.notes].filter(Boolean).join(' · ') || 'Standard';
const c = document.createElement('div'); c.textContent = (r.value == null ? 'No value' : money(r.value)) + (r.tab === 'Priced' ? '' : ' · ' + r.tab);
tip.append(a, b, c); tip.hidden = false;
tip.style.left = Math.max(0, Math.min(x + 14, el.clientWidth - 240)) + 'px'; tip.style.top = Math.max(0, y - 74) + 'px';
};
const grow = (el, st) => {
const bars = el.querySelectorAll('.bk-bar>i');
if (motion && !st.p) { st.p = true; bars.forEach((b) => { b.style.width = '0%'; }); requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((b, i) => { b.style.transitionDelay = Math.min(i * 20, 200) + 'ms'; b.style.width = b.dataset.w; }))); }
else { st.p = true; bars.forEach((b) => { b.style.transition = 'none'; b.style.width = b.dataset.w; }); }
};

// Display Case: every piece as a ball, packed into round clusters that sit together in one round arrangement.
// Group by attribute, season, mold or price tier; click to zoom into a cluster; All Pieces filters dim non-matches.
// Balls and clusters are plain HTML moved with CSS transforms, so regrouping and zooming run on the GPU.
dash.draw('field', {
mount: (el) => {
const st = {mode: 'attr', zoom: null, ac: new AbortController(), k: 1, balls: new Map()};
const sec = el.closest('section') || document;
st.btns = [...sec.querySelectorAll('.bk-fmode button[data-mode]')];
st.back = sec.querySelector('.bk-fback');
st.btns.forEach((b) => b.addEventListener('click', () => {
if (st.mode === b.dataset.mode) return;
st.mode = b.dataset.mode; st.regroup = true;
sec.querySelectorAll('.bk-dv').forEach((v) => { const on = v.dataset.v === st.mode; v.classList.toggle('on', on); v.setAttribute('aria-hidden', String(!on)); });
st.btns.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
if (st.zoom && st.zoomTo) st.zoomTo(null);
dash.draw('field');
}, {signal: st.ac.signal}));
if (st.back) st.back.addEventListener('click', () => st.zoomTo && st.zoomTo(null), {signal: st.ac.signal});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.zoom && st.zoomTo) st.zoomTo(null); }, {signal: st.ac.signal});
// The attribute panel beside the case: hovering an attribute spotlights its cluster, clicking zooms into it.
window.addEventListener('bk:soft', () => { if (st.paint) st.paint(); }, {signal: st.ac.signal});
window.addEventListener('bk:attrhl', (e) => { if (!st.paint) return; st.hover = e.detail || null; st.paint(); }, {signal: st.ac.signal});
window.addEventListener('bk:attrzoom', (e) => { if (!st.zoomTo) return; st.zoomTo(st.zoom === e.detail ? null : e.detail); }, {signal: st.ac.signal});
return st;
},
update: (el, st) => {
const d = dash.data('all');
if (failed(el, d, 'The pieces could not load.')) return;
// Nothing changed (same width, grouping and pieces): keep the layout as it is rather than working it out again.
const fkey = JSON.stringify([el.parentElement.clientWidth, st.mode, d.data.map((r) => [r.id, r.bakugan, r.attribute, r.group, r.tab, r.season, r.finish, r.notes, r.value])]);
if (!el.parentElement.clientWidth || (st.fkey === fkey && !st.regroup && el.childElementCount)) return;
st.fkey = fkey;
// Wide screens: the round case on the left, a list of the groups beside it, so the card's width isn't wasted.
// The case is a square sized to the round arrangement; on wide screens the group list sits right beside it
// and the pair is centred, so there are no empty bands on either side.
// Room left beside the attribute panel (or the full width once the panel drops below on smaller screens).
const host = el.parentElement, hcs = getComputedStyle(host), two = hcs.gridTemplateColumns.trim().split(/\s+/).length > 1;
const panel = host.querySelector('.bk-dside');
const avail = two ? Math.max(320, Math.min(1100, host.clientWidth - parseFloat(hcs.paddingRight || 0) - parseFloat(hcs.paddingLeft || 0) - (panel ? panel.offsetWidth : 320) - (parseFloat(hcs.columnGap) || 0))) : (host.clientWidth || 600);
const side = false, narrow = avail < 560;
let W = avail, H = Math.round(narrow ? Math.max(300, avail) : Math.min(avail, 700));
const legend = el.closest('section').querySelector('.bk-legend');
if (legend) legend.hidden = true;
const pieces = d.data;

// Layouts are remembered per grouping and size, so flipping between Attribute, Season, Price and Mold reuses them.
let groups, L; const lkey = st.fkey + '|' + avail + '|' + (panel ? panel.offsetHeight : 0) + '|' + two; st.lay = st.lay || new Map();
const hit = st.lay.get(lkey);
if (hit) { groups = hit.groups; L = hit.L; W = hit.W; H = hit.H; el.style.width = two ? W + 'px' : ''; } else {
// ---- grouping ----
const tierOf = (v) => (v == null ? 'F' : v >= 200 ? 'S' : v >= 100 ? 'A' : v >= 50 ? 'B' : v >= 25 ? 'C' : v >= 10 ? 'D' : 'F');
const seasonOf = (r) => (r.tab === 'BakuTech' ? 'BakuTech' : r.season || '');
let defsG;
if (st.mode === 'season') defsG = SEAS.map((s) => ({key: s || 'other', label: s || 'Other', color: SEASON_C[s] || '#8b96ab', test: (r) => seasonOf(r) === s, subs: SUBS[s]}));
else if (st.mode === 'price') defsG = ['S', 'A', 'B', 'C', 'D', 'F'].map((t) => ({key: t, label: t + ' · ' + TL[t][1], color: TL[t][0], test: (r) => tierOf(r.value) === t}));
else if (st.mode === 'mold') {
const cnt = d3.rollup(pieces, (v) => v.length, (r) => window.bkMold(r.bakugan));
const big = [...cnt].filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m]) => m);
const bigSet = new Set(big);
defsG = big.map((m) => { const top = pieces.filter((r) => window.bkMold(r.bakugan) === m).sort((a, b) => (b.value || 0) - (a.value || 0))[0];
return {key: 'm:' + m, label: m, color: C[top.group] || C.Other, test: (r) => window.bkMold(r.bakugan) === m}; });
defsG.push({key: 'm:~other', label: 'Other molds', color: '#8b96ab', test: (r) => !bigSet.has(window.bkMold(r.bakugan))});
} else defsG = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'Attribute-less'].map((g) => ({key: g, label: g, color: C[g] || C.Other, test: (r) => r.group === g}));
groups = defsG.map((g) => ({...g, items: pieces.filter(g.test)})).filter((g) => g.items.length);

// ---- layout: pack each cluster round, then pack the clusters round too (room under each for its label) ----
const wt = (r) => Math.pow(Math.max(r.value || 0, 3), .85);
const packItems = (items) => {
// Biggest balls first: front-chain packing then grows outward evenly, so each cluster fills a round outline.
const ns = items.slice().sort((a, b) => wt(b) - wt(a) || String(a.id).localeCompare(String(b.id))).map((r) => ({piece: r, r: Math.sqrt(wt(r)) + .45}));
d3.packSiblings(ns);
const enc = d3.packEnclose(ns);
ns.forEach((n) => { n.x -= enc.x; n.y -= enc.y; n.r -= .45; });
return {ns, r: enc.r};
};
groups.forEach((g) => {
g.total = d3.sum(g.items, (r) => r.value || 0); g.subPos = null;
// A season with sizes (B1 / B2, 32mm / 36mm): each size packs into its own lump, and the lumps pack into the cluster.
const parts = g.subs ? g.subs.map((sb) => ({sb, items: g.items.filter(sb.test)})).filter((p) => p.items.length) : [];
if (g.subs) { const rest = g.items.filter((r) => !g.subs.some((sb) => sb.test(r))); if (rest.length) parts.push({sb: {label: 'Other'}, items: rest}); }
if (parts.length > 1) {
// Still one round cluster like the others, but each size gathers on its own side: pack as usual, then trade places
// between similar-sized balls until each size sits on its side.
const pk = packItems(g.items), side = new Map(); parts.forEach((p, i) => p.items.forEach((r) => side.set(r, i)));
// Swap pairs of similar-sized balls whenever the earlier size sits to the right of the later one.
const ns = pk.ns;
for (let pass = 0; pass < 6; pass++) {
let moved = false;
for (let i = 0; i < ns.length; i++) for (let j = 0; j < ns.length; j++) {
const a = ns[i], b = ns[j];
if (side.get(a.piece) >= side.get(b.piece) || a.x <= b.x || Math.min(a.r, b.r) / Math.max(a.r, b.r) < .8) continue;
[a.piece, b.piece] = [b.piece, a.piece]; [a.r, b.r] = [b.r, a.r]; moved = true;
}
if (!moved) break;
}
// Swapped balls differ a little in size: settle them back into a tight round pack (a soft pull to the middle closes
// any gaps), with a faint pull to each size's side so the split holds.
const R0 = pk.r, m2 = parts.length, sx = (i) => (i / (m2 - 1) - .5) * 2 * R0 * .3;
pk.ns.forEach((n) => { n.si = side.get(n.piece); });
const sim = d3.forceSimulation(pk.ns).alphaDecay(.04).force('c', d3.forceCollide((n) => n.r + .45).iterations(3))
.force('x', d3.forceX(0).strength(.02)).force('y', d3.forceY(0).strength(.02)).force('s', d3.forceX((n) => sx(n.si)).strength(.008)).velocityDecay(.5).stop();
for (let i = 0; i < 130; i++) sim.tick();
const enc = d3.packEnclose(pk.ns.map((n) => ({x: n.x, y: n.y, r: n.r + .3})));
pk.ns.forEach((n) => { n.x -= enc.x; n.y -= enc.y; delete n.vx; delete n.vy; delete n.index; });
g.nodes = pk.ns; g.R = enc.r + 1;
return;
}
const pk = packItems(g.items); g.nodes = pk.ns; g.R = pk.r + 1;
});
const avgR = d3.mean(groups, (g) => g.R) || 10;
const showLabel = (g) => st.mode !== 'mold' || g.R >= avgR * .9;
// Tight packing (like the original) so the whole case reads as one round shape; labels sit inside each cluster's top.
const outer = groups.map((g) => ({g, r: g.R + avgR * .06})).sort((a, b) => b.r - a.r);
d3.packSiblings(outer);
// Wide screens: match the chart panel's height, so the clusters spread sideways (an oval, not a tall circle).
const Htgt = two ? Math.round(Math.min(780, Math.max(520, panel ? panel.offsetHeight : 680))) : 0;
if (two && outer.length > 2) {
// Squash the round pack toward the box's shape: a stronger pull to the middle line than to the centre, tuned until the outline's width:height matches.
const A = (avail - 4) / (Htgt - 24), start = outer.map((o) => [o.x, o.y]);
const shape = (k) => {
outer.forEach((o, i) => { o.x = start[i][0]; o.y = start[i][1]; o.vx = o.vy = 0; });
const sim = d3.forceSimulation(outer).alphaDecay(.035).force('x', d3.forceX(0).strength(.04)).force('y', d3.forceY(0).strength(.04 * k)).force('c', d3.forceCollide((o) => o.r).iterations(4)).stop();
for (let i = 0; i < 170; i++) sim.tick();
return (d3.max(outer, (o) => o.x + o.r) - d3.min(outer, (o) => o.x - o.r)) / (d3.max(outer, (o) => o.y + o.r) - d3.min(outer, (o) => o.y - o.r));
};
let lo = 0, hi = 4, best = null;
for (let it = 0; it < 7; it++) { const m = (lo + hi) / 2, a = shape(Math.exp(m)); if (!best || Math.abs(a - A) < best.d) best = {d: Math.abs(a - A), m, pos: outer.map((o) => [o.x, o.y])}; if (a < A) lo = m; else hi = m; }
outer.forEach((o, i) => { o.x = best.pos[i][0]; o.y = best.pos[i][1]; });
}
const encO = d3.packEnclose(outer);
// Fit the clusters' actual outline (not their enclosing circle), then size the case to it: no empty bands around it.
const bx0 = d3.min(outer, (o) => o.x - o.g.R), bx1 = d3.max(outer, (o) => o.x + o.g.R), by0 = d3.min(outer, (o) => o.y - o.r), by1 = d3.max(outer, (o) => o.y + o.r);
// The case keeps one size whatever the grouping, so the panel beside it never shifts; the clusters fit inside it.
W = avail; H = two ? Htgt : narrow ? Math.round(avail * 1.05) : Math.min(1020, Math.max(560, Math.round(avail * 1.2)));
const s = Math.min((W - (two ? 2 : 24)) / (bx1 - bx0), (H - 24) / (by1 - by0));
el.style.width = two ? W + 'px' : '';
encO.x = (bx0 + bx1) / 2; encO.y = (by0 + by1) / 2;
L = [];
outer.forEach((o) => {
const g = o.g; g.cx = W / 2 + (o.x - encO.x) * s; g.cy = H / 2 + (o.y - encO.y) * s - 0; g.rr = g.R * s; g.lab = showLabel(g);
g.nodes.forEach((q) => L.push({id: q.piece.id, r: q.piece, g, x: g.cx + q.x * s, y: g.cy + q.y * s, rad: Math.max(3.4, q.r * s)}));
});
st.lay.set(lkey, {groups, L, W, H}); if (st.lay.size > 12) st.lay.delete(st.lay.keys().next().value); }
st.groups = groups;

// ---- stage ----
let stage = el.querySelector('.bk-fz');
if (!stage) {
el.replaceChildren();
const box = document.createElement('div'); box.className = 'bk-fbox';
stage = document.createElement('div'); stage.className = 'bk-fz';
box.append(stage); el.append(box);
const gl = document.createElement('div'); gl.className = 'bk-fgs';
const bl = document.createElement('div'); bl.className = 'bk-fbs';
const nl = document.createElement('div'); nl.className = 'bk-fns';
const ll = document.createElement('div'); ll.className = 'bk-fls';
stage.append(gl, bl, ll); box.append(nl); st.lEls = new Map(); st.tip = tipFor(el); st.balls = new Map(); st.gEls = new Map(); st.k = 1; st.zoom = null;
if (motion && !st.p) stage.classList.add('bk-fadein');
stage.addEventListener('click', (e) => { if (e.target === stage || e.target.classList.contains('bk-fgs') || e.target.classList.contains('bk-fbs')) { if (st.zoom) st.zoomTo(null); } });
}
stage.style.width = W + 'px'; stage.style.height = H + 'px';
const box = el.querySelector('.bk-fbox');
box.style.width = W + 'px'; box.style.height = H + 'px'; el.classList.toggle('has-side', side);
const gl = stage.querySelector('.bk-fgs'), bl = stage.querySelector('.bk-fbs'), nl = box.querySelector('.bk-fns'), tip = st.tip;
const moving = st.regroup && motion && st.p; st.regroup = false;
stage.classList.toggle('moving', moving);
if (moving) { clearTimeout(st.mt); st.mt = setTimeout(() => stage.classList.remove('moving'), 1200); }

// clusters: a dashed ring plus a label underneath
const seenG = new Set();
groups.forEach((g) => {
seenG.add(g.key);
let e = st.gEls.get(g.key);
if (!e) {
e = document.createElement('div'); e.className = 'bk-fg';
const ring = document.createElement('i');
e.append(ring); gl.append(e); st.gEls.set(g.key, e);
e.addEventListener('click', (ev) => { ev.stopPropagation(); st.zoomTo(st.zoom === g.key ? null : g.key); });
e.style.setProperty('--x', g.cx + 'px'); e.style.setProperty('--y', g.cy + 'px'); e.style.setProperty('--d', (2 * g.rr) + 'px');
if (moving) e.classList.add('enter');
}
e.style.setProperty('--c', g.color);
e.style.setProperty('--x', g.cx + 'px'); e.style.setProperty('--y', g.cy + 'px'); e.style.setProperty('--d', (2 * g.rr) + 'px');
let lab = st.lEls.get(g.key);
if (!lab) { lab = document.createElement('div'); lab.className = 'bk-fl enter'; lab.append(document.createElement('b'), document.createElement('small')); stage.querySelector('.bk-fls').append(lab); st.lEls.set(g.key, lab); const L0 = lab; requestAnimationFrame(() => requestAnimationFrame(() => L0.classList.remove('enter'))); }
lab.style.setProperty('--c', g.color); lab.style.setProperty('--x', g.cx + 'px'); lab.style.setProperty('--y', (g.cy - g.rr) + 'px');
lab.querySelector('b').textContent = g.label; lab.querySelector('small').textContent = money(g.total) + ' · ' + g.items.length;
lab.classList.toggle('nolab', !g.lab);

if (e.classList.contains('enter')) requestAnimationFrame(() => requestAnimationFrame(() => e.classList.remove('enter')));
});
st.gEls.forEach((e, k) => { if (!seenG.has(k)) { e.classList.add('leave'); st.gEls.delete(k); setTimeout(() => e.remove(), 500); } });
st.lEls.forEach((e, k) => { if (!seenG.has(k)) { e.classList.add('leave'); st.lEls.delete(k); setTimeout(() => e.remove(), 500); } });

// balls
const seen = new Set();
L.forEach((n) => {
seen.add(n.id);
let b = st.balls.get(n.id);
if (!b) {
b = document.createElement('i'); b.className = 'bk-fb'; bl.append(b); st.balls.set(n.id, b);
b.style.setProperty('--dl', (Math.random() * 160).toFixed(0) + 'ms');
}
const bg = ballBg(n.r);
if (b.__bg !== bg) { b.style.background = bg; b.__bg = bg; }
b.__n = n;
b.style.setProperty('--x', n.x + 'px'); b.style.setProperty('--y', n.y + 'px'); b.style.setProperty('--s', (n.rad / 50).toFixed(4));
b.style.setProperty('--sh', (n.rad / 50 * Math.min(2.2, 1 + 12 / Math.max(n.rad, 4))).toFixed(4));
});
st.balls.forEach((b, id) => { if (!seen.has(id)) { b.remove(); st.balls.delete(id); } });

// ---- dimming ----
st.paint = () => {
const soft = window.bkSoftTest ? window.bkSoftTest(st.mode) : null;
const focus = st.zoom || st.hover;
st.balls.forEach((b) => { const n = b.__n; b.classList.toggle('dim', !!(focus && n.g.key !== focus)); b.classList.toggle('soft', !!(soft && !soft(n.r))); });
st.gEls.forEach((e, k) => e.classList.toggle('dim', !!(focus && k.split('|')[0] !== focus)));
st.lEls.forEach((e, k) => e.classList.toggle('dim', !!(focus && k.split('|')[0] !== focus)));
};
st.paint();

// ---- zoom: one CSS transform on the whole stage ----
st.zoomTo = (key) => {
const g = key ? groups.find((x) => x.key === key) : null;
st.zoom = g ? g.key : null;
const k = g ? Math.min(6, Math.min(W, H) / (2 * g.rr * 1.08)) : 1; st.k = k; st.k0 = k;
st.tx = g ? W / 2 - g.cx * k : 0; st.ty = g ? H / 2 - g.cy * k : 0;
if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; } st.ck = k; st.cx = st.tx; st.cy = st.ty;
stage.classList.remove('wheeling');
stage.style.transform = g ? `translate(${st.tx.toFixed(1)}px,${st.ty.toFixed(1)}px) scale(${k.toFixed(4)})` : '';
if (motion) { nl.classList.add('wait'); clearTimeout(st.nlT); st.nlT = setTimeout(() => nl.classList.remove('wait'), 600); }
stage.classList.toggle('zoomed', !!g); el.classList.toggle('zoomed', !!g);
if (st.back) st.back.hidden = !g;
// One name per ball in the cluster; which ones show is worked out by placeNames.
nl.replaceChildren(); st.names = [];
if (g) L.filter((n) => n.g === g).sort((p, q) => (q.r.value || 0) - (p.r.value || 0)).forEach((n) => {
const t = document.createElement('span'); t.className = 'bk-fn'; t.textContent = n.r.bakugan;
t.style.setProperty('--x', n.x + 'px'); t.style.setProperty('--y', (n.y + n.rad * .55) + 'px');
nl.append(t); st.names.push({n, t, w: 0});
});
placeNames();
st.paint();
};
// Names show only where they fit on screen: the most valuable pieces are placed first, a name is skipped if it
// would run into one already placed or is much wider than its ball, and names fade in as you zoom in and make room.
const FS = 11, measure = (() => { const c = document.createElement('canvas').getContext('2d'); return (t) => { c.font = `600 ${FS}px ${getComputedStyle(el).fontFamily}`; return c.measureText(t).width + 8; }; })();
// Names sit in their own unscaled layer over the zoomed balls, placed in screen pixels at a fixed size, so the text
// is always drawn sharp instead of being a tiny label blown up with the zoom.
const placeNames = () => {
if (!st.names || !st.names.length) return;
const k = st.ck || st.k, ox = st.zoom ? st.cx : 0, oy = st.zoom ? st.cy : 0, boxes = [];
st.names.forEach((o) => {
if (!o.w) o.w = measure(o.t.textContent);
const d = 2 * o.n.rad * k, cx = o.n.x * k + ox, cy = (o.n.y + o.n.rad * .55) * k + oy, h = FS + 5;
const r = {l: cx - o.w / 2, r: cx + o.w / 2, t: cy, b: cy + h};
const inside = r.l >= 0 && r.r <= W && r.t >= 0 && r.b <= H;
const ok = inside && d >= 22 && o.w <= d * 1.5 && !boxes.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t);
if (ok) boxes.push(r);
o.t.style.setProperty('--x', cx.toFixed(1) + 'px'); o.t.style.setProperty('--y', cy.toFixed(1) + 'px');
o.t.classList.toggle('on', ok);
});
};
// Scroll (or pinch) to zoom in and out of an open cluster, around the pointer. Zooming out past the cluster closes it.
// The wheel moves a target; each frame the view eases a share of the way there, so zooming glides instead of stepping.
const show = () => { stage.style.transform = `translate(${st.cx.toFixed(2)}px,${st.cy.toFixed(2)}px) scale(${st.ck.toFixed(5)})`; };
const glide = () => {
st.raf = 0; if (!st.zoom) return;
const e = .22; st.ck += (st.k - st.ck) * e; st.cx += (st.tx - st.cx) * e; st.cy += (st.ty - st.cy) * e;
const done = Math.abs(st.k - st.ck) < st.k * .0005 && Math.abs(st.tx - st.cx) < .3 && Math.abs(st.ty - st.cy) < .3;
if (done) { st.ck = st.k; st.cx = st.tx; st.cy = st.ty; }
show(); placeNames();
if (!done) st.raf = requestAnimationFrame(glide); else stage.classList.remove('wheeling');
};
st.onWheel = (ev) => {
if (!st.zoom) return;
ev.preventDefault();
const bb = el.querySelector('.bk-fbox').getBoundingClientRect(), sx = ev.clientX - bb.left, sy = ev.clientY - bb.top;
const dy = Math.max(-150, Math.min(150, ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1)));
const k0 = st.k0 || 1, k = st.k, nk = Math.min(k0 * 5, k * Math.exp(-dy * (ev.ctrlKey ? .01 : .0018)));
if (nk < k0 * .82 || (k <= k0 * 1.001 && dy > 0)) { if (!st.closing) { st.closing = true; st.zoomTo(null); setTimeout(() => { st.closing = false; }, 400); } return; }
if (!stage.classList.contains('wheeling')) { st.ck = st.k; st.cx = st.tx; st.cy = st.ty; stage.classList.add('wheeling'); }
const kk = Math.max(k0, nk), wx = (sx - st.tx) / k, wy = (sy - st.ty) / k;
st.k = kk; st.tx = sx - wx * kk; st.ty = sy - wy * kk;
if (!st.raf) st.raf = requestAnimationFrame(glide);
};
if (st.wheelSig !== st.ac.signal) { st.wheelSig = st.ac.signal; el.addEventListener('wheel', (ev) => st.onWheel && st.onWheel(ev), {passive: false, signal: st.ac.signal}); }
if (st.zoom && !groups.some((g) => g.key === st.zoom)) st.zoom = null;
if (st.zoom) st.zoomTo(st.zoom);

// ---- pointer (one set of listeners on the ball layer) ----
if (!bl.__wired) {
bl.__wired = true;
let cur = null, box = null, raf = 0, last = null;
const place = () => { raf = 0; if (!last || !cur) return; tipMove(el, tip, last[0] - box.left, last[1] - box.top, box.width); };
bl.addEventListener('pointerover', (ev) => {
const b = ev.target.closest('.bk-fb'); if (!b || ev.pointerType === 'touch') return;
if (cur && cur !== b) cur.classList.remove('hot');
cur = b; b.classList.add('hot'); box = el.getBoundingClientRect(); last = [ev.clientX, ev.clientY];
tipFill(tip, b.__n.r); place();
});
bl.addEventListener('pointermove', (ev) => { last = [ev.clientX, ev.clientY]; if (cur && !raf) raf = requestAnimationFrame(place); });
bl.addEventListener('pointerout', (ev) => { const b = ev.target.closest('.bk-fb'); if (!b || b !== cur || (ev.relatedTarget && b.contains(ev.relatedTarget))) return; b.classList.remove('hot'); cur = null; tip.hidden = true; });
bl.addEventListener('click', (ev) => {
const b = ev.target.closest('.bk-fb'); if (!b) return; ev.stopPropagation();
const n = b.__n; tip.hidden = true; if (cur) { cur.classList.remove('hot'); cur = null; }
// First click zooms into the ball's cluster; once zoomed, a click opens the piece's card.
if (st.zoom === n.g.key || st.groups.length === 1) openCard(n.r, ev); else st.zoomTo(n.g.key);
});
}
st.p = true;
},
unmount: (el, st) => { if (st && st.ac) st.ac.abort(); }
});

// Price Spread: every piece as a ball on a log price axis, split into price bands.
// Under each band: its name, the value it holds, and how many pieces are in it.

// Charts far below the screen get their first drawing done when the browser is idle, so opening the page isn't one
// long freeze. Returns true when this draw should wait.
window.bkLater = (el, st, name) => {
if (st.p || st.idleGo) return false;
// Only the Breakdown at the top of the page draws straight away; the rest waits for the first idle moment.
const sec = el.closest('section'); if (!sec || sec.id === 'display-case') return false;
if (!st.idleSet) {
st.idleSet = true;
const go = () => { if (st.idleGo) return; st.idleGo = true; if (st.observer) st.observer.disconnect(); if (el.isConnected) dash.draw(name); };
const schedule = () => { if (window.requestIdleCallback) requestIdleCallback(go, {timeout: 1200}); else setTimeout(go, 0); };
if (window.IntersectionObserver) {
st.observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { st.observer.disconnect(); schedule(); } }, {rootMargin: '500px'});
st.observer.observe(sec);
} else schedule();
}
return true;
};
dash.draw('swarm', {
mount: () => ({p: false, pos: new Map()}),
update: (el, st) => {
if (window.bkLater(el, st, 'swarm')) return;
const d = dash.data('all'), sm = dash.data('summary'), tb = dash.data('tiers');
if (failed(el, d, 'The prices could not load.')) return;
const all = d.data.filter((r) => r.value != null && r.value > 0);
if (!all.length) { el.textContent = '—'; return; }
// Follows the search and filters at the top of Prices.
const f = tierF, act = !!(f && f.active()), sig = act ? f.sig() : '';
const rows = act ? all.filter(f.pass) : all;
// Hidden (the Support side is showing): nothing to lay out; it is redrawn at its real width when it comes back.
if (!el.clientWidth && st.dataKey) return;
const W = el.clientWidth || 600, narrow = W < 560;
const dataKey = W + '|' + all.map((r) => r.id + ':' + r.value).join(',');
if (st.dataKey === dataKey && st.sig === sig && el.childElementCount) return;
const sameData = st.dataKey === dataKey, refilter = sameData && st.sig !== sig;
st.dataKey = dataKey; st.sig = sig;
const TC = ['#b197fc', '#74c0fc', '#8ce99a', '#ffd43b', '#ffa94d', '#ff6b6b'], TK = ['F', 'D', 'C', 'B', 'A', 'S'];
const BANDS = [[0, 10, 'Under $10'], [10, 25, '$10–24'], [25, 50, '$25–49'], [50, 100, '$50–99'], [100, 200, '$100–199'], [200, Infinity, '$200+']];
// Band totals: the published tier figures when unfiltered, otherwise summed from the matching pieces.
const bandStat = (i) => {
const [lo, hi] = BANDS[i], rs = rows.filter((r) => r.value >= lo && r.value < hi);
const t = !act && tb.status === 'ok' ? tb.data[i] : null;
return {rs, t, value: t ? t.value : d3.sum(rs, (r) => r.value), pieces: t ? t.pieces : rs.length};
};
// Each band's share of the value on show, as a whole percent.
const share = (v) => { const tot = d3.sum(BANDS, (_, j) => bandStat(j).value); return tot ? Math.round(v / tot * 100) + '%' : ''; };
const setNum = (node, text, t, field) => {
node.textContent = text;
if (t) Object.assign(node.dataset, {source: 'tiers', field, where: 'tier=' + encodeURIComponent(t.tier)});
else { delete node.dataset.source; delete node.dataset.field; delete node.dataset.where; }
};
const fadeIn = motion && !st.p;

// ---- phones: one strip per price band ----
if (narrow) {
st.mode = 'strip'; st.svg = null;
const med = act ? d3.median(rows, (r) => r.value) : sm.status === 'ok' && sm.data[0] ? sm.data[0].median : null;
const wrap = document.createElement('div'); wrap.className = 'bk-strips' + (fadeIn ? ' bk-fadein' : refilter && motion ? ' bk-refade' : '');
BANDS.map((b, i) => i).reverse().forEach((i) => {
const [lo, hi, name] = BANDS[i], s = bandStat(i);
const rs = s.rs.slice().sort((x, y) => y.value - x.value || x.bakugan.localeCompare(y.bakugan));
const band = document.createElement('div'); band.className = 'bk-band' + (rs.length ? '' : ' empty');
const head = document.createElement('div'); head.className = 'h';
const n = document.createElement('span'); n.className = 'n'; n.textContent = name; n.style.color = TC[i];
if (med != null && med >= lo && med < hi) n.append(Object.assign(document.createElement('em'), {textContent: 'median ' + money(med)}));
const v = document.createElement('b'); setNum(v, money(s.value), s.t, 'value');
const k = document.createElement('span'); k.className = 'k'; k.textContent = s.pieces + ' pcs' + (s.value ? ' · ' + share(s.value) : '');
head.append(n, k, v);
const dots = document.createElement('div'); dots.className = 'dots';
rs.forEach((r) => {
const b = cssBall(r); const dot = document.createElement('button'); dot.type = 'button'; dot.className = ('bk-ballc ' + b.cls).trim();
dot.style.setProperty('--c', b.c); dot.style.background = ballBg(r); dot.title = (r.attribute ? r.attribute + ' ' : '') + r.bakugan + ' · ' + money(r.value);
dot.setAttribute('aria-label', dot.title); dot.addEventListener('click', (ev) => openCard(r, ev));
dots.append(dot);
});
band.append(head, dots); wrap.append(band);
});
el.replaceChildren(wrap); st.p = true; return;
}

// ---- wide: every piece placed by price. Balls are HTML moved with CSS transforms (GPU), and grow when fewer are shown ----
const SH = 220, BH = 62, H = SH + BH, m = {l: 10, r: 10, t: 14};
const lo = Math.min(Math.max(1, d3.min(all, (r) => r.value) * .8), 9), hi = Math.max(d3.max(all, (r) => r.value) * 1.15, 260);
const x = d3.scaleLog().domain([lo, hi]).range([m.l, W - m.r]).clamp(true);
const edges = [lo, 10, 25, 50, 100, 200, hi];
const yTop = m.t, yBot = SH - 16, cy = (yTop + yBot) / 2;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
if (!sameData || st.mode !== 'swarm' || !st.svg || !el.contains(st.svg)) {
st.mode = 'swarm'; st.pos = new Map(); st.balls = new Map();
let s = `<div class="bk-sw" style="height:${H}px"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Every piece placed by price, with the value held in each price band">`;
BANDS.forEach((b, i) => { const x0 = x(edges[i]), x1 = x(edges[i + 1]); s += `<rect x="${x0}" y="${yTop - 6}" width="${Math.max(0, x1 - x0)}" height="${SH - yTop + 2}" class="sw-band" fill="none"/>`; });
BANDS.forEach((b, i) => { if (i) s += `<line x1="${x(edges[i])}" x2="${x(edges[i])}" y1="${yTop - 4}" y2="${SH - 4}" class="sw-sep"/>`; });
s += `<line x1="${m.l}" x2="${W - m.r}" y1="${SH - 4}" y2="${SH - 4}" class="sw-axis"/>`;
s += `<g class="md" opacity="0"><line y1="${yTop - 6}" y2="${yBot}" class="sw-md"/><text x="5" y="${yTop + 4}" font-size="12" class="sw-mdt">median</text></g>`;
BANDS.forEach((b, i) => {
const cx = (x(edges[i]) + x(edges[i + 1])) / 2;
s += `<text x="${cx}" y="${SH + 12}" text-anchor="middle" font-size="12" class="sw-lab"><tspan class="sw-tk">${TK[i]}</tspan>  ${esc(b[2])}</text>`;
s += `<text class="zv sw-v" data-i="${i}" x="${cx}" y="${SH + 35}" text-anchor="middle" font-size="19"></text>`;
s += `<text x="${cx}" y="${SH + 53}" text-anchor="middle" font-size="12" class="sw-lab"><tspan class="zk" data-i="${i}"></tspan> pieces<tspan class="zp" data-i="${i}"></tspan></text>`;
});
s += '</svg><div class="bk-swb"></div></div>';
el.innerHTML = s;
st.svg = el.querySelector('svg'); st.layer = el.querySelector('.bk-swb'); st.tip = tipFor(el);
if (fadeIn) el.firstElementChild.classList.add('bk-fadein');
const tip = st.tip, layer = st.layer;
layer.addEventListener('pointerover', (ev) => { const b = ev.target.closest('.bk-sb'); if (!b || b.classList.contains('out')) return; const bb = el.getBoundingClientRect(); showTip(el, tip, b.__r, ev.clientX - bb.left, ev.clientY - bb.top); });
layer.addEventListener('pointermove', (ev) => { if (tip.hidden) return; const bb = el.getBoundingClientRect(); tipMove(el, tip, ev.clientX - bb.left, ev.clientY - bb.top, el.clientWidth); });
layer.addEventListener('pointerout', (ev) => { const b = ev.target.closest('.bk-sb'); if (b && !(ev.relatedTarget && b.contains(ev.relatedTarget))) tip.hidden = true; });
layer.addEventListener('click', (ev) => { const b = ev.target.closest('.bk-sb'); if (!b || b.classList.contains('out')) return; tip.hidden = true; openCard(b.__r, ev); });
}
const svg = d3.select(st.svg), animate = motion && refilter;
BANDS.forEach((b, i) => {
const s = bandStat(i);
setNum(st.svg.querySelector(`.zv[data-i="${i}"]`), s.pieces ? money(s.value) : '—', s.t, 'value');
setNum(st.svg.querySelector(`.zk[data-i="${i}"]`), String(s.pieces), s.t, 'pieces');
const zp = st.svg.querySelector(`.zp[data-i="${i}"]`); if (zp) zp.textContent = s.value ? ' · ' + share(s.value) : '';
});
const med = act ? d3.median(rows, (r) => r.value) : sm.status === 'ok' && sm.data[0] ? sm.data[0].median : null;
const mg = svg.select('.md'), mx = med ? x(med) : null;
if (mx != null) { (animate && st.mx != null ? mg.transition().duration(700).ease(d3.easeCubicInOut) : mg.interrupt()).attr('transform', `translate(${mx},0)`).attr('opacity', 1); st.mx = mx; }
else mg.attr('opacity', 0);

// Ball size: by value, then scaled up when the filter leaves fewer pieces, so the chart stays full.
const vmax = d3.max(all, (r) => r.value), rad0 = (r) => Math.max(3, 4.4 * (.75 + .9 * Math.sqrt(r.value / vmax)));
const area = d3.sum(rows, (r) => Math.PI * rad0(r) * rad0(r)) || 1, plot = (W - m.l - m.r) * (yBot - yTop);
let k = Math.max(1, Math.min(3.4, Math.sqrt(plot * .15 / area))), nodes;
// The unfiltered layout is remembered in the browser: next visit, if the pieces are unchanged, it is reused as is.
const hk = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const ckey = !act ? 'bk-swarm-' + hk(dataKey) : null;
let cached = null; if (ckey) { try { cached = JSON.parse(localStorage.getItem('bk-swarm') || 'null'); } catch (e) {} if (!cached || cached.k !== ckey) cached = null; }
if (cached) { const m0 = new Map(cached.n.map((q) => [q[0], q])); nodes = rows.map((r) => { const q = m0.get(r.id); return q ? {r, x: q[1], y: q[2], rad: q[3]} : null; }); if (nodes.some((n) => !n)) { nodes = null; cached = null; } }
// Each try starts from where the last one left the balls, so later tries settle in far fewer steps.
for (let tries = 0; tries < 5 && !cached; tries++) {
nodes = rows.map((r, j) => { const q = nodes ? nodes[j] : st.pos.get(r.id); return {r, rad: rad0(r) * k, x: q ? q.x : x(r.value), y: q ? q.y : cy}; });
const warm = tries > 0 || st.pos.size > 0;
const sim = d3.forceSimulation(nodes).alpha(warm ? .5 : 1).alphaDecay(.045).force('x', d3.forceX((n) => x(n.r.value)).strength(.7)).force('y', d3.forceY(cy).strength(.07))
.force('c', d3.forceCollide((n) => n.rad + .6).iterations(2)).stop();
for (let i = 0, nT = warm ? 70 : 120; i < nT; i++) sim.tick();
// Too crowded for the chart's height at this size? Shrink a little and lay out again.
const over = nodes.filter((n) => n.y - n.rad < yTop - 2 || n.y + n.rad > yBot + 2).length;
if (k === 1 || over <= Math.max(1, nodes.length * .02)) break;
k = Math.max(1, k * .82);
}
if (ckey && !cached) { try { localStorage.setItem('bk-swarm', JSON.stringify({k: ckey, n: nodes.map((n) => [n.r.id, +n.x.toFixed(1), +n.y.toFixed(1), +n.rad.toFixed(2)])})); } catch (e) {} }
const fy = (n) => Math.max(yTop + n.rad, Math.min(yBot - n.rad, n.y));
const layer = st.layer, seen = new Set(), pops = [];
if (animate) { layer.classList.add('moving'); clearTimeout(st.mt); st.mt = setTimeout(() => layer.classList.remove('moving'), 1000); }
nodes.forEach((n) => {
const y = fy(n); st.pos.set(n.r.id, {x: n.x, y}); seen.add(n.r.id);
let b = st.balls.get(n.r.id), fresh = false;
if (!b) {
b = document.createElement('i'); b.className = 'bk-sb'; b.style.background = ballBg(n.r);
b.setAttribute('aria-label', (n.r.attribute ? n.r.attribute + ' ' : '') + n.r.bakugan + ' · ' + money(n.r.value));
layer.append(b); st.balls.set(n.r.id, b); fresh = true;
}
b.__r = n.r;
const wasOut = b.classList.contains('out');
if ((fresh || wasOut) && animate) { b.style.transition = 'none'; b.classList.add('out'); pops.push(b); } else b.classList.remove('out');
b.style.setProperty('--x', n.x.toFixed(1) + 'px'); b.style.setProperty('--y', y.toFixed(1) + 'px'); b.style.setProperty('--s', (n.rad / 50).toFixed(4));
});
if (pops.length) { void layer.offsetWidth; pops.forEach((b) => { b.style.transition = ''; b.classList.remove('out'); }); }
// Filtered-out balls shrink away and stay parked, ready to come back.
st.balls.forEach((b, id) => { if (!seen.has(id)) b.classList.add('out'); });
st.p = true;
},
unmount: () => {}
});

// Seasons live inside Value by Attribute: chips pick a season; bars are split by season.
const SEAS = [...window.bkSchema.seasons, ''];
// Sizes and arcs inside a season (see bkSub): their own sides of the season's cluster, and lines under its row.
const subOf = (code) => ({label: window.bkSubName[code], code, test: (r) => window.bkSub(r) === code});
const SUBS = {'Battle Brawlers': [subOf('B1'), subOf('B2')], 'Mechtanium Surge': [subOf('A1'), subOf('A2')], BakuTech: [subOf('32'), subOf('36')]};
const SEASON_AB = {'Battle Brawlers': 'BB', 'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Mechtanium Surge': 'MS', BakuTech: 'BT', '': 'Other'};
const SEASON_C = {'Battle Brawlers': '#ff8a1f', 'New Vestroia': '#3cc49a', 'Gundalian Invaders': '#9b6bff', 'Mechtanium Surge': '#a9b4c4', BakuTech: '#38c6d9', '': '#4a5366'};
// Every season is a flat colour.
const SEASON_BG = (s) => SEASON_C[s];
const togglePick = (set, value) => set.has(value) ? set.delete(value) : set.add(value);
const seasonSel = {s: new Set()};
const pickSeason = (s) => { togglePick(seasonSel.s, s); window.dispatchEvent(new Event('bk:soft')); dash.draw('seasonChips'); dash.draw('donut'); dash.draw('attrs'); };
dash.draw('seasonChips', (el) => {
const d = dash.data('bySeason');
if (d.status !== 'ok') { el.replaceChildren(); return; }
// Same chips as before: only flip which one is pressed, so the highlight eases across.
const have = [...el.querySelectorAll('.bk-sc')];
if (have.length === d.data.length && have.every((b, i) => b.dataset.s === d.data[i].season && b.dataset.v === String(d.data[i].value))) {
have.forEach((b) => b.setAttribute('aria-pressed', String(seasonSel.s.has(b.dataset.s)))); return;
}
el.replaceChildren(...d.data.map((s, i) => {
const b = document.createElement('button'); b.type = 'button'; b.className = 'bk-sc'; b.style.setProperty('--c', SEASON_C[s.season]); b.style.setProperty('--sw', SEASON_BG(s.season));
b.setAttribute('aria-pressed', String(seasonSel.s.has(s.season))); b.title = s.season; b.dataset.s = s.season; b.dataset.v = String(s.value);
b.setAttribute('aria-label', s.season);
const k = document.createElement('b'); k.textContent = SEASON_AB[s.season];
b.append(k); b.addEventListener('click', () => pickSeason(s.season));
return b;
}));
});

dash.draw('donut', {
mount: () => ({p: false}),
update: (el, st) => {
const d0 = dash.data('byAttribute'), sm = dash.data('summary'), as = dash.data('attrSeason'), bs = dash.data('bySeason');
if (failed(el, d0, 'Attribute totals could not load.')) { st.g = null; return; }
const sel = seasonSel.s, on = sel.size > 0 && as.status === 'ok';
// Every attribute keeps its slice (possibly empty) so picking a season morphs the ring instead of redrawing it.
const data = d0.data.map((r) => ({...r, value: on ? d3.sum(as.data.filter((x) => x.attribute === r.attribute && sel.has(x.season)), (x) => x.value) : r.value}));
const S = 240, R = S / 2 - 6, arc = d3.arc().innerRadius(R * .64).outerRadius(R).cornerRadius(4).padAngle(.012);
const pie = d3.pie().sort(null).value((r) => r.value)(data);
if (!st.g || !el.contains(st.g.node())) {
el.innerHTML = `<svg viewBox="0 0 ${S} ${S}"><g transform="translate(${S / 2},${S / 2})"></g></svg>`;
st.g = d3.select(el).select('g');
const c = document.createElement('div'); c.className = 'bk-dc';
st.v = document.createElement('div'); st.v.className = 'v'; st.l = document.createElement('div'); st.l.className = 'l';
c.append(st.v, st.l); el.append(c);
if (motion && !st.p) d3.select(el).select('svg').classed('bk-fadein', true);
}
const g = st.g, animate = motion && st.p;
const paths = g.selectAll('path').data(pie, (a) => a.data.attribute).join('path')
.attr('fill', (a) => C[a.data.attribute]).style('cursor', 'pointer')
.on('pointerenter', (ev, a) => window.dispatchEvent(new CustomEvent('bk:attrhl', {detail: a.data.attribute})))
.on('pointerleave', () => window.dispatchEvent(new CustomEvent('bk:attrhl', {detail: null})))
.on('click', (ev, a) => window.dispatchEvent(new CustomEvent('bk:attrzoom', {detail: a.data.attribute})));
const imgs = g.selectAll('image').data(pie, (a) => a.data.attribute).join('image')
.attr('href', (a) => attrUri(a.data.attribute)).attr('width', 26).attr('height', 26).style('pointer-events', 'none');
const place = (sel2, get) => sel2.attr('x', (a) => arc.centroid(get(a))[0] - 13).attr('y', (a) => arc.centroid(get(a))[1] - 13)
.attr('opacity', (a) => (get(a).endAngle - get(a).startAngle > .3 ? 1 : 0));
if (animate) {
paths.transition().duration(520).ease(d3.easeCubicInOut).attrTween('d', function (a) {
const i = d3.interpolate(this._cur || a, {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}); this._cur = i(1);
return (t) => arc(i(t)); });
imgs.transition().duration(520).ease(d3.easeCubicInOut).tween('pos', function (a) {
const i = d3.interpolate(this._cur || a, {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}); this._cur = i(1);
const im = d3.select(this);
return (t) => { const c = i(t), [x, y] = arc.centroid(c); im.attr('x', x - 13).attr('y', y - 13).attr('opacity', Math.max(0, Math.min(1, (c.endAngle - c.startAngle - .2) * 8))); }; });
} else {
paths.attr('d', arc).each(function (a) { this._cur = {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}; });
place(imgs, (a) => a); imgs.each(function (a) { this._cur = {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}; });
}
st.p = true;
const single = sel.size === 1 ? [...sel][0] : null;
delete st.v.dataset.source; delete st.v.dataset.field; delete st.v.dataset.row;
st.v.textContent = money(d3.sum(data, (r) => r.value));
st.l.textContent = on ? [...sel].map((x) => SEASON_AB[x]).join(' · ') + ' value' : 'total value';
st.l.style.color = on && single != null ? SEASON_C[single] : '';
}
});

dash.draw('attrs', {
mount: (el) => {
const hit = (e) => { const r = e.target.closest && e.target.closest('.bk-row'); return r ? r.dataset.a : null; };
el.addEventListener('pointerover', (e) => { const a = hit(e); if (a) window.dispatchEvent(new CustomEvent('bk:attrhl', {detail: a})); });
el.addEventListener('pointerleave', () => window.dispatchEvent(new CustomEvent('bk:attrhl', {detail: null})));
el.addEventListener('click', (e) => { const a = hit(e); if (a) window.dispatchEvent(new CustomEvent('bk:attrzoom', {detail: a})); });
return {p: false};
},
update: (el, st) => {
const d = dash.data('byAttribute'), as = dash.data('attrSeason');
if (failed(el, d, 'Attribute totals could not load.')) { st.sig = null; return; }
const max = d3.max(d.data, (r) => r.value) || 1, sel = seasonSel.s;
const part = (a, s) => (as.status === 'ok' ? as.data.find((x) => x.attribute === a && x.season === s) : null);
const numbers = (r) => {
if (!sel.size || as.status !== 'ok') return `<b>${money(r.value)}</b> · <span>${r.pieces}</span>`;
const picked = as.data.filter((x) => x.attribute === r.attribute && sel.has(x.season));
return `<b>${money(d3.sum(picked, (x) => x.value))}</b> · <span>${d3.sum(picked, (x) => x.pieces)}</span>`;
};
el.classList.toggle('picked', sel.size > 0);
// Same data, new season pick: just re-light the sections and swap the numbers, so the bars ease instead of being rebuilt.
const sig = JSON.stringify(d.data.map((r) => [r.attribute, r.value])) + (as.status === 'ok' ? as.data.length : '-');
if (st.sig === sig && el.querySelector('.bk-row')) {
el.querySelectorAll('.bk-bar.seg>i[data-s]').forEach((i) => i.classList.toggle('on', sel.has(i.dataset.s)));
d.data.forEach((r) => { const n = el.querySelector(`.bk-row[data-a="${r.attribute}"] .n`); if (n) n.innerHTML = numbers(r); });
return;
}
st.sig = sig;
el.innerHTML = d.data.map((r) => {
const segs = as.status === 'ok'
? SEAS.map((s) => { const p = part(r.attribute, s); return p && p.value > 0 ? `<i data-s="${s}" data-w="${(p.value / max * 100).toFixed(2)}%" class="${sel.has(s) ? 'on' : ''}" style="background:${SEASON_BG(s)}" title="${SEASON_AB[s]} ${money(p.value)}"></i>` : ''; }).join('')
: `<i data-w="${(r.value / max * 100).toFixed(1)}%" style="background:${C[r.attribute]}"></i>`;
return `<div class="bk-row" data-a="${r.attribute}"><i class="bk-aico" data-attr="${r.attribute}"></i><span>${r.attribute}</span><div class="bk-bar seg">${segs}</div><span class="n">${numbers(r)}</span></div>`; }).join('');
el.querySelectorAll('.bk-aico[data-attr]').forEach((i) => { const a = i.dataset.attr; i.replaceWith(attrIcon(a)); });
grow(el, st);
el.querySelectorAll('.bk-bar.seg>i').forEach((i) => { i.style.transition = 'width .6s ease-out, opacity .35s ease'; });
}
});


const TL = {S: ['#ff6b6b', '$200+', 200, Infinity], A: ['#ffa94d', '$100–199', 100, 200], B: ['#ffd43b', '$50–99', 50, 100], C: ['#8ce99a', '$25–49', 25, 50], D: ['#74c0fc', '$10–24', 10, 25], F: ['#b197fc', 'Under $10', 0, 10]};
const LIMIT = 30;
// Display Case side panel: one view per grouping. The attribute view is above; these three swap in with the case's mode.
const sideKey = (rows) => rows.map((r) => r.id + ':' + r.value).join(',');
const sideHL = (key) => window.dispatchEvent(new CustomEvent('bk:attrhl', {detail: key}));
const sideZoom = (key) => window.dispatchEvent(new CustomEvent('bk:attrzoom', {detail: key}));
// A donut plus one row per group: icon, name, value · pieces, and a bar. Hover spotlights the cluster; click zooms.
const seasonOfP = (r) => (r.tab === 'BakuTech' ? 'BakuTech' : r.season || '');
// Season and price views: attribute chips to pick one attribute, a donut that morphs to it, and bars split by attribute.
const softPick = {};
const softPing = () => window.dispatchEvent(new Event('bk:soft'));
const richSide = (name, defsFn, centerLab, withSeasons) => dash.draw(name, {
mount: () => ({pick: new Set(), spick: new Set(), zpick: new Set()}),
update: (el, st) => {
const d = dash.data('all'); if (d.status !== 'ok') return;
const all = d.data, pick = st.pick, spick = st.spick, k = sideKey(all), build = st.k !== k || !el.firstChild; st.k = k;
softPick[name] = {a: pick, s: spick, z: st.zpick};
const val = (rs) => d3.sum(rs, (r) => r.value || 0), inPick = (r) => (!pick.size || pick.has(r.group)) && (!spick.size || spick.has(seasonOfP(r))) && (!st.zpick.size || st.zpick.has(window.bkSub(r)));
const groups = defsFn().map((g) => { const rs = all.filter(g.test); return {...g, rs, full: val(rs), parts: BASE7.map((a) => ({a, v: val(rs.filter((r) => r.group === a))})).filter((p) => p.v > 0)}; }).filter((g) => g.rs.length);
groups.forEach((g) => { const rs = g.rs.filter(inPick); g.value = val(rs); g.pieces = rs.length; });
const total = d3.sum(groups, (g) => g.value);
const S = 240, R = S / 2 - 6, arc = d3.arc().innerRadius(R * .64).outerRadius(R).cornerRadius(4).padAngle(.012);
if (build) {
const chips = document.createElement('div'); chips.className = 'bk-sch bk-ach' + (withSeasons ? ' bk-achc' : ''); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Highlight');
BASE7.forEach((a) => {
const rs = all.filter((r) => r.group === a); if (!rs.length) return;
const b = document.createElement('button'); b.type = 'button'; b.className = 'bk-sc'; b.dataset.a = a; b.style.setProperty('--c', C[a] || C.Other);
b.title = a; b.setAttribute('aria-label', a + ', ' + money(val(rs)));
const v = document.createElement('span'); const t = val(rs); v.textContent = '$' + (t >= 1000 ? (t / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : Math.round(t));
b.append(attrIcon(a, 15)); if (!withSeasons) b.append(v);
b.addEventListener('click', () => { togglePick(st.pick, a); dash.draw(name); softPing(); });
chips.append(b);
});
// Price view: season chips too, so either (or both) can be highlighted.
if (withSeasons) SEAS.forEach((sn) => {
if (!all.some((r) => seasonOfP(r) === sn)) return;
const b = document.createElement('button'); b.type = 'button'; b.className = 'bk-sc bk-ssc'; b.dataset.s = sn; b.style.setProperty('--c', SEASON_C[sn] || '#8b96ab'); b.style.setProperty('--sw', SEASON_BG(sn));
b.title = sn || 'Other'; const t = document.createElement('b'); t.textContent = SEASON_AB[sn]; b.append(t);
b.addEventListener('click', () => { togglePick(st.spick, sn); dash.draw(name); softPing(); });
chips.append(b);
});
const donut = document.createElement('div'); donut.className = 'bk-donut';
donut.innerHTML = `<svg viewBox="0 0 ${S} ${S}"><defs><linearGradient id="${name}-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1f4f8"/><stop offset=".38" stop-color="#aab5c5"/><stop offset=".55" stop-color="#e3e8ef"/><stop offset=".82" stop-color="#6f7d92"/><stop offset="1" stop-color="#b9c2cf"/></linearGradient></defs><g transform="translate(${S / 2},${S / 2})"></g></svg>`;
const c = document.createElement('div'); c.className = 'bk-dc';
st.cv = document.createElement('div'); st.cv.className = 'v'; st.cl = document.createElement('div'); st.cl.className = 'l';
c.append(st.cv, st.cl); donut.append(c);
st.g = d3.select(donut).select('g');
st.rows = document.createElement('div'); st.rows.className = 'bk-rows';
const max = d3.max(groups, (g) => g.full) || 1;
groups.forEach((g) => {
const row = document.createElement('div'); row.className = 'bk-row'; row.dataset.k = g.key;
const nm = document.createElement('span'); nm.textContent = g.label;
const bar = document.createElement('div'); bar.className = 'bk-bar seg';
g.parts.forEach((p) => { const i = document.createElement('i'); i.dataset.a = p.a; i.style.width = (p.v / max * 100).toFixed(2) + '%'; i.style.background = C[p.a] || C.Other; i.title = p.a + ' ' + money(p.v); bar.append(i); });
const n = document.createElement('span'); n.className = 'n'; n.append(document.createElement('b'), document.createElement('span'));
row.append(g.icon(g), nm, bar, n);
row.addEventListener('pointerenter', () => { sideHL(g.key); st.show(g.key); }); row.addEventListener('pointerleave', () => { sideHL(null); st.show(null); });
row.addEventListener('click', () => sideZoom(g.key));
st.rows.append(row);
// Sizes within the season, as small lines under its row.
if (g.subs) { const sub = document.createElement('div'); sub.className = 'bk-rsub'; g.subs.forEach((sb, i) => { const x = document.createElement('button'); x.type = 'button'; x.dataset.k = g.key; x.dataset.i = i; x.dataset.z = sb.code; x.setAttribute('aria-pressed', 'false'); x.title = 'Highlight ' + sb.label; x.append(document.createElement('b'), document.createElement('em')); x.firstChild.textContent = sb.label;
x.addEventListener('click', () => { togglePick(st.zpick, sb.code); softPick[name] = {...(softPick[name] || {}), z: st.zpick}; dash.draw(name); softPing(); }); sub.append(x); }); st.rows.append(sub); }
// Support pieces from that season, as one quiet line under its row.

});
const wrap = document.createElement('div'); wrap.className = 'bk-attr'; wrap.append(donut, st.rows);
el.replaceChildren(chips, wrap); st.chips = chips; st.p = false;
}
st.groups = groups;
// Centre reads the total, or the hovered slice / row.
st.show = (key) => {
const g = key && st.groups.find((x) => x.key === key);
st.cv.textContent = money(g ? g.value : total);
const tag = [...pick, ...[...spick].map((s) => SEASON_AB[s]), ...st.zpick].join(' · ');
st.cl.textContent = g ? g.label : tag ? tag + ' ' + centerLab : 'total value';
st.cl.style.color = g ? g.color : pick.size === 1 ? C[[...pick][0]] : spick.size === 1 ? SEASON_C[[...spick][0]] : '';
};
st.show(null);
st.chips.querySelectorAll('.bk-sc').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s != null ? spick.has(b.dataset.s) : pick.has(b.dataset.a))));
st.rows.classList.toggle('picked', pick.size > 0);
st.rows.querySelectorAll('.bk-row').forEach((row) => {
const g = groups.find((x) => x.key === row.dataset.k); if (!g) return;
row.querySelectorAll('.bk-bar.seg>i').forEach((i) => i.classList.toggle('on', pick.has(i.dataset.a)));
const n = row.querySelector('.n'); n.firstChild.textContent = money(g.value); n.lastChild.textContent = ' · ' + g.pieces;
});
{ const sd = dash.data('support'), srs = sd && sd.status === 'ok' && Array.isArray(sd.data) ? sd.data : [];
const PL = window.BK_SUP.plural;
st.rows.querySelectorAll('.bk-rsup').forEach((x) => { const rs = srs.filter((r) => r.season === x.dataset.k); x.replaceChildren();
Object.keys(PL).forEach((t) => { const tr = rs.filter((r) => r.type === t); if (!tr.length) return; const sp = document.createElement('span'), b = document.createElement('b');
b.textContent = PL[t]; sp.append(b, document.createTextNode(money(d3.sum(tr, (r) => r.value || 0)) + ' · ' + tr.length)); x.append(sp); }); x.hidden = !rs.length; }); }
st.rows.querySelectorAll('.bk-rsub button').forEach((x) => { x.setAttribute('aria-pressed', String(st.zpick.has(x.dataset.z))); const g = groups.find((y) => y.key === x.dataset.k); if (!g || !g.subs) return; const rs = g.rs.filter(g.subs[+x.dataset.i].test).filter(inPick); x.lastChild.textContent = money(val(rs)) + ' · ' + rs.length; });
// Donut: every group keeps a slice (maybe empty) so picking an attribute morphs the ring.
const pie = d3.pie().sort(null).value((g) => g.value)(groups), animate = motion && st.p;
const paths = st.g.selectAll('path').data(pie, (a) => a.data.key).join((en) => en.append('path')
.style('cursor', 'pointer')
.on('pointerenter', (ev, a) => { sideHL(a.data.key); st.show(a.data.key); })
.on('pointerleave', () => { sideHL(null); st.show(null); })
.on('click', (ev, a) => sideZoom(a.data.key)))
.attr('fill', (a) => (a.data.steel ? `url(#${name}-steel)` : a.data.color));
const labs = st.g.selectAll('text').data(pie, (a) => a.data.key).join('text').attr('text-anchor', 'middle').attr('dy', '.36em')
.attr('font-family', "'BK Russo',sans-serif").attr('font-size', 13).attr('fill', '#0b0f18').attr('fill-opacity', .82).style('pointer-events', 'none').text((a) => a.data.short);
const setLab = (sel, c) => sel.attr('x', arc.centroid(c)[0]).attr('y', arc.centroid(c)[1]).attr('opacity', Math.max(0, Math.min(1, (c.endAngle - c.startAngle - .22) * 6)));
if (animate) {
paths.transition().duration(560).ease(d3.easeCubicInOut).attrTween('d', function (a) {
const i = d3.interpolate(this._cur || a, {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}); this._cur = i(1); return (t) => arc(i(t)); });
labs.transition().duration(560).ease(d3.easeCubicInOut).tween('pos', function (a) {
const i = d3.interpolate(this._cur || a, {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}); this._cur = i(1); const s = d3.select(this); return (t) => setLab(s, i(t)); });
} else {
paths.attr('d', arc).each(function (a) { this._cur = {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}; });
labs.each(function (a) { this._cur = {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}; setLab(d3.select(this), a); });
}
st.p = true;
}
});
richSide('sideSeason', () => SEAS.map((s) => ({key: s || 'other', label: s || 'Other', short: SEASON_AB[s] === 'Other' ? '' : SEASON_AB[s], color: SEASON_C[s] || '#8b96ab', steel: false,
test: (r) => seasonOfP(r) === s, subs: SUBS[s], icon: (g) => { const i = document.createElement('i'); i.className = 'bk-sico'; i.style.setProperty('--c', g.color); i.style.background = SEASON_BG(s); return i; }})), 'value');
const tierOfP = (v) => (v == null ? 'F' : v >= 200 ? 'S' : v >= 100 ? 'A' : v >= 50 ? 'B' : v >= 25 ? 'C' : v >= 10 ? 'D' : 'F');
richSide('sidePrice', () => ['S', 'A', 'B', 'C', 'D', 'F'].map((t) => ({key: t, label: TL[t][1], short: t, color: TL[t][0],
test: (r) => tierOfP(r.value) === t, icon: (g) => { const i = document.createElement('i'); i.className = 'bk-tico'; i.style.setProperty('--c', g.color); i.textContent = t; return i; }})), 'value', true);
// Soft highlight for the case: what the active panel's chips pick, without regrouping anything.
window.bkSoftTest = (mode) => {
if (mode === 'attr') { const sn = seasonSel.s; return !sn.size ? null : (r) => sn.has(seasonOfP(r)); }
const p = softPick[mode === 'season' ? 'sideSeason' : mode === 'price' ? 'sidePrice' : ''];
if (!p || (!p.a.size && !p.s.size && !p.z.size)) return null;
return (r) => (!p.a.size || p.a.has(r.group)) && (!p.s.size || p.s.has(seasonOfP(r))) && (!p.z.size || p.z.has(window.bkSub(r)));
};
// Molds: the old most-collected chart, every copy drawn as itself.
dash.draw('sideMold', (el) => {
const d = dash.data('all'); if (d.status !== 'ok') return;
const k = sideKey(d.data); if (el.__k === k) return; el.__k = k;
const by = d3.group(d.data, (r) => window.bkMold(r.bakugan));
const top = [...by].filter(([, v]) => v.length >= 4).sort((a, b) => b[1].length - a[1].length || d3.sum(b[1], (r) => r.value || 0) - d3.sum(a[1], (r) => r.value || 0)).slice(0, 10);
const head = document.createElement('div'); head.className = 'bk-mhead';
const hv = document.createElement('b'); hv.textContent = by.size; head.append(hv, ' molds · most collected');
const list = document.createElement('div'); list.className = 'bk-mlist';
top.forEach(([m, rs]) => {
const key = 'm:' + m, row = document.createElement('div'); row.className = 'bk-mold';
const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = m;
const n = document.createElement('span'); n.className = 'n';
const c = document.createElement('b'); c.textContent = rs.length; n.append(c, ' · ' + money(d3.sum(rs, (r) => r.value || 0)));
const dots = document.createElement('div'); dots.className = 'bk-dots';
rs.slice().sort((a, b) => (b.value ?? -1) - (a.value ?? -1)).forEach((r) => { const i = document.createElement('i'); i.style.setProperty('--c', C[r.group] || C.Other); i.style.background = ballBg(r); dots.append(i); });
row.append(nm, n, dots);
row.addEventListener('pointerenter', () => sideHL(key)); row.addEventListener('pointerleave', () => sideHL(null));
row.addEventListener('click', () => sideZoom(key));
list.append(row);
});
el.replaceChildren(head, list);
});

dash.draw('tierlist', {
mount: () => ({open: {}, p: false, f: tierF}),
update: (el, st) => {
if (window.bkLater(el, st, 'tierlist')) return;
const t = dash.data('tierList'), a = dash.data('all');
if (t.status === 'error' || a.status === 'error') { el.textContent = 'The tier list could not load.'; return; }
if (t.status !== 'ok' || a.status !== 'ok') { if (!el.childElementCount) el.textContent = '—'; return; }
const on = st.f.active(), sig = st.f.sig();
const key = sig + '#' + a.data.filter(st.f.pass).map((p) => JSON.stringify([p.id,p.value,p.finish,p.bakugan,p.attribute,p.group,p.notes])).join('|');
const applyOpen = () => el.querySelectorAll('.bk-tlrow').forEach(w => { const expanded = !!st.open[w.dataset.tier]; w.classList.toggle('expanded', expanded); const btn = w.querySelector('.bk-more'); if (btn) { btn.textContent = expanded ? 'Show fewer' : 'Show all ' + w.dataset.count; btn.setAttribute('aria-expanded', String(expanded)); } });
if (st.key === key && el.childElementCount) { applyOpen(); return; }
st.key = key;
// Chips pop in on first load and again when the filters change; a data refresh redraws quietly.
const pop = motion && (!st.p || (st.sig != null && st.sig !== sig));
if (pop) { el.classList.remove('bk-pop'); void el.offsetWidth; el.classList.add('bk-pop'); } else el.classList.remove('bk-pop');
st.p = true; st.sig = sig;
let k = 0;
const eligible = a.data.filter(p => p.value != null && p.value >= 0 && st.f.pass(p));
const total = d3.sum(eligible, p => p.value);
const median = d3.median(eligible, p => p.value);
el.replaceChildren(...t.data.map((row) => {
const [col, range, lo, hi] = TL[row.tier];
const wrap = document.createElement('div'); wrap.className = 'bk-tlrow'; wrap.dataset.tier = row.tier;
const badge = document.createElement('div'); badge.className = 'bk-tlbadge'; badge.style.background = col;
badge.style.boxShadow = 'inset -1px 0 0 rgba(0,0,0,.2)';
const L = document.createElement('div'); L.className = 'L'; L.textContent = row.tier;
const r = document.createElement('div'); r.className = 'r'; r.textContent = range;
const c = document.createElement('div'); c.className = 'c';
const pcs = a.data.filter((p) => p.value != null && p.value >= lo && p.value < hi && st.f.pass(p)).sort((x, y) => y.value - x.value || x.bakugan.localeCompare(y.bakugan));
const cp = document.createElement('span'), cv = document.createElement('span');
if (on) { cp.textContent = pcs.length; cv.textContent = money(d3.sum(pcs, (p) => p.value)); }
else {
cp.dataset.source = 'tierList'; cp.dataset.field = 'pieces'; cp.dataset.where = 'tier=' + row.tier; cp.textContent = row.pieces;
cv.dataset.source = 'tierList'; cv.dataset.field = 'value'; cv.dataset.where = 'tier=' + row.tier; cv.textContent = money(row.value);
}
c.append(cp, ' pcs · ', cv); badge.append(L, r, c);
const chips = document.createElement('div'); chips.className = 'bk-chips';
// The compact header mirrors the phone Price Spread bands; individual pieces stay unlabeled.
const head = document.createElement('div'); head.className = 'bk-compact-head';
const n = document.createElement('span'); n.className = 'n'; n.style.color = col; n.textContent = range;
if (median != null && median >= lo && median < hi) n.append(Object.assign(document.createElement('em'), {textContent:'median ' + money(median)}));
const value = d3.sum(pcs,p=>p.value);
const count = document.createElement('span'); count.className = 'k'; count.textContent = pcs.length + ' pcs' + (value && total ? ' · ' + Math.round(value/total*100) + '%' : '');
const amount = document.createElement('b'); amount.textContent = money(value);
head.append(n,count,amount);
wrap.dataset.count = pcs.length;
wrap.classList.toggle('bk-tier-empty', !pcs.length);
pcs.forEach((p, index) => {
const chip = document.createElement('span'); chip.className = 'bk-chip'; chip.dataset.id = p.id; chip.setAttribute('role','button'); chip.setAttribute('aria-label', [p.attribute,p.finish,p.bakugan,money(p.value)].filter(Boolean).join(' ')); chip.tabIndex = 0; if (pcs.length > LIMIT + 5 && index >= LIMIT) chip.classList.add('bk-tier-extra'); chip.style.setProperty('--d', Math.min(k++ * 12, 1400) + 'ms');
chip.title = [p.attribute, p.finish, p.notes].filter(Boolean).join(' · ');
const b = cssBall(p); const dot = document.createElement('i'); dot.className = ('dot ' + b.cls).trim(); dot.style.setProperty('--c', b.c); dot.style.background = ballBg(p);
const nm = document.createElement('span'); nm.textContent = (p.finish ? p.finish + ' ' : '') + p.bakugan;
const pr = document.createElement('b'); pr.textContent = money(p.value);
chip.append(dot, nm, pr); chip.addEventListener('click', (ev) => openCard(p, ev)); chip.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openCard(p, ev); } }); chips.append(chip);
});

if (pcs.length > LIMIT + 5) {
const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'bk-more';
btn.textContent = st.open[row.tier] ? 'Show fewer' : 'Show all ' + pcs.length;
btn.addEventListener('click', () => { st.open[row.tier] = !st.open[row.tier]; applyOpen(); });
chips.append(btn);
}
wrap.append(badge, head, chips); return wrap;
}));
applyOpen();
}
});

dash.draw('shelfNote', (el) => { el.textContent = tierF && tierF.active() ? '· filtered' : ''; });

// The shelf shows the 12 priciest pieces, or the 12 cheapest.
const shelfSort = {mode: 'value'};
// One small toggle beside the heading flips the shelf between priciest and cheapest.
const ssBtn = document.getElementById('bk-ssort');
if (ssBtn) ssBtn.addEventListener('click', () => {
shelfSort.mode = shelfSort.mode === 'low' ? 'value' : 'low';
const low = shelfSort.mode === 'low';
ssBtn.classList.toggle('low', low);
ssBtn.setAttribute('aria-label', low ? 'Showing cheapest first. Switch to priciest' : 'Showing priciest first. Switch to cheapest');
dash.draw('shelf');
});
dash.draw('shelf', {
mount: () => ({p: false}),
update: (el, st) => {
const all = dash.data('all');
if (failed(el, all, 'The top pieces could not load.')) return;
const src = shelfF.active() ? all.data.filter(shelfF.pass) : all.data;
const pool = src.filter((r) => r.value != null), mode = shelfSort.mode;
const byVal = (x, y) => y.value - x.value || x.bakugan.localeCompare(y.bakugan);
let list;
if (mode === 'low') list = pool.sort((x, y) => x.value - y.value || x.bakugan.localeCompare(y.bakugan));
else list = pool.sort(byVal);
list = list.slice(0, 12);
const key = mode + '#' + list.map((r) => r.id + ':' + r.value + ':' + r.finish + ':' + r.notes).join('|');
if (st.key === key && el.childElementCount) return;
const again = st.p && st.key != null;
st.key = key;
if (motion && !st.p) el.classList.add('bk-pop'); else el.classList.remove('bk-pop');
st.p = true;
// On a filter change the cards fade and rise in with a short stagger instead of snapping.
if (motion && again) { el.classList.remove('bk-swap'); void el.offsetWidth; el.classList.add('bk-swap'); } else el.classList.remove('bk-swap');
if (!list.length) { const e = document.createElement('div'); e.className = 'bk-empty'; const t = document.createElement('span'); t.textContent = 'Nothing matches.'; const c = document.createElement('button'); c.type = 'button'; c.className = 'bk-clear'; c.textContent = 'Clear filters'; c.addEventListener('click', () => shelfF.reset()); e.append(t, c); el.replaceChildren(e); return; }
el.replaceChildren(...list.map((r, i) => {
const b = cssBall(r);
const card = document.createElement('div'); card.className = 'bk-piece'; card.style.setProperty('--c', b.c); card.style.setProperty('--d', (i * 70) + 'ms'); card.style.setProperty('--i', i);
const orb = document.createElement('div'); orb.className = 'orb'; orb.style.setProperty('--fd', (-i * .37) + 's');
const ballEl = document.createElement('div'); ballEl.className = ('bk-ballc ' + b.cls).trim(); ballEl.style.setProperty('--c', b.c); ballEl.style.background = ballBg(r); orb.append(ballEl);
const rk = document.createElement('div'); rk.className = 'rk'; rk.textContent = '#' + (i + 1);
const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = r.bakugan;
const ft = document.createElement('div'); ft.className = 'ft'; ft.textContent = [r.attribute, r.finish, r.notes].filter(Boolean).join(' · '); ft.title = ft.textContent; nm.title = r.bakugan;
const pr = document.createElement('div'); pr.className = 'pr'; pr.textContent = money(r.value);
card.append(orb, rk, nm, ft, pr); card.tabIndex = 0; card.addEventListener('click', (ev) => openCard(r, ev)); card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') openCard(r, null); }); return card;
}));
}
});

dash.draw('champs', {
mount: () => ({p: false}),
update: (el, st) => {
const d = dash.data('attrTop'), ba = dash.data('byAttribute');
if (d.status === 'error' || ba.status === 'error') { el.textContent = 'The attribute leaders could not load.'; return; }
if (d.status !== 'ok' || ba.status !== 'ok') { if (!el.childElementCount) el.textContent = '—'; return; }
const key = JSON.stringify([d.data, ba.data]);
if (st.key === key && el.childElementCount) return;
st.key = key;
// Pop in on first load only; a data refresh redraws quietly.
if (motion && !st.p) el.classList.add('bk-pop'); else el.classList.remove('bk-pop');
st.p = true;
// Most valuable attribute first (by the attribute's total value).
const totOf = (a) => (ba.data.find((r) => r.attribute === a) || {}).value || 0;
const attrs = [...window.bkSchema.attributes].filter((a) => d.data.some((r) => r.attribute === a)).sort((x, y) => totOf(y) - totOf(x));
el.replaceChildren(...attrs.map((a, ai) => {
const rows = d.data.filter((r) => r.attribute === a), tot = ba.data.find((r) => r.attribute === a);
const card = document.createElement('article'); card.className = 'bk-champ'; card.style.setProperty('--c', C[a]); card.style.setProperty('--d', (ai * 90) + 'ms');
const head = document.createElement('header');
const orb = document.createElement('div'); orb.className = 'orb'; orb.style.setProperty('--fd', (-ai * .5) + 's');
const champ = {finish: rows[0].finish, notes: rows[0].notes, group: a, bakugan: rows[0].bakugan, variant: [...window.bkSchema.attributes].indexOf(a)};
// A one-off solid-gold piece is shown in its attribute's normal colours here.
if (kind(champ) === 'metalgold') champ.finish = '';
const b = cssBall(champ);
const ballEl = document.createElement('div'); ballEl.className = ('bk-ballc ' + b.cls).trim(); ballEl.style.setProperty('--c', b.c); ballEl.style.background = ballBg(champ); orb.append(ballEl);
const info = document.createElement('div');
const h = document.createElement('h3'); h.textContent = a;
const t = document.createElement('div'); t.className = 'tot';
if (tot) {
const w = 'attribute=' + encodeURIComponent(a);
const tv = document.createElement('b'); tv.dataset.source = 'byAttribute'; tv.dataset.field = 'value'; tv.dataset.where = w; tv.textContent = money(tot.value);
const tp = document.createElement('span'); tp.dataset.source = 'byAttribute'; tp.dataset.field = 'pieces'; tp.dataset.where = w; tp.textContent = tot.pieces;
t.append(tv, ' across ', tp, ' pieces');
}
info.append(h, t); head.append(orb, info);
const ol = document.createElement('ol'); const max = rows[0].value || 1;
rows.forEach((r) => {
const li = document.createElement('li');
const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = r.rank;
const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.bakugan;
const extra = [r.finish, r.notes].filter(Boolean).join(' · ');
if (extra) { const sm = document.createElement('small'); sm.textContent = extra; nm.append(sm); }
const pr = document.createElement('span'); pr.className = 'pr'; pr.dataset.source = 'attrTop'; pr.dataset.field = 'value';
pr.dataset.where = 'attribute=' + encodeURIComponent(a) + '&rank=' + r.rank; pr.textContent = money(r.value);
const bar = document.createElement('div'); bar.className = 'bk-bar';
const fill = document.createElement('i'); fill.dataset.w = (r.value / max * 100).toFixed(1) + '%'; fill.style.background = `linear-gradient(90deg,${C[a]}55,${C[a]})`; bar.append(fill);
li.append(rk, nm, pr, document.createElement('span'), bar); if (r.id) li.addEventListener('click', (ev) => openCard(r, ev)); ol.append(li);
});
card.append(head, ol); return card;
}));
grow(el, st);
}
});



// ---- Find anywhere: press / (or Ctrl/Cmd+K, or the Find button) to jump to any piece's card ----
const finder = {q: '', sel: 0, hits: []};
dash.draw('finder', (el) => {
const d = dash.data('all');
if (d.status !== 'ok') return;
const words = finder.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
let hits;
if (!words.length) hits = d.data.filter((r) => r.value != null).sort((a, b) => b.value - a.value).slice(0, 6);
else hits = d.data.map((r) => {
const hay = [r.attribute, r.bakugan, r.finish, r.notes, r.season, SEASON_AB[r.season] || '', r.tab === 'B1' ? 'b1' : r.tab === 'BakuTech' ? 'bt baku tech' : '', /^A/.test(window.bkSub(r)) ? window.bkSubName[window.bkSub(r)] : ''].join(' ').toLowerCase();
if (!words.every((w) => hay.includes(w))) return null;
const nm = r.bakugan.toLowerCase();
const score = words.reduce((s, w) => s + (nm.startsWith(w) ? 4 : 0) + (nm.split(/\s+/).some((p) => p.startsWith(w)) ? 2 : 0) + ((r.attribute || '').toLowerCase() === w ? 2 : 0), 0);
return {r, score};
}).filter(Boolean).sort((a, b) => b.score - a.score || (b.r.value ?? -1) - (a.r.value ?? -1)).slice(0, 8).map((x) => x.r);
finder.hits = hits;
finder.sel = Math.min(finder.sel, Math.max(0, hits.length - 1));
if (!hits.length) { el.replaceChildren(Object.assign(document.createElement('p'), {className: 'bk-find-empty', textContent: 'No pieces match.'})); return; }
el.replaceChildren(...hits.map((r, i) => {
const o = document.createElement('button'); o.type = 'button'; o.className = 'bk-find-it'; o.id = 'bk-find-' + i;
o.setAttribute('role', 'option'); o.setAttribute('aria-selected', String(i === finder.sel)); o.tabIndex = -1;
const b = cssBall(r); const ball = document.createElement('span'); ball.className = ('bk-find-ball bk-ballc ' + b.cls).trim(); ball.style.setProperty('--c', b.c); ball.style.background = ballBg(r);
const tx = document.createElement('span'); tx.className = 't';
const nm = document.createElement('b'); nm.textContent = r.bakugan;
const sub = document.createElement('small'); sub.textContent = [r.attribute || 'Attribute-less', r.finish, r.tab === 'B1' ? 'B1' : r.tab === 'BakuTech' ? 'BakuTech' : SEASON_AB[r.season] + (/^A/.test(window.bkSub(r)) ? ' ' + window.bkSubName[window.bkSub(r)] : '')].filter(Boolean).join(' · ');
tx.append(nm, sub);
const pr = document.createElement('span'); pr.className = 'p'; pr.textContent = r.value == null ? '—' : money(r.value);
o.append(ball, tx, pr);
o.addEventListener('click', () => finderPick(r));
o.addEventListener('pointermove', () => { if (finder.sel !== i) { finder.sel = i; finderMark(); } });
return o;
}));
});
const fbox = document.getElementById('bk-find'), fq = document.getElementById('bk-find-q'), flist = document.getElementById('bk-find-list');
let fLast = null, fTimer = 0;
const finderMark = () => { [...flist.children].forEach((c, i) => c.setAttribute('aria-selected', String(i === finder.sel))); const c = flist.children[finder.sel]; if (c) { c.scrollIntoView({block: 'nearest'}); fq.setAttribute('aria-activedescendant', c.id || ''); } };
const openFind = () => {
if (!fbox || !fbox.hidden) return;
clearTimeout(fTimer); fLast = document.activeElement;
fbox.hidden = false; fq.value = ''; finder.q = ''; finder.sel = 0; dash.draw('finder');
requestAnimationFrame(() => { fbox.classList.add('on'); fq.focus({preventScroll: true}); });
};
const closeFind = (refocus) => {
if (!fbox || fbox.hidden) return;
fbox.classList.remove('on'); fTimer = setTimeout(() => { fbox.hidden = true; }, 180);
if (refocus && fLast && fLast.focus) fLast.focus({preventScroll: true});
};
const finderPick = (r) => { closeFind(false); openCard(r, null); };
if (fbox && fq && flist) {
fq.addEventListener('input', () => { finder.q = fq.value; finder.sel = 0; dash.draw('finder'); });
fq.addEventListener('keydown', (e) => {
const n = finder.hits.length;
if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (n) { finder.sel = (finder.sel + (e.key === 'ArrowDown' ? 1 : -1) + n) % n; finderMark(); } }
else if (e.key === 'Enter') { const r = finder.hits[finder.sel]; if (r) { e.preventDefault(); finderPick(r); } }
else if (e.key === 'Escape') { e.preventDefault(); closeFind(true); }
});
fbox.addEventListener('pointerdown', (e) => { if (e.target === fbox) closeFind(true); });
window.addEventListener('keydown', (e) => {
const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
if (e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); openFind(); }
else if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') { e.preventDefault(); fbox.hidden ? openFind() : closeFind(true); }
});
document.getElementById('bk-findbtn')?.addEventListener('click', openFind);
}

// ---- Loading: placeholder shapes until the pieces arrive ----
const readyCheck = () => {
const d = dash.data('all');
if (d.status !== 'ok' && d.status !== 'error') return;
document.querySelectorAll('.bk.bk-loading').forEach((n) => n.classList.remove('bk-loading'));
};
dash.onData(readyCheck); readyCheck();

dash.draw('table', {
mount: (el) => {
const rerun = () => dash.draw('table');
const st = {open: new Set(), key: 'value', dir: -1, limit: Infinity};
st.f = tierF;
// Tap a column header to sort; tap again to flip.
const ths = el.closest('table') ? [...el.closest('table').querySelectorAll('thead th[data-field]')] : [];
const mark = () => ths.forEach((th) => th.setAttribute('aria-sort', th.dataset.field === st.key ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'));
ths.forEach((th) => {
th.tabIndex = 0; th.classList.add('sortable');
const go = () => { const k = th.dataset.field; if (st.key === k) st.dir = -st.dir; else { st.key = k; st.dir = k === 'value' ? -1 : 1; } mark(); rerun(); };
th.addEventListener('click', go); th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
mark();
return st;
},
update: (el, st) => {
const d = dash.data('all');
if (d.status !== 'ok') { if (d.status === 'error') el.replaceChildren(); return; }
const rows = d.data.filter(st.f.pass)
.sort((x, y) => {
const k = st.key;
if (k === 'value') { if (x.value == null || y.value == null) return (x.value == null) - (y.value == null); return st.dir * (x.value - y.value) || x.bakugan.localeCompare(y.bakugan); }
const a = String((k === 'attribute' ? (x.attribute || 'zzz') : x[k]) || ''), b = String((k === 'attribute' ? (y.attribute || 'zzz') : y[k]) || '');
if (!a !== !b) return !a - !b;
return st.dir * a.localeCompare(b) || (y.value ?? -1) - (x.value ?? -1);
});
// The Top Shelf above the table shows the 12 most valuable pieces that pass the same filters.
const filtered = st.f.active();
const prev = window.bkShelf;
window.bkShelf = {rows, filtered};
if (!prev || prev.rows.length !== rows.length || prev.filtered !== filtered || prev.rows.some((r, i) => r !== rows[i])) queueMicrotask(() => { dash.draw('shelf'); dash.draw('shelfNote'); });
// Notes stay folded away; tapping a row opens them underneath, with a button for the piece card.
const shown = rows.slice(0, st.limit);
const more = [];
if (rows.length > shown.length) {
const tr = document.createElement('tr'); tr.className = 'bk-more'; const c = document.createElement('td'); c.colSpan = 4;
const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Show all ' + rows.length;
b.addEventListener('click', (ev) => { ev.stopPropagation(); st.limit = Infinity; dash.draw('table'); });
c.append(b); tr.append(c); more.push(tr);
} else if (!rows.length) {
const tr = document.createElement('tr'); tr.className = 'bk-more'; const c = document.createElement('td'); c.colSpan = 4; c.textContent = 'No pieces match.'; tr.append(c); more.push(tr);
}
const sig = [st.f.sig(), st.key, st.dir].join('|');
const body = sig + '#' + st.limit + '#' + [...st.open].join(',') + '#' + shown.map((r) => r.id + ':' + r.value + ':' + r.finish + ':' + r.notes).join('|');
if (st.body === body && el.childElementCount) return;
st.body = body;
// Rows rise in only when the filters or sort change, never on a data refresh or a row opening.
if (motion && st.sig != null && st.sig !== sig) { el.classList.remove('bk-swap'); void el.offsetWidth; el.classList.add('bk-swap'); } else el.classList.remove('bk-swap');
st.sig = sig;
el.replaceChildren(...shown.flatMap((r) => {
const tr = document.createElement('tr'); tr.dataset.key = encodeURIComponent(r.id);
const td = (t, cls) => { const c = document.createElement('td'); if (cls) c.className = cls; c.textContent = t; return c; };
const at = document.createElement('td'); at.title = r.attribute || 'Attribute-less';
const ic = attrIcon(r.group); ic.style.background = ballBg(r);
at.append(ic, Object.assign(document.createElement('span'), {className: 'bk-atxt', textContent: r.attribute || (/rainbow/i.test(r.finish || '') ? 'Rainbow' : '—')}));
const nm = td(r.bakugan);
if (r.finish) nm.append(Object.assign(document.createElement('small'), {className: 'bk-ttr', textContent: r.finish}));
tr.append(nm, at, td(r.finish), td(r.value == null ? '—' : money(r.value), 'num'));
if (r.notes) {
tr.classList.add('has-notes');
const ni = document.createElement('span'); ni.className = 'bk-nico'; ni.title = r.notes; ni.setAttribute('aria-label', 'Notes: ' + r.notes);
ni.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h6l3 3v8h-9z"/><path d="M9.5 2.5v3h3M5.5 8.5h5M5.5 11h3.5"/></svg>';
nm.insertBefore(ni, nm.querySelector('.bk-ttr'));
}
// A thin tier-coloured edge (same colours as the Tier List) so the price breaks are easy to spot.
if (r.value != null) { const tk = r.value >= 200 ? 'S' : r.value >= 100 ? 'A' : r.value >= 50 ? 'B' : r.value >= 25 ? 'C' : r.value >= 10 ? 'D' : 'F'; tr.style.setProperty('--tc', TL[tk][0]); }
// A row opens the piece's full card.
tr.tabIndex = 0; tr.setAttribute('role', 'button'); tr.setAttribute('aria-label', r.bakugan + (r.value == null ? '' : ', ' + money(r.value)) + '. Open card');
tr.addEventListener('click', (ev) => openCard(r, ev));
tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openCard(r, ev); } });
return [tr];
}), ...more);
}
});

window.bk = {ballBg, cssBall, C, money, kind};
}
