{
const {AC, METAL, TYPES, PLURAL, money, motion, art, typeShape, typeBadge, rowsOf, mk, order, sum} = window.bkSupportViews;

// ---- Breakdown, Support side: the support pieces as bubbles, grouped by type, attribute or accent ----
{
const sec = document.getElementById('display-case');
const TYPE_C = window.BK_SUP.color;
const P=window.bkPowerMetric, powerRef=window.bkPowerReference;
const METAL_C = {Copper: '#c98552', Gold: '#e0b83c', Silver: '#c3ccd8', None: '#4a5366'};
const MODES = {
power: {label:'G-Power',key:P.supportTier,order:P.supportKeys,name:k=>P.supportTiers[k][1],color:k=>P.supportTiers[k][0]},
type: {label: 'Type', key: (r) => (TYPES.includes(r.type) ? r.type : 'Other'), order: [...TYPES, 'Other'], name: (k) => PLURAL[k] || k, color: (k) => TYPE_C[k] || '#8b96ab'},
attr: {label: 'Attribute', key: (r) => (AC[r.attribute] ? r.attribute : 'None'), order: ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'None'], name: (k) => (k === 'None' ? 'No attribute' : k), color: (k) => AC[k] || '#6b7385'},
accent: {label: 'Accent', key: (r) => (METAL[r.accent] ? r.accent : 'None'), order: ['Gold', 'Silver', 'Copper', 'None'], name: (k) => (k === 'None' ? 'No accent' : k), color: (k) => METAL_C[k]}
};
if (sec) {
// The Bakugan / Support switch, and the Support side's own grouping.
const head = sec.querySelector('.bk-fhead'), bmodes = head.querySelector('.bk-fmode');
const kind = document.createElement('div'); kind.className = 'bk-fmode bk-ksw'; kind.setAttribute('role', 'group'); kind.setAttribute('aria-label', 'Show');
kind.innerHTML = '<button type="button" data-k="bakugan" aria-pressed="true">Bakugan</button><button type="button" data-k="support" aria-pressed="false">Support</button>';
head.querySelector('h2').after(kind);
// The Support side's own grouping: by type, or all of it on one shelf. It takes the Bakugan grouping's place.
const smodes = document.createElement('div'); smodes.className = 'bk-fmode bk-smodes'; smodes.setAttribute('role', 'group'); smodes.setAttribute('aria-label', 'Group Support by');
smodes.innerHTML = '<button type="button" class="bk-icon-switch" data-sm="type" aria-pressed="true" aria-label="Type" title="Type"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="8" height="7" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/></svg><span class="bk-icon-label" aria-hidden="true">Type</span></button><button type="button" class="bk-icon-switch" data-sm="power" aria-pressed="false" aria-label="G-Power" title="G-Power"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m13 2-9 12h7l-1 8 10-12h-7z"/></svg><span class="bk-icon-label" aria-hidden="true">G-Power</span></button><button type="button" class="bk-icon-switch" data-sm="all" aria-pressed="false" aria-label="All" title="All"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="9.5" cy="10" r="2"/><circle cx="14.5" cy="10.5" r="1.5"/><circle cx="12" cy="14.5" r="2"/></svg><span class="bk-icon-label" aria-hidden="true">All</span></button>';
bmodes.after(smodes);
const mwrap = document.createElement('div'); mwrap.className = 'bk-mwrap'; bmodes.before(mwrap); mwrap.append(bmodes, smodes);
// Both switches always keep their layout box (they overlap in one grid cell), so their widths are read once and
// re-read only on resize; switching then sets a width without forcing the page to lay itself out.
const mw = new Map(), measure = () => { mw.set(bmodes, bmodes.offsetWidth); mw.set(smodes, smodes.offsetWidth); };
const fitModes = (quiet) => { if (matchMedia('(max-width:600px)').matches) { mwrap.style.width = ''; return; }
const on = sec.classList.contains('sup-on') ? smodes : bmodes;
if (!mw.get(on)) measure();
if (quiet || !motion) { mwrap.style.transition = 'none'; mwrap.style.width = mw.get(on) + 'px'; requestAnimationFrame(() => { mwrap.style.transition = ''; }); return; }
mwrap.style.width = mw.get(on) + 'px'; };
if (window.ResizeObserver) { let hw = 0; new ResizeObserver((es) => { const w = Math.round(es[0].contentRect.width); if (hw && w !== hw) mw.clear(); hw = w; }).observe(head); }
requestAnimationFrame(() => { measure(); fitModes(true); });
// Both views share one spot; switching crossfades between them.
const dcase = sec.querySelector('.bk-dcase'), stack = sec.querySelector('.bk-dstack');
const scase = document.createElement('div'); scase.className = 'bk-dcase bk-scase'; scase.setAttribute('aria-hidden', 'true');
scase.innerHTML = '<div class="bk-sfig" role="img" aria-label="Support pieces as bubbles, sized by value"><div class="bk-sbox"></div></div><aside class="bk-dside bk-sside"><div class="bk-attr"><div class="bk-donut"><svg viewBox="0 0 240 240"><g transform="translate(120,120)"></g></svg><div class="bk-dc"><div class="v"></div><div class="l"></div></div></div><div class="bk-rows"></div></div><p class="bk-sshare"></p></aside>';
stack.append(scase); scase.inert = true;
const st = {kind: 'bakugan', mode: 'type', smode: 'type', apick: new Set(), mpick: new Set(), focus: null, hover: null, nodes: new Map(), drawn: false};
const box = scase.querySelector('.bk-sbox'), g = d3.select(scase).select('.bk-donut g'), cv = scase.querySelector('.bk-dc .v'), cl = scase.querySelector('.bk-dc .l'), rowsEl = scase.querySelector('.bk-rows'), share = scase.querySelector('.bk-sshare');
// Hover works exactly as on the Bakugan bubbles: the ball under the pointer grows in place and a tip follows the
// pointer; the first click on a ball zooms into its cluster, and once zoomed a click opens the piece's card.
const sfig = scase.querySelector('.bk-sfig'), tip = document.createElement('div'); tip.className = 'bk-tip'; tip.hidden = true; sfig.append(tip);
let cur = null, fb = null, raf = 0, last = null;
// The shelf width is tracked as it changes, so drawing never has to force a layout to learn it.
if (window.ResizeObserver) new ResizeObserver((es) => { const w = Math.floor(es[0].contentRect.width); if (w && w !== st.avail) { const was = st.avail; st.avail = w; if (was && st.kind === 'support') draw(); } }).observe(sfig);
const tipFill = (r) => { if (tip._r === r) { tip.hidden = false; return; } tip._r = r; tip.replaceChildren();
const a = mk('div', null, r.name); a.style.fontWeight = '600';
tip.append(a, mk('div', 't2', [r.type, r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · ')), mk('div', null, st.smode==='power'?powerRef.rankLabel(r):r.value == null ? 'No value' : money(r.value))); tip.hidden = false; };
const placeTip = () => { raf = 0; if (!last || !cur) return; const x = last[0] - fb.left, y = last[1] - fb.top; tip.style.left = Math.max(0, Math.min(x + 14, fb.width - 240)) + 'px'; tip.style.top = Math.max(0, y - 74) + 'px'; };
box.addEventListener('pointerover', (ev) => { const b = ev.target.closest('.bk-fb'); if (!b || ev.pointerType === 'touch') return;
if (cur && cur !== b) cur.classList.remove('hot'); cur = b; b.classList.add('hot'); fb = sfig.getBoundingClientRect(); last = [ev.clientX, ev.clientY]; tipFill(b.__r); placeTip(); });
box.addEventListener('pointermove', (ev) => { last = [ev.clientX, ev.clientY]; if (cur && !raf) raf = requestAnimationFrame(placeTip); });
box.addEventListener('pointerout', (ev) => { const b = ev.target.closest('.bk-fb'); if (!b || b !== cur || (ev.relatedTarget && b.contains(ev.relatedTarget))) return; b.classList.remove('hot'); cur = null; tip.hidden = true; });
box.addEventListener('click', (ev) => { const b = ev.target.closest('.bk-fb'); if (!b) return; ev.stopPropagation(); tip.hidden = true; if (cur) { cur.classList.remove('hot'); cur = null; }
const n = st.nodes.get(b.__r.id); if (st.zoom === n.key) { if (window.bkOpen) window.bkOpen(b.__r, ev); } else zoomTo(n.key); });
smodes.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
if (st.smode === b.dataset.sm) return;
if (st.zoom) zoomTo(null);
st.smode = b.dataset.sm; st.tpick = null; st.hover=null; st.focus=null; tip.hidden=true; tip._r=null; smodes.querySelectorAll('button').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
draw();
}));
const setKind = (k, quiet) => {
const from = stack.offsetHeight;
if (back && !back.hidden) back.click();
st.kind = k; kind.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
sec.classList.toggle('sup-on', k === 'support'); fitModes(quiet); dcase.setAttribute('aria-hidden', String(k === 'support')); scase.setAttribute('aria-hidden', String(k !== 'support'));
dcase.inert = k === 'support'; scase.inert = k !== 'support';
if (k === 'support') { st.entering = true; draw(); } else if (window.dash) dash.draw('field');
// Glide the section's height from the old view to the new one.
if (!quiet && motion && from) { const act = k === 'support' ? scase : dcase, to = act.offsetHeight; stack.classList.add('anim'); stack.style.height = from + 'px'; void stack.offsetHeight; stack.style.height = to + 'px';
// The view may still be laying itself out; a resize observer keeps the glide aimed at its real height until it settles.
if (stack._ro) stack._ro.disconnect();
if (window.ResizeObserver) { stack._ro = new ResizeObserver((es) => { const h = es[0].borderBoxSize ? es[0].borderBoxSize[0].blockSize : es[0].contentRect.height; if (h && Math.abs(parseFloat(stack.style.height) - h) > 1) stack.style.height = h + 'px'; }); stack._ro.observe(act); }
clearTimeout(stack._t); stack._t = setTimeout(() => { if (stack._ro) { stack._ro.disconnect(); stack._ro = null; } stack.style.height = ''; stack.classList.remove('anim'); }, 560); }
try { localStorage.setItem('bk-bkind', k); } catch (e) {}
};
kind.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { if (st.kind !== b.dataset.k) setKind(b.dataset.k); }));
// Above the donut, the same icon filters as the Inventory: one attribute and one accent can be lit up at a time.
const achips = document.createElement('div'); achips.className = 'bk-shl'; achips.setAttribute('aria-label', 'Highlight');
scase.querySelector('.bk-sside').prepend(achips);
const buildChips = (rs) => {
const sig = rs.map((r) => r.attribute + ':' + r.accent).join(','); if (achips.__sig === sig) return; achips.__sig = sig;
const grp = (label, key, vals, icon) => { const g0 = mk('div', 'bk-afs'); g0.setAttribute('role', 'group'); g0.setAttribute('aria-label', label);
const all = mk('button', 'bk-af', 'All'); all.type = 'button'; all.dataset[key] = ''; g0.append(all);
vals.forEach((v) => { const b = mk('button', 'bk-af'); b.type = 'button'; b.dataset[key] = v; b.title = v; b.setAttribute('aria-label', v); b.append(icon(v)); g0.append(b); });
g0.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { const v = b.dataset[key], set = st[key]; if (!v) set.clear(); else if (set.has(v)) set.delete(v); else set.add(v); paint(); }));
return g0; };
const attrs = [...window.bkSchema.attributes].filter((a) => rs.some((r) => r.attribute === a)), mets = ['Gold', 'Silver', 'Copper'].filter((m) => rs.some((r) => r.accent === m));
achips.replaceChildren(grp('Attribute', 'apick', attrs, (a) => (window.bkAttrIcon ? window.bkAttrIcon(a, 18) : mk('i'))),
grp('Accent', 'mpick', mets, (m) => { const i = mk('i', 'bk-msw'); i.innerHTML = window.bkMetalIcon ? window.bkMetalIcon(m) : ''; return i; }));
};
const show = (key) => {
const gs = st.types || st.groups || [], gg = key && gs.find((x) => x.key === key), A = st.apick, M = st.mpick, a = A.size === 1 ? [...A][0] : A.size ? A.size + ' attributes' : null, m = M.size === 1 ? [...M][0] : M.size ? M.size + ' accents' : null;
const rs = (gg ? gg.rs : gs.flatMap((x) => x.rs)).filter((r) => (!A.size || A.has(r.attribute)) && (!M.size || M.has(r.accent)));
const power=st.smode==='power';
cv.textContent=power?String(rs.length):money(sum(rs)); cl.textContent=gg||a||m?[m,a,gg&&gg.name].filter(Boolean).join(' ')+(power?'':' · '+rs.length):power?'pieces':'support value'; cl.style.color = gg ? gg.color : AC[a] || METAL_C[m] || '';
};
const paint = () => {
const one = st.smode === 'all', on = one ? st.hover || st.tpick : st.hover || st.focus, sel = one ? st.tpick : st.focus;
st.nodes.forEach((n, id) => n.el.classList.toggle('dim', (!!on && (one ? MODES.type.key(n.r) : n.key) !== on) || (st.apick.size > 0 && !st.apick.has(n.r.attribute)) || (st.mpick.size > 0 && !st.mpick.has(n.r.accent))));
achips.querySelectorAll('[data-apick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.apick ? st.apick.has(b.dataset.apick) : !st.apick.size)));
achips.querySelectorAll('[data-mpick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mpick ? st.mpick.has(b.dataset.mpick) : !st.mpick.size)));
box.querySelectorAll('.bk-fg').forEach((e) => e.classList.toggle('dim', !one && !!on && e.dataset.k !== on));
box.querySelectorAll('.bk-fl').forEach((e) => e.classList.toggle('dim', !one && !!on && e.dataset.k !== on));
g.selectAll(':scope > path, :scope > .bk-donut-icon').classed('dim', (d) => !!on && d.data.key !== on).attr('transform', (d) => { if (d.data.key !== sel) return null; const [x, y] = d3.arc().innerRadius(0).outerRadius(1).centroid(d); return `translate(${(x * 6).toFixed(1)},${(y * 6).toFixed(1)})`; });
rowsEl.querySelectorAll('.bk-row').forEach((r) => r.classList.toggle('on', r.dataset.k === sel));
rowsEl.classList.toggle('picked', !!sel);
show(one ? on : st.hover || st.focus);
};
const hl = (k) => { st.hover = k; paint(); };
// Zoom: one transform on the bubble box. Scroll (or pinch) to zoom further around the pointer; zooming out past the
// cluster, Esc or the All groups button goes back. Names show under the bubbles that have room, as on the Bakugan side.
const back = sec.querySelector('.bk-fback'), fig = scase.querySelector('.bk-sfig');
const names = document.createElement('div'); names.className = 'bk-snames'; box.append(names);
const FS = 11, meas = (() => { const c = document.createElement('canvas').getContext('2d'); return (t) => { c.font = `600 ${FS}px ${getComputedStyle(box).fontFamily}`; return c.measureText(t).width + 8; }; })();
const place = () => { const k = st.ck || 1, boxes = []; names.style.setProperty('--fs', (FS / k).toFixed(3) + 'px');
(st.names || []).forEach((o) => { if (!o.w) o.w = meas(o.t.textContent); const d = 2 * o.rad * k, cx = o.x * k, cy = (o.y + o.rad * .55) * k, r = {l: cx - o.w / 2, r: cx + o.w / 2, t: cy, b: cy + FS + 5};
const ok = d >= 22 && o.w <= d * 1.6 && !boxes.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t); if (ok) boxes.push(r); o.t.classList.toggle('on', ok); }); };
const view = () => { box.style.transform = st.zoom ? `translate(${st.cx.toFixed(2)}px,${st.cy.toFixed(2)}px) scale(${st.ck.toFixed(5)})` : ''; };
const zoomTo = (key) => {
const gp = key && st.gpos && st.gpos.get(key);
st.zoom = gp ? key : null; st.focus = st.zoom;
const k = gp ? Math.min(6, Math.min(st.W / gp.w, st.H / gp.h) / 1.08) : 1; st.k = st.k0 = k;
st.tx = gp ? st.W / 2 - gp.cx * k : 0; st.ty = gp ? st.H / 2 - gp.cy * k : 0; st.ck = k; st.cx = st.tx; st.cy = st.ty;
if (st.raf) { cancelAnimationFrame(st.raf); st.raf = 0; } box.classList.remove('wheeling');
box.classList.toggle('zoomed', !!gp); view(); if (back) back.hidden = !gp;
// Only the zoomed group stays in view; its neighbours fade out instead of peeking in at the edges.
box.querySelectorAll('.bk-fg,.bk-fl').forEach((e) => e.classList.toggle('away', !!gp && e.dataset.k !== key));
box.querySelectorAll('.bk-fb').forEach((e) => { const n = e.__r && st.nodes.get(e.__r.id); e.classList.toggle('away', !!gp && !!n && n.key !== key); });
names.replaceChildren(); st.names = [];
if (gp) (st.npos || []).filter((n) => n.key === key) .sort((a,b)=>st.smode==='power'?(P.score(b.r)??-1)-(P.score(a.r)??-1):(b.r.value||0)-(a.r.value||0)).forEach((n) => {
const t = mk('span', 'bk-fn', n.r.name); t.style.setProperty('--x', n.x + 'px'); t.style.setProperty('--y', (n.y + n.rad * .55) + 'px'); names.append(t); st.names.push({...n, t, w: 0}); });
place(); paint();
};
const pick = (k) => { if (st.smode === 'all' && k !== 'all') { st.tpick = st.tpick === k ? null : k; paint(); return; } zoomTo(st.zoom === k ? null : k); };
const glide = () => { st.raf = 0; if (!st.zoom) return; const e = .22; st.ck += (st.k - st.ck) * e; st.cx += (st.tx - st.cx) * e; st.cy += (st.ty - st.cy) * e;
const done = Math.abs(st.k - st.ck) < st.k * .0005 && Math.abs(st.tx - st.cx) < .3 && Math.abs(st.ty - st.cy) < .3; if (done) { st.ck = st.k; st.cx = st.tx; st.cy = st.ty; }
view(); place(); if (!done) st.raf = requestAnimationFrame(glide); else box.classList.remove('wheeling'); };
fig.addEventListener('wheel', (ev) => {
if (!st.zoom) return; ev.preventDefault();
const bb = fig.getBoundingClientRect(), bl = box.offsetLeft, sx = ev.clientX - bb.left - bl, sy = ev.clientY - bb.top;
const dy = Math.max(-150, Math.min(150, ev.deltaY * (ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? 400 : 1)));
const k0 = st.k0 || 1, k = st.k, nk = Math.min(k0 * 5, k * Math.exp(-dy * (ev.ctrlKey ? .01 : .0018)));
if (nk < k0 * .82 || (k <= k0 * 1.001 && dy > 0)) { if (!st.closing) { st.closing = true; zoomTo(null); setTimeout(() => { st.closing = false; }, 400); } return; }
if (!box.classList.contains('wheeling')) { st.ck = st.k; st.cx = st.tx; st.cy = st.ty; box.classList.add('wheeling'); }
const kk = Math.max(k0, nk), wx = (sx - st.tx) / k, wy = (sy - st.ty) / k; st.k = kk; st.tx = sx - wx * kk; st.ty = sy - wy * kk;
if (!st.raf) st.raf = requestAnimationFrame(glide);
}, {passive: false});
if (back) back.addEventListener('click', () => { if (st.zoom) zoomTo(null); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && st.zoom && st.kind === 'support') zoomTo(null); });
fig.addEventListener('click', (e) => { if (st.zoom && (e.target === fig || e.target === box)) zoomTo(null); });
// Where a shelf border comes from, or goes to, when the grouping changes: the shelf with the same name if there is
// one, else the one All shelf, else the area all the shelves covered together.
function from(pos, key) {
if (pos.has(key)) return pos.get(key);
if (pos.has('all')) return pos.get('all');
let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
pos.forEach((p) => { l = Math.min(l, p.cx - p.w / 2); r = Math.max(r, p.cx + p.w / 2); t = Math.min(t, p.cy - p.h / 2); b = Math.max(b, p.cy + p.h / 2); });
return {cx: (l + r) / 2, cy: (t + b) / 2, w: r - l, h: b - t};
}
// All on one shelf, filling exactly the space the type shelves take, so the card keeps its height: the pieces are
// sized as large as still fits that height, and centred in it.
const layoutCache = new Map();
// Searches for the largest pieces that still fit the height, one layout per step, so it can run in idle time.
function* fillSteps(gs, avail, Ht) {
let lo = .01, hi = 3, best = null;
for (let i = 0; i < 10; i++) { const f = (lo + hi) / 2, L = window.bkSupportLayout(gs, avail, {fill: f, box: avail}); if (L.height <= Ht) { best = L; lo = f; } else hi = f; yield; }
best = best || window.bkSupportLayout(gs, avail, {fill: .01, box: avail});
const t = best.tiles[0]; if (t && Ht > t.h) { const dy = (Ht - t.h) / 2; t.nodes.forEach((n) => { n.y += dy; }); t.h = Ht; }
best.height = Math.max(best.height, Ht); return best;
}
function fillTo(gs, avail, Ht) { const it = fillSteps(gs, avail, Ht); let r; do r = it.next(); while (!r.done); return r.value; }
// While Type is showing, the All layout is worked out a step at a time when the page is idle, so switching is instant.
let warm = null;
function warmAll(key, gs, avail, Ht) {
if (layoutCache.has(key) || (warm && warm.key === key)) return;
const it = fillSteps(gs, avail, Ht), idle = window.requestIdleCallback || ((f) => setTimeout(() => f({timeRemaining: () => 8}), 50));
warm = {key};
const run = (dl) => {
if (!warm || warm.key !== key) return;
if (layoutCache.has(key)) { warm = null; return; }
do { const r = it.next(); if (r.done) { layoutCache.set(key, r.value); warm = null; return; } } while (dl.timeRemaining() > 12);
idle(run, {timeout: 1500});
};
idle(run, {timeout: 1500});
}
function draw() {
const rs = rowsOf(); if (!rs || st.kind !== 'support') return;
const power=st.smode==='power', M=power?MODES.power:MODES.type; buildChips(rs);
const amount=rows=>power?rows.length:sum(rows);
const size=power?{metric:r=>(P.score(r)??10)/5}:undefined;
sfig.setAttribute('aria-label',power?'Support pieces grouped by G-Power bonus, sized by highest comparable reading':'Support pieces as bubbles, sized by value');
const one = st.smode === 'all';
const groups = one ? (rs.length ? [{key: 'all', name: 'All Support', color: '#8b96ab', rs}] : [])
: M.order.map((k) => ({key: k, name: M.name(k), color: M.color(k), rs: rs.filter((r) => M.key(r) === k)})).filter((x) => x.rs.length);
groups.forEach(x=>{x.value=amount(x.rs);});
st.groups = groups;
// The side panel always breaks Support down by type; in All, a type there spotlights its pieces in the one cluster.
const types = one ? M.order.map((k) => ({key: k, name: M.name(k), color: M.color(k), rs: rs.filter((r) => M.key(r) === k)})).filter((x) => x.rs.length) : groups;
if(one)types.forEach(x=>{x.value=amount(x.rs);});
st.types = types;
// Support uses rectangular shelves rather than nested circular clusters.
const avail = st.avail || sfig.clientWidth || scase.clientWidth || 600;
// Layouts are cached by what shapes them, so flipping between Type and All, or back to Support, reuses them.
const lkey=st.smode+'|'+avail+'|'+JSON.stringify(rs.map(r=>[r.id,r.value,r.type,r.name,r.accent,r.attribute,r.notes,r.diecast,r.gPowerText]));
let layout = layoutCache.get(lkey);
if (!layout) {
const typeKey = 'type|' + lkey.slice(lkey.indexOf('|') + 1);
const typeL = one ? (layoutCache.get(typeKey) || window.bkSupportLayout(types, avail)) : null;
layout=one?fillTo(groups,avail,typeL.height):window.bkSupportLayout(groups,avail,size);
if (layoutCache.size > 12) layoutCache.clear();
layoutCache.set(lkey, layout);
if (one && !layoutCache.has(typeKey)) layoutCache.set(typeKey, typeL);
}
if (st.smode==='type' && rs.length) warmAll('all|' + lkey.slice(lkey.indexOf('|') + 1), [{key: 'all', name: 'All Support', color: '#8b96ab', rs}], avail, layout.height);
const W = layout.width, H = layout.height, s = 1;
box.style.width = W + 'px'; box.style.height = H + 'px';
const tiles = new Map(layout.tiles.map(t => [t.key, t]));
groups.forEach(g => {
const t = tiles.get(g.key);
g.cx = t.x + t.w / 2; g.cy = t.y + t.h / 2; g.rr = Math.max(t.w,t.h)/2;
g.w = t.w; g.h = t.h; g.top = t.y;
g.nodes = t.nodes.map(n => ({...n,x:n.x-t.w/2,y:n.y-t.h/2}));
});
const gprev = st.gpos || null;
st.W = W; st.H = H; st.gpos = new Map(groups.map(g => [g.key,{cx:g.cx,cy:g.cy,rr:g.rr,w:g.w,h:g.h}])); st.npos = [];
const seen = new Set();
// Cluster rings and labels, the Bakugan side's own parts.
const rings = new Map([...box.querySelectorAll('.bk-fg:not(.leave)')].map((e) => [e.dataset.k, e])), labs = new Map([...box.querySelectorAll('.bk-fl:not(.leave)')].map((e) => [e.dataset.k, e]));
const grown = [];
// While pieces move, each gets its own compositor layer, as on the Bakugan side, so frames move layers instead of repainting.
if (gprev && gprev.size && motion) { box.classList.add('moving'); clearTimeout(st.mt); st.mt = setTimeout(() => box.classList.remove('moving'), 1000); }
groups.forEach((g) => {
let ring = rings.get(g.key), born = false; if (!ring) { ring = document.createElement('div'); ring.className = 'bk-fg'; ring.dataset.k = g.key; ring.append(document.createElement('i')); ring.addEventListener('click', () => pick(g.key)); box.prepend(ring); born = true; }
// Switching between Type and All: a new border grows out of the shelf it replaces (or the old shelves merge into
// the new one), instead of snapping into place.
const place = () => { ring.style.setProperty('--x', g.cx.toFixed(1) + 'px'); ring.style.setProperty('--y', g.cy.toFixed(1) + 'px'); ring.style.setProperty('--d', (2 * g.rr).toFixed(1) + 'px'); ring.style.setProperty('--rw', g.w + 'px'); ring.style.setProperty('--rh', g.h + 'px'); };
if (born && gprev && gprev.size && motion) { const fr = from(gprev, g.key); ring.style.transition = 'none'; ring.classList.add('enter');
ring.style.setProperty('--x', fr.cx.toFixed(1) + 'px'); ring.style.setProperty('--y', fr.cy.toFixed(1) + 'px'); ring.style.setProperty('--rw', fr.w + 'px'); ring.style.setProperty('--rh', fr.h + 'px');
// Every new border starts from where it grows out of; one style pass after the loop commits them all at once.
grown.push([ring, place]); } else place();
rings.delete(g.key);
ring.style.setProperty('--c', g.color);
let lab = labs.get(g.key); if (!lab) { lab = document.createElement('div'); lab.className = 'bk-fl' + (gprev && gprev.size && motion ? ' enter' : ''); lab.dataset.k = g.key; lab.append(document.createElement('b'), document.createElement('small')); box.append(lab); if (lab.classList.contains('enter')) setTimeout(() => lab.classList.remove('enter'), 260); }
labs.delete(g.key);
lab.style.setProperty('--c', g.color); lab.querySelector('b').textContent = g.name; lab.querySelector('small').textContent=power?g.rs.length+' pcs':money(g.value)+' · '+g.rs.length;
lab.style.setProperty('--x', g.cx.toFixed(1) + 'px'); lab.style.setProperty('--y', (g.top + 17).toFixed(1) + 'px');
});
if (grown.length) { void box.offsetWidth; grown.forEach(([ring, place]) => { ring.style.transition = ''; place(); }); requestAnimationFrame(() => grown.forEach(([ring]) => ring.classList.remove('enter'))); }
// Borders and labels that are no longer needed fade out, the borders moving into the shelf that takes their place.
rings.forEach((e) => { if (!motion) { e.remove(); return; } const to = from(st.gpos, e.dataset.k); e.style.setProperty('--x', to.cx.toFixed(1) + 'px'); e.style.setProperty('--y', to.cy.toFixed(1) + 'px'); e.style.setProperty('--rw', to.w + 'px'); e.style.setProperty('--rh', to.h + 'px'); e.classList.add('leave'); e.style.pointerEvents = 'none'; e.dataset.k = ''; setTimeout(() => e.remove(), 850); });
labs.forEach((e) => { if (!motion) { e.remove(); return; } e.classList.add('leave'); e.dataset.k = ''; setTimeout(() => e.remove(), 450); });
let i = 0;
groups.forEach((g) => g.nodes.forEach((q) => {
const r = q.row, key = g.key; seen.add(r.id);
let n = st.nodes.get(r.id);
if (!n) {
const el = document.createElement('button'); el.type = 'button'; el.className = 'bk-fb bk-sbub' + (st.entering && motion ? ' enter' : '');
el.innerHTML = art(r); el.setAttribute('aria-label', r.name + ', ' + (r.value == null ? 'no value' : money(r.value)));
el.__r = r;
box.append(el); n = {el}; st.nodes.set(r.id, n);
}
n.key=key;n.r=r;n.el.__r=r;
n.el.setAttribute('aria-label',r.name+', '+(power?powerRef.rankLabel(r):r.value==null?'no value':money(r.value)));
const rad = q.r * s, x = g.cx + q.x * s, y = g.cy + q.y * s, c = r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab');
n.el.style.setProperty('--c', c); n.el.style.setProperty('--x', x.toFixed(1) + 'px'); n.el.style.setProperty('--y', y.toFixed(1) + 'px');
n.el.style.setProperty('--s', (rad / 50).toFixed(4)); n.el.style.setProperty('--sh', (rad / 50 * Math.min(2.2, 1 + 12 / Math.max(rad, 4))).toFixed(4)); st.npos.push({key, r, x, y, rad});
n.el.style.setProperty('--dl', st.entering ? (Math.min(i++, 60) * 12) + 'ms' : '0ms');
}));
st.nodes.forEach((n, id) => { if (!seen.has(id)) { n.el.remove(); st.nodes.delete(id); } });
if (st.zoom) zoomTo(st.zoom);
if (st.entering) { st.entering = false; requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('.bk-sbub.enter').forEach((e) => e.classList.remove('enter')))); }
// Donut and rows.
const S = 240, R = S / 2 - 6, arc = d3.arc().innerRadius(R * .64).outerRadius(R).cornerRadius(4).padAngle(.012);
const pie = d3.pie().sort(null).value((x) => x.value || .0001)(types);
const paths = g.selectAll(':scope > path').data(pie, (d) => d.data.key);
paths.exit().remove();
const all = paths.enter().append('path').on('pointerenter', (e, d) => hl(d.data.key)).on('pointerleave', () => hl(null)).on('click', (e, d) => pick(d.data.key)).merge(paths);
all.attr('fill', (d) => d.data.color);
if (motion && st.drawn) all.transition().duration(520).ease(d3.easeCubicInOut).attrTween('d', function (d) { const p = this.__d || {startAngle: d.startAngle, endAngle: d.startAngle}; const it = d3.interpolate(p, d); this.__d = d; return (t) => arc(it(t)); });
else all.attr('d', (d) => { return arc(d); }).each(function (d) { this.__d = d; });
window.bkDonutIcons(g,pie,arc,d=>d.data.key,d=>power
 ? '<rect x="7" y="7" width="86" height="86" rx="23" fill="#10151e"/><text x="50" y="52" fill="white" text-anchor="middle" dominant-baseline="middle" font-size="42" font-weight="700">'+(d.data.key==='N'?'–':d.data.key==='U'?'?':d.data.key)+'</text>'
 : typeBadge(d.data.key),motion&&st.drawn,520,true);
