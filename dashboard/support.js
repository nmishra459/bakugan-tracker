
{
// Support pieces (Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits) come from the Support tab. They count
// toward the collection's value and get their own section and Inventory side, but stay out of the ball views.
const INK = '#1b100b';
const AC = {Pyrus: '#ff5a3d', Aquos: '#3b8cff', Darkus: '#9b6bff', Haos: '#ffc425', Subterra: '#d08a3e', Ventus: '#2fd07a'};
const METAL = {Copper: ['#9c5a2c', '#f0b48a', '#b0703f'], Gold: ['#a8851a', '#ffe28a', '#c9a227'], Silver: ['#8d97a3', '#f4f6f9', '#a9b3bf']};
const TYPES = ['Trap', 'Battle Gear', 'Mobile Assault', 'BakuNano', 'Battle Suit'];
const PLURAL = {Trap: 'Traps', 'Battle Gear': 'Battle Gear', 'Mobile Assault': 'Mobile Assaults', BakuNano: 'BakuNano', 'Battle Suit': 'Battle Suits'};
const SEAS = ['New Vestroia', 'Gundalian Invaders', 'Mechtanium Surge'];
const money = d3.format('$,.0f'), int = d3.format(',');
const motion = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let uid = 0;
// One flat shape per type, in the attribute's colour (BakuNano are always dark grey); the accent metal as a stripe,
// and a rivet in the corner for diecast.
const art = (r) => {
const id = 'bksm' + (uid++), m = METAL[r.accent], color = r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab');
const defs = m ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".55" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient></defs>` : '';
const mt = m ? `url(#${id})` : null, o = `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`, l = `stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"`;
let b = '';
if (r.type === 'Trap') b = `<path d="M50 6 L92 50 L50 94 L8 50Z" fill="${color}" ${o}/><path d="M50 26 L72 50 L50 74 L28 50Z" fill="rgba(255,255,255,.14)" ${l}/><path d="M50 6V26M92 50H72M50 94V74M8 50H28" ${l}/>`;
else if (r.type === 'Battle Gear') b = `<rect x="16" y="56" width="14" height="28" rx="4" fill="${color}" ${o}/><rect x="70" y="56" width="14" height="28" rx="4" fill="${color}" ${o}/><path d="M6 44 L50 16 L94 44 L94 66 L50 42 L6 66Z" fill="${color}" ${o}/>` + (mt ? `<path d="M18 46 L50 26 L82 46" stroke="${mt}" stroke-width="7" fill="none" stroke-linejoin="round"/>` : `<path d="M18 46 L50 26 L82 46" ${l}/>`);
else if (r.type === 'Mobile Assault') b = `<path d="M4 66 L16 44 L84 44 L96 66 L84 86 L16 86Z" fill="${color}" ${o}/><path d="M30 44 L38 24 L64 24 L72 44Z" fill="${color}" ${o}/><path d="M16 66 H84M28 44 L22 66M72 44 L78 66M44 24 V44" ${l}/>`;
else if (r.type === 'BakuNano') b = `<rect x="24" y="8" width="52" height="84" rx="26" fill="${color}" ${o}/><rect x="26" y="43" width="48" height="14" fill="${mt || 'rgba(255,255,255,.12)'}"/><rect x="24" y="8" width="52" height="84" rx="26" fill="none" ${o}/><path d="M50 18V36M50 64V82" ${l}/>`;
else b = `<path d="M50 6 L88 18 L84 58 Q78 82 50 94 Q22 82 16 58 L12 18Z" fill="${color}" ${o}/><path d="M28 30 L50 46 L72 30M50 46V80" ${l}/>`;
const dc = r.diecast ? `<circle cx="84" cy="84" r="8" fill="#d9dee6" stroke="${INK}" stroke-width="3"/><circle cx="84" cy="84" r="2.5" fill="#8d97a3"/>` : '';
return `<svg viewBox="0 0 100 100" aria-hidden="true">${defs}${b}${dc}</svg>`;
};
window.bkSupportArt = art;
const rowsOf = () => { const d = dash.data('support'); return d && d.status === 'ok' && Array.isArray(d.data) ? d.data : null; };
const about = (r) => [r.attribute, r.accent, r.diecast ? 'Diecast' : '', r.season].filter(Boolean).join(', ');
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const token = (r) => {
const t = mk('button', 'bk-stok'); t.type = 'button'; t.title = r.name + (about(r) ? ' (' + about(r) + ')' : ''); t.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev));
const a = mk('div', 'bk-stok-art'); a.innerHTML = art(r);
t.append(a, mk('span', 'n', r.name), mk('span', 'p', r.value == null ? '' : money(r.value)));
return t;
};
const order = (a, b) => (b.value || 0) - (a.value || 0) || a.name.localeCompare(b.name);
const sum = (rs) => d3.sum(rs, (r) => r.value || 0);

