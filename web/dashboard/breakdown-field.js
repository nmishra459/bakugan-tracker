{
const {money, motion, openCard, failed, tipFor, tipFill, tipMove, SEAS, SUBS, SEASON_C, TL} = window.bkCore;
const {C, ballBg, ball} = window.bkBallArt;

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
sec.querySelectorAll('.bk-dv').forEach((v) => { const on = v.dataset.v === (st.mode === 'all' ? 'attr' : st.mode); v.classList.toggle('on', on); v.setAttribute('aria-hidden', String(!on)); });
st.btns.forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
if (st.zoom && st.zoomTo) st.zoomTo(null);
dash.draw('field');
}, {signal: st.ac.signal}));
if (st.back) st.back.addEventListener('click', () => st.zoomTo && st.zoomTo(null), {signal: st.ac.signal});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.zoom && st.zoomTo) st.zoomTo(null); }, {signal: st.ac.signal});
// The attribute panel beside the case: hovering an attribute spotlights its cluster, clicking zooms into it.
window.addEventListener('bk:soft', () => { if (st.paint) st.paint(); }, {signal: st.ac.signal});
window.addEventListener('bk:attrhl', (e) => { if (!st.paint) return; st.hover = e.detail || null; st.paint(); }, {signal: st.ac.signal});
window.addEventListener('bk:attrzoom', (e) => { if (!st.zoomTo || st.mode === 'all') return; st.zoomTo(st.zoom === e.detail ? null : e.detail); }, {signal: st.ac.signal});
return st;
},
update: (el, st) => {
const d = dash.data('all');
if (failed(el, d, 'The pieces could not load.')) return;
// Nothing changed (same width, grouping and pieces): keep the layout as it is rather than working it out again.
const fkey = JSON.stringify([el.parentElement.clientWidth, st.mode, d.data.map((r) => [r.id, r.bakugan, r.attribute, r.group, r.tab, r.season, r.finish, r.notes, r.value, r.gPowerText])]);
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
else if(st.mode==='power') defsG=window.bkPowerMetric.keys.map(k=>({key:k,label:window.bkPowerMetric.tiers[k][1],color:window.bkPowerMetric.tiers[k][0],test:r=>window.bkPowerMetric.tier(r)===k}));
else if (st.mode === 'mold') {
const cnt = d3.rollup(pieces, (v) => v.length, (r) => window.bkMold(r.bakugan));
const big = [...cnt].filter(([, n]) => n >= 4).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([m]) => m);
const bigSet = new Set(big);
defsG = big.map((m) => { const top = pieces.filter((r) => window.bkMold(r.bakugan) === m).sort((a, b) => (b.value || 0) - (a.value || 0))[0];
return {key: 'm:' + m, label: m, color: C[top.group] || C.Other, test: (r) => window.bkMold(r.bakugan) === m}; });
defsG.push({key: 'm:~other', label: 'Other molds', color: '#8b96ab', test: (r) => !bigSet.has(window.bkMold(r.bakugan))});
} else if (st.mode === 'all') defsG = [{key: 'all', label: 'All Bakugan', color: '#8b96ab', test: () => true}];
else defsG = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'Attribute-less'].map((g) => ({key: g, label: g, color: C[g] || C.Other, test: (r) => r.group === g}));
groups = defsG.map((g) => ({...g, items: pieces.filter(g.test)})).filter((g) => g.items.length);

// ---- layout: pack each cluster round, then pack the clusters round too (room under each for its label) ----
const wt = (r) => Math.pow(Math.max(st.mode==='power'?(window.bkPowerMetric.score(r)??150)/5:r.value||0,3),.85);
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
lab.querySelector('b').textContent = g.label; lab.querySelector('small').textContent = st.mode==='power'?g.items.length+' pcs':money(g.total)+' · '+g.items.length;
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
// In the one-cluster view, the attribute panel spotlights that attribute's balls within it.
const one = st.mode === 'all', focus = one ? st.hover : st.zoom || st.hover;
st.balls.forEach((b) => { const n = b.__n; b.classList.toggle('dim', !!(focus && (one ? n.r.group : n.g.key) !== focus)); b.classList.toggle('soft', !!(soft && !soft(n.r))); });
if (one) { st.gEls.forEach((e) => e.classList.remove('dim')); st.lEls.forEach((e) => e.classList.remove('dim')); return; }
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
}