st.drawn = true;
const max = d3.max(types, (x) => x.value) || 1;
rowsEl.replaceChildren(...types.map((x) => {
const row = document.createElement('div'); row.className = 'bk-row'; row.dataset.k = x.key;
const dot=document.createElement('i');dot.setAttribute('aria-hidden','true');
if(power){dot.className='bk-tico';dot.style.setProperty('--c',x.color);dot.textContent=x.key==='N'?'–':x.key==='U'?'?':x.key;}
else {dot.className='bk-tsw bk-support-row-icon';dot.innerHTML=typeShape(x.key);}
const nm = document.createElement('span'); nm.textContent = x.name;
const bar = document.createElement('div'); bar.className = 'bk-bar'; const fill = document.createElement('i'); fill.style.width = (x.value / max * 100).toFixed(1) + '%'; fill.style.background = x.color; bar.append(fill);
const n = document.createElement('span'); n.className = 'n'; const b = document.createElement('b'); b.textContent=power?String(x.value):money(x.value);n.append(b,document.createTextNode(power?' pcs':' · '+x.rs.length));
row.append(dot, nm, bar, n);
row.addEventListener('pointerenter', () => hl(x.key)); row.addEventListener('pointerleave', () => hl(null)); row.addEventListener('click', () => pick(x.key));
return row;
}));
// How much of the whole collection the support pieces make up.
share.textContent=power?'* Provisional G-Powers. Highest comparable bonus; Traps are not applicable.':'';
paint();
}
window.addEventListener('resize', () => { if (st.kind === 'support') draw(); });
dash.onData(() => { if (st.kind === 'support') draw(); });
try { if (localStorage.getItem('bk-bkind') === 'support') setKind('support', true); } catch (e) {}
}
}
}