// ---- header figure: how many support pieces ----
dash.draw('kSupport', (el) => { const rs = rowsOf(); el.classList.remove('dash-skeleton'); el.textContent = rs ? int(rs.length) : '—'; });

// ---- the Support section: one row per type (each type belonged to a single season) ----
dash.draw('supportShelf', (el) => {
const rs = rowsOf(); if (!rs) return;
el.classList.remove('dash-skeleton');
el.replaceChildren();
if (!rs.length) { el.append(mk('p', 'bk-sempty', 'Add pieces to the Support tab of the sheet and they show up here.')); return; }
const groups = TYPES.map((t) => ({name: PLURAL[t], rs: rs.filter((r) => r.type === t)})).concat([{name: 'Other', rs: rs.filter((r) => !TYPES.includes(r.type))}])
.map((g) => ({...g, sub: [{name: null, rs: g.rs}]}));
groups.filter((g) => g.rs.length).forEach((g) => {
const row = mk('div', 'bk-sgrp'), head = mk('div', 'bk-sgrp-h');
head.append(mk('b', null, g.name), mk('span', null, money(sum(g.rs)) + ' · ' + g.rs.length));
const body = mk('div', 'bk-sgrp-b');
g.sub.filter((s) => s.rs.length).forEach((s) => {
const box = mk('div', 'bk-stype');
if (s.name) { const h = mk('div', 'bk-stype-h'); h.append(mk('b', null, s.name), mk('span', null, money(sum(s.rs)) + ' · ' + s.rs.length)); box.append(h); }
const list = mk('div', 'bk-stoks'); s.rs.slice().sort(order).forEach((r) => list.append(token(r))); box.append(list); body.append(box);
});
row.append(head, body); el.append(row);
});
});

