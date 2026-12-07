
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
const t = mk('div', 'bk-stok'); t.title = r.name + (about(r) ? ' (' + about(r) + ')' : '');
const a = mk('div', 'bk-stok-art'); a.innerHTML = art(r);
t.append(a, mk('span', 'n', r.name), mk('span', 'p', r.value == null ? '' : money(r.value)));
return t;
};
const order = (a, b) => (b.value || 0) - (a.value || 0) || a.name.localeCompare(b.name);
const sum = (rs) => d3.sum(rs, (r) => r.value || 0);

// ---- header figure: how many support pieces ----
dash.draw('kSupport', (el) => { const rs = rowsOf(); el.classList.remove('dash-skeleton'); el.textContent = rs ? int(rs.length) : '—'; });

// ---- the Support section: grouped by season (then type) or by type ----
const sec = document.getElementById('support');
let by = 'season';
try { if (localStorage.getItem('bk-sgroup') === 'type') by = 'type'; } catch (e) {}
const sw = sec ? [...sec.querySelectorAll('[data-sg]')] : [];
const paintSw = () => sw.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.sg === by)));
sw.forEach((b) => b.addEventListener('click', () => { by = b.dataset.sg; paintSw(); try { localStorage.setItem('bk-sgroup', by); } catch (e) {} dash.draw('supportShelf'); }));
paintSw();
dash.draw('supportShelf', (el) => {
const rs = rowsOf(); if (!rs) return;
el.classList.remove('dash-skeleton');
el.replaceChildren();
if (!rs.length) { el.append(mk('p', 'bk-sempty', 'Add pieces to the Support tab of the sheet and they show up here.')); return; }
const groups = by === 'type'
? TYPES.map((t) => ({name: PLURAL[t], rs: rs.filter((r) => r.type === t), sub: [{name: null, rs: rs.filter((r) => r.type === t)}]}))
: [...SEAS, ''].map((s) => { const sr = rs.filter((r) => (SEAS.includes(r.season) ? r.season : '') === s);
return {name: s || 'Other', rs: sr, sub: TYPES.map((t) => ({name: PLURAL[t], rs: sr.filter((r) => r.type === t)})).concat([{name: 'Other', rs: sr.filter((r) => !TYPES.includes(r.type))}])}; });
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
const setSide = (s) => { side = s; isw.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.iside === s))); inv.classList.toggle('side-sup', s === 'support'); try { localStorage.setItem('bk-iside', s); } catch (e) {} if (s === 'support') dash.draw('supTable'); };
isw.forEach((b) => b.addEventListener('click', () => setSide(b.dataset.iside)));
try { if (localStorage.getItem('bk-iside') === 'support' && inv) setSide('support'); } catch (e) {}
const q = document.getElementById('bk-sq'), tchips = inv ? [...inv.querySelectorAll('[data-stype]')] : [];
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
const tr = mk('tr'), nm = mk('td'), w = mk('span', 'bk-sname'), ic = mk('i', 'bk-sico'); ic.innerHTML = art(r);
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
}