// ---- Inventory: a Bakugan / Support switch; the Support side is a searchable table ----
const inv = document.getElementById('all-pieces');
const isw = inv ? [...inv.querySelectorAll('[data-iside]')] : [];
let side = 'bakugan';
// Switching sides fades the old one out, swaps, and fades the new one in while the section's height glides.
const swapSide = (s) => { side = s; isw.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.iside === s))); inv.classList.toggle('side-sup', s === 'support'); if (s === 'support') dash.draw('supTable'); else { try { dash.draw('swarm'); dash.draw('tierlist'); } catch (e) {} } };
const setSide = (s, quiet) => {
try { localStorage.setItem('bk-iside', s); } catch (e) {}
if (quiet || !motion || side === s) { swapSide(s); return; }
clearTimeout(inv._t1); clearTimeout(inv._t2);
const from = inv.offsetHeight; inv.style.height = from + 'px'; inv.classList.add('bk-swapping', 'out');
inv._t1 = setTimeout(() => {
swapSide(s); inv.style.height = ''; const to = inv.offsetHeight; inv.style.height = from + 'px'; void inv.offsetHeight;
inv.classList.remove('out'); inv.style.height = to + 'px';
inv._t2 = setTimeout(() => { inv.style.height = ''; inv.classList.remove('bk-swapping'); }, 480);
}, 180);
};
isw.forEach((b) => b.addEventListener('click', () => setSide(b.dataset.iside)));
try { if (localStorage.getItem('bk-iside') === 'support' && inv) setSide('support', true); } catch (e) {}
const q = document.getElementById('bk-supq'), tchips = inv ? [...inv.querySelectorAll('[data-stype]')] : [];
let tpick = '';
tchips.forEach((b) => b.addEventListener('click', () => { tpick = tpick === b.dataset.stype || !b.dataset.stype ? '' : b.dataset.stype; tchips.forEach((x) => x.setAttribute('aria-pressed', String((x.dataset.stype || '') === tpick))); dash.draw('supTable'); }));
if (q) q.addEventListener('input', () => dash.draw('supTable'));
const shown = () => { const rs = rowsOf() || []; const s = (q && q.value || '').trim().toLowerCase();
return rs.filter((r) => (!tpick || r.type === tpick) && (!s || [r.name, r.type, r.season, r.attribute, r.accent, r.notes, r.diecast ? 'diecast' : ''].join(' ').toLowerCase().includes(s))); };
let sortK = 'value', sortD = -1;
const ths = inv ? [...inv.querySelectorAll('.bk-stable th[data-sk]')] : [];
ths.forEach((th) => th.addEventListener('click', () => { const k = th.dataset.sk; if (sortK === k) sortD = -sortD; else { sortK = k; sortD = k === 'value' ? -1 : 1; } dash.draw('supTable'); }));
dash.draw('supTable', (el) => {
if (!rowsOf()) return;
const rs = shown().sort((a, b) => { const x = a[sortK], y = b[sortK]; const c = sortK === 'value' ? (x || 0) - (y || 0) : String(x || '').localeCompare(String(y || '')); return c * sortD || a.name.localeCompare(b.name); });
ths.forEach((th) => th.setAttribute('aria-sort', th.dataset.sk === sortK ? (sortD > 0 ? 'ascending' : 'descending') : 'none'));
el.replaceChildren(...rs.map((r) => {
const tr = mk('tr'), nm = mk('td'), w = mk('span', 'bk-sname'); tr.className = 'bk-srow'; tr.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)), ic = mk('i', 'bk-snico'); ic.innerHTML = art(r);
w.append(ic, mk('span', 'bk-snm', r.name)); if (r.diecast) w.append(mk('small', 'bk-sdc', 'Diecast')); nm.append(w);
tr.append(nm, mk('td', null, r.type), mk('td', null, [r.attribute, r.accent].filter(Boolean).join(' · ')), mk('td', 'num', r.value == null ? '' : money(r.value)));
return tr;
}));
if (!rs.length) { const tr = mk('tr'), td = mk('td', 'bk-sempty', 'Nothing matches.'); td.colSpan = 4; tr.append(td); el.append(tr); }
});
// The CSV button downloads whichever side is showing.
const exp = document.getElementById('bk-export');
const cell = (v) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
if (exp) exp.addEventListener('click', async (ev) => {
if (side !== 'support') return;
ev.stopImmediatePropagation();
const rs = shown();
const head = ['#', 'Name', 'Type', 'Season', 'Attribute', 'Accent', 'Diecast', 'Notes', 'Value (USD)'];
const body = rs.map((r) => [r.num, r.name, r.type, r.season, r.attribute, r.accent, r.diecast ? 'Yes' : '', r.notes, r.value].map(cell).join(','));
const csv = '﻿' + [head.join(','), ...body, ['', 'Total', '', '', '', '', '', '', sum(rs)].join(',')].join('\r\n');
const d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const name = 'bakugan-support-' + stamp + '.csv', blob = new Blob([csv], {type: 'text/csv'});
try { const dl = await runtime.use('downloads'); if (dl) await dl.save({filename: name, data: blob}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } } catch (e) {}
}, true);


// ---- Champions, Support side: the five most valuable of each type ----
dash.draw('supChamps', (el) => {
const rs = rowsOf(); if (!rs) return;
el.classList.remove('dash-skeleton');
const TC = {Trap: '#3cc49a', 'Battle Gear': '#9b6bff', 'Mobile Assault': '#5b8cff', BakuNano: '#a9b4c4', 'Battle Suit': '#e6b450'};
const types = TYPES.filter((t) => rs.some((r) => r.type === t)).sort((a, b) => sum(rs.filter((r) => r.type === b)) - sum(rs.filter((r) => r.type === a)));
if (!types.length) { el.replaceChildren(mk('p', 'bk-sempty', 'Add pieces to the Support tab of the sheet and they show up here.')); return; }
el.replaceChildren(...types.map((t) => {
const all = rs.filter((r) => r.type === t).sort(order), top = all.slice(0, 5), max = top[0].value || 1;
const card = mk('article', 'bk-champ bk-schamp'); card.style.setProperty('--c', TC[t]);
const head = mk('header'), orb = mk('div', 'orb bk-sorb'); orb.style.setProperty('--oc', top[0].type === 'BakuNano' ? '#4a505c' : (AC[top[0].attribute] || '#8b96ab')); orb.innerHTML = art(top[0]);
const info = mk('div'); info.append(mk('h3', null, PLURAL[t]));
const tot = mk('div', 'tot'); const tb = mk('b', null, money(sum(all))); tot.append(tb, ' across ' + all.length + ' pieces'); info.append(tot);
head.append(orb, info);
const ol = mk('ol');
top.forEach((r, i) => {
const li = mk('li'); li.append(mk('span', 'rk', String(i + 1)));
const nm = mk('span', 'nm', r.name); const ex = [r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · '); if (ex) nm.append(mk('small', null, ex));
const bar = mk('div', 'bk-bar'), fill = mk('i'); fill.style.width = ((r.value || 0) / max * 100).toFixed(1) + '%'; fill.style.background = TC[t]; bar.append(fill);
li.append(nm, mk('span', 'pr', r.value == null ? '—' : money(r.value)), mk('span'), bar);
li.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)); ol.append(li);
});
card.append(head, ol); return card;
}));
});
// ---- Breakdown, Support side: the support pieces as bubbles, grouped by type, attribute or accent ----
{
const sec = document.getElementById('display-case');
const TYPE_C = {Trap: '#3cc49a', 'Battle Gear': '#9b6bff', 'Mobile Assault': '#5b8cff', BakuNano: '#a9b4c4', 'Battle Suit': '#e6b450'};
const METAL_C = {Copper: '#c98552', Gold: '#e0b83c', Silver: '#c3ccd8', None: '#4a5366'};
const MODES = {
type: {label: 'Type', key: (r) => (TYPES.includes(r.type) ? r.type : 'Other'), order: [...TYPES, 'Other'], name: (k) => PLURAL[k] || k, color: (k) => TYPE_C[k] || '#8b96ab'},
attr: {label: 'Attribute', key: (r) => (AC[r.attribute] ? r.attribute : 'None'), order: ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus', 'None'], name: (k) => (k === 'None' ? 'No attribute' : k), color: (k) => AC[k] || '#6b7385'},
accent: {label: 'Accent', key: (r) => (METAL[r.accent] ? r.accent : 'None'), order: ['Gold', 'Silver', 'Copper', 'None'], name: (k) => (k === 'None' ? 'No accent' : k), color: (k) => METAL_C[k]}
};
if (sec) {
// The Bakugan / Support switch, and the Support side's own grouping.
const head = sec.querySelector('.bk-fhead'), bmodes = head.querySelector('.bk-fmode');
const kind = document.createElement('div'); kind.className = 'bk-fmode bk-ksw'; kind.setAttribute('role', 'group'); kind.setAttribute('aria-label', 'Show');
kind.innerHTML = '<button type="button" data-k="bakugan" aria-pressed="true">Bakugan</button><button type="button" data-k="support" aria-pressed="false">Support</button>';
const smodes = document.createElement('div'); smodes.className = 'bk-fmode bk-smodes'; smodes.setAttribute('role', 'group'); smodes.setAttribute('aria-label', 'Group support by');
smodes.innerHTML = Object.entries(MODES).map(([k, m], i) => `<button type="button" data-sm="${k}" aria-pressed="${i === 0}">${m.label}</button>`).join('');
head.querySelector('h2').after(kind); bmodes.after(smodes);
// Both views share one spot; switching crossfades between them.
const dcase = sec.querySelector('.bk-dcase'), stack = sec.querySelector('.bk-dstack');
const scase = document.createElement('div'); scase.className = 'bk-dcase bk-scase'; scase.setAttribute('aria-hidden', 'true');
scase.innerHTML = '<div class="bk-sfig" role="img" aria-label="Support pieces as bubbles, sized by value"><div class="bk-sbox"></div></div><aside class="bk-dside bk-sside"><div class="bk-attr"><div class="bk-donut"><svg viewBox="0 0 240 240"><g transform="translate(120,120)"></g></svg><div class="bk-dc"><div class="v"></div><div class="l"></div></div></div><div class="bk-rows"></div></div><p class="bk-sshare"></p></aside>';
stack.append(scase); scase.inert = true;
const st = {kind: 'bakugan', mode: 'type', focus: null, hover: null, nodes: new Map(), drawn: false};
try { const m = localStorage.getItem('bk-smode'); if (MODES[m]) st.mode = m; } catch (e) {}
const box = scase.querySelector('.bk-sbox'), g = d3.select(scase).select('.bk-donut g'), cv = scase.querySelector('.bk-dc .v'), cl = scase.querySelector('.bk-dc .l'), rowsEl = scase.querySelector('.bk-rows'), share = scase.querySelector('.bk-sshare');
const tip = document.createElement('div'); tip.className = 'bk-stip'; tip.hidden = true; scase.querySelector('.bk-sfig').append(tip);
const setKind = (k, quiet) => {
const from = stack.offsetHeight;
st.kind = k; kind.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
sec.classList.toggle('sup-on', k === 'support'); dcase.setAttribute('aria-hidden', String(k === 'support')); scase.setAttribute('aria-hidden', String(k !== 'support'));
dcase.inert = k === 'support'; scase.inert = k !== 'support';
if (k === 'support') { st.entering = true; draw(); } else if (window.dash) dash.draw('field');
// Glide the section's height from the old view to the new one.
if (!quiet && motion && from) { const to = stack.offsetHeight; stack.classList.add('anim'); stack.style.height = from + 'px'; void stack.offsetHeight; stack.style.height = to + 'px';
clearTimeout(stack._t); stack._t = setTimeout(() => { stack.style.height = ''; stack.classList.remove('anim'); }, 520); }
try { localStorage.setItem('bk-bkind', k); } catch (e) {}
};
kind.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { if (st.kind !== b.dataset.k) setKind(b.dataset.k); }));
smodes.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => {
if (st.mode === b.dataset.sm) return; st.mode = b.dataset.sm; st.focus = null;
smodes.querySelectorAll('button').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
try { localStorage.setItem('bk-smode', st.mode); } catch (e) {}
draw();
}));
smodes.querySelectorAll('button').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.sm === st.mode)));
const show = (key) => {
const gs = st.groups || [], gg = key && gs.find((x) => x.key === key), tot = d3.sum(gs, (x) => x.value);
cv.textContent = money(gg ? gg.value : tot); cl.textContent = gg ? gg.name + ' · ' + gg.rs.length : 'support value'; cl.style.color = gg ? gg.color : '';
};
const paint = () => {
const on = st.hover || st.focus;
st.nodes.forEach((n, id) => n.el.classList.toggle('dim', !!on && n.key !== on));
box.querySelectorAll('.bk-sgring').forEach((e) => e.classList.toggle('dim', !!on && e.dataset.k !== on));
box.querySelectorAll('.bk-sglab').forEach((e) => e.classList.toggle('dim', !!on && e.dataset.k !== on));
g.selectAll('path').classed('dim', (d) => !!on && d.data.key !== on).attr('transform', (d) => { if (d.data.key !== st.focus) return null; const [x, y] = d3.arc().innerRadius(0).outerRadius(1).centroid(d); return `translate(${(x * 6).toFixed(1)},${(y * 6).toFixed(1)})`; });
rowsEl.querySelectorAll('.bk-row').forEach((r) => r.classList.toggle('on', r.dataset.k === st.focus));
rowsEl.classList.toggle('picked', !!st.focus);
show(st.hover || st.focus);
};
const hl = (k) => { st.hover = k; paint(); };
const pick = (k) => { st.focus = st.focus === k ? null : k; paint(); };
function draw() {
const rs = rowsOf(); if (!rs || st.kind !== 'support') return;
const M = MODES[st.mode];
const groups = M.order.map((k) => ({key: k, name: M.name(k), color: M.color(k), rs: rs.filter((r) => M.key(r) === k)})).filter((x) => x.rs.length);
groups.forEach((x) => { x.value = sum(x.rs); });
st.groups = groups;
// Bubbles: one circle per group, one ball-like disc per piece, area by value.
const W = Math.max(280, box.parentElement.clientWidth || 600), H = Math.round(Math.min(W, 600));
box.style.width = W + 'px'; box.style.height = H + 'px';
const root = d3.hierarchy({children: groups.map((x) => ({key: x.key, children: x.rs.map((r) => ({r}))}))}).sum((d) => (d.r ? Math.max(1, d.r.value || 0) : 0));
d3.pack().size([W, H]).padding((d) => (d.depth === 0 ? 18 : 3))(root);
// Trim the empty bands above and below the groups, leaving room for the labels on top.
const y0 = d3.min(root.children, (c) => c.y - c.r) - 22, y1 = d3.max(root.children, (c) => c.y + c.r) + 26;
root.each((d) => { d.y -= y0; }); box.style.height = Math.round(y1 - y0) + 'px';
const seen = new Set();
// group rings and labels
const rings = new Map([...box.querySelectorAll('.bk-sgring')].map((e) => [e.dataset.k, e])), labs = new Map([...box.querySelectorAll('.bk-sglab')].map((e) => [e.dataset.k, e]));
root.children.forEach((c) => {
const x = groups.find((q) => q.key === c.data.key);
let ring = rings.get(c.data.key); if (!ring) { ring = document.createElement('div'); ring.className = 'bk-sgring'; ring.dataset.k = c.data.key; ring.addEventListener('click', () => pick(c.data.key)); box.prepend(ring); }
rings.delete(c.data.key);
ring.style.cssText = `--c:${x.color};transform:translate(${(c.x - c.r).toFixed(1)}px,${(c.y - c.r).toFixed(1)}px);width:${(2 * c.r).toFixed(1)}px;height:${(2 * c.r).toFixed(1)}px`;
let lab = labs.get(c.data.key); if (!lab) { lab = document.createElement('div'); lab.className = 'bk-sglab'; lab.dataset.k = c.data.key; lab.append(document.createElement('b'), document.createElement('span')); box.append(lab); }
labs.delete(c.data.key);
lab.firstChild.textContent = x.name; lab.lastChild.textContent = money(x.value) + ' · ' + x.rs.length;
lab.style.cssText = `--c:${x.color};transform:translate(${c.x.toFixed(1)}px,${(c.y - c.r).toFixed(1)}px) translate(-50%,-55%)`;
});
rings.forEach((e) => e.remove()); labs.forEach((e) => e.remove());
// A label that would run into one already placed (biggest groups first) moves under its ring instead.
const placed = [];
root.children.slice().sort((a, b) => b.r - a.r).forEach((c) => {
const lab = box.querySelector(`.bk-sglab[data-k="${CSS.escape(c.data.key)}"]`); if (!lab) return;
const w = lab.offsetWidth || 120, h = 24, at = (y) => ({l: c.x - w / 2, r: c.x + w / 2, t: y - h * .55, b: y + h * .45});
let y = c.y - c.r, rc = at(y);
if (placed.some((q) => rc.l < q.r && rc.r > q.l && rc.t < q.b && rc.b > q.t)) { y = c.y + c.r + 4; rc = at(y); }
placed.push(rc); lab.style.transform = `translate(${c.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-55%)`;
});
let i = 0;
root.leaves().forEach((lf) => {
const r = lf.data.r, key = lf.parent.data.key; seen.add(r.id);
let n = st.nodes.get(r.id);
if (!n) {
const el = document.createElement('button'); el.type = 'button'; el.className = 'bk-sbub' + (st.entering && motion ? ' enter' : '');
el.innerHTML = art(r); el.setAttribute('aria-label', r.name + ', ' + (r.value == null ? 'no value' : money(r.value)));
el.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev));
el.addEventListener('pointerenter', () => { tip.hidden = false; tip.textContent = ''; const b = document.createElement('b'); b.textContent = r.name; tip.append(b, document.createTextNode(' ' + [r.type, r.attribute, r.accent].filter(Boolean).join(' · ') + (r.value == null ? '' : ' · ' + money(r.value)))); const bb = el.getBoundingClientRect(), pb = box.getBoundingClientRect(); tip.style.transform = `translate(${(bb.left - pb.left + bb.width / 2).toFixed(0)}px,${(bb.top - pb.top).toFixed(0)}px)`; });
el.addEventListener('pointerleave', () => { tip.hidden = true; });
box.append(el); n = {el}; st.nodes.set(r.id, n);
}
n.key = key;
const d = 2 * lf.r, c = r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab');
n.el.style.setProperty('--c', c); n.el.style.width = d.toFixed(1) + 'px'; n.el.style.height = d.toFixed(1) + 'px';
n.el.style.transform = `translate(${(lf.x - lf.r).toFixed(1)}px,${(lf.y - lf.r).toFixed(1)}px)`;
n.el.style.setProperty('--dl', (Math.min(i++, 60) * 12) + 'ms');
});
st.nodes.forEach((n, id) => { if (!seen.has(id)) { n.el.remove(); st.nodes.delete(id); } });
if (st.entering) { st.entering = false; requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('.bk-sbub.enter').forEach((e) => e.classList.remove('enter')))); }
// Donut and rows.
const S = 240, R = S / 2 - 6, arc = d3.arc().innerRadius(R * .64).outerRadius(R).cornerRadius(4).padAngle(.012);
const pie = d3.pie().sort(null).value((x) => x.value || .0001)(groups);
const paths = g.selectAll('path').data(pie, (d) => d.data.key);
paths.exit().remove();
const all = paths.enter().append('path').on('pointerenter', (e, d) => hl(d.data.key)).on('pointerleave', () => hl(null)).on('click', (e, d) => pick(d.data.key)).merge(paths);
all.attr('fill', (d) => d.data.color);
if (motion && st.drawn) all.transition().duration(500).attrTween('d', function (d) { const p = this.__d || {startAngle: d.startAngle, endAngle: d.startAngle}; const it = d3.interpolate(p, d); this.__d = d; return (t) => arc(it(t)); });
else all.attr('d', (d) => { return arc(d); }).each(function (d) { this.__d = d; });
st.drawn = true;
const max = d3.max(groups, (x) => x.value) || 1;
rowsEl.replaceChildren(...groups.map((x) => {
const row = document.createElement('div'); row.className = 'bk-row'; row.dataset.k = x.key;
const dot = document.createElement('i'); dot.className = 'bk-sdot'; dot.style.background = x.color;
const nm = document.createElement('span'); nm.textContent = x.name;
const bar = document.createElement('div'); bar.className = 'bk-bar'; const fill = document.createElement('i'); fill.style.width = (x.value / max * 100).toFixed(1) + '%'; fill.style.background = x.color; bar.append(fill);
const n = document.createElement('span'); n.className = 'n'; const b = document.createElement('b'); b.textContent = money(x.value); n.append(b, document.createTextNode(' · ' + x.rs.length));
row.append(dot, nm, bar, n);
row.addEventListener('pointerenter', () => hl(x.key)); row.addEventListener('pointerleave', () => hl(null)); row.addEventListener('click', () => pick(x.key));
return row;
}));
// How much of the whole collection the support pieces make up.
const sm = dash.data('summary'), bv = sm.status === 'ok' && sm.data && sm.data[0] ? sm.data[0].value || 0 : 0, tv = sum(rs);
share.textContent = bv + tv ? `${d3.format('.1%')(tv / (bv + tv))} of the collection's value, across ${rs.length} pieces.` : '';
paint();
}
window.addEventListener('resize', () => { if (st.kind === 'support') draw(); });
dash.onData(() => { if (st.kind === 'support') draw(); });
try { if (localStorage.getItem('bk-bkind') === 'support') setKind('support', true); } catch (e) {}
}
}
}
