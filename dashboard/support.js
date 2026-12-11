
{
// Support pieces (Traps, Battle Gear, Mobile Assaults, BakuNano, Battle Suits, Mechtogans) come from the Support tab. They count
// toward the collection's value and get their own section and Inventory side, but stay out of the ball views.
const INK = '#1b100b';
const AC = {Pyrus: '#ff5a3d', Aquos: '#3b8cff', Darkus: '#9b6bff', Haos: '#ffc425', Subterra: '#d08a3e', Ventus: '#2fd07a'};
const METAL = {Copper: ['#9c5a2c', '#f0b48a', '#b0703f'], Gold: ['#a8851a', '#ffe28a', '#c9a227'], Silver: ['#8d97a3', '#f4f6f9', '#a9b3bf']};
const TYPES = window.BK_SUP.types;
// A row of toggle chips: several at once, All clears them. Returns the live set of picks.
const multi = (btns, key, onchange) => { const set = new Set();
btns.forEach((b) => b.addEventListener('click', () => { const v = b.dataset[key]; if (!v) set.clear(); else if (set.has(v)) set.delete(v); else set.add(v);
btns.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset[key] ? set.has(x.dataset[key]) : !set.size))); onchange(); }));
return set; };
// Accent symbol: a faceted hex nut in the metal's own three tones, lit from the top left.
const metalIcon = (m) => { const [dk, lt, md] = METAL[m] || METAL.Silver, P = (a, r) => [12 + r * Math.cos(a), 12 + r * Math.sin(a)];
const ang = [0, 1, 2, 3, 4, 5].map((k) => (k * 60 - 90) * Math.PI / 180), o = ang.map((a) => P(a, 10.5)), n = ang.map((a) => P(a, 5.6));
const tone = [lt, md, dk, dk, md, lt], f = (pts) => pts.map((q) => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(' ');
let svg = '<svg viewBox="0 0 24 24" aria-hidden="true">';
for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; svg += `<polygon points="${f([o[k], o[j], n[j], n[k]])}" fill="${tone[k]}"/>`; }
svg += `<polygon points="${f(n)}" fill="${md}"/><polygon points="${f([n[5], n[0], n[1], P(0, 0)])}" fill="${lt}" opacity=".55"/><circle cx="12" cy="12" r="2.1" fill="${dk}"/></svg>`;
return svg; };
window.bkMetalIcon = metalIcon;
document.querySelectorAll('.bk-msw[data-m]').forEach((i) => { i.innerHTML = metalIcon(i.dataset.m); });
// Attribute chips outside the Bakugan filters borrow the Bakugan chips' ball icons.
const paintIcons = (root) => root && root.querySelectorAll('.bk-af .bk-aico[data-icon]').forEach((di) => { if (di.__p) return; const src = document.querySelector(`#all-pieces .bk-stick .bk-af[data-attr="${di.dataset.icon}"] .bk-aico`);
if (src && src.getAttribute('style')) { di.setAttribute('style', src.getAttribute('style')); di.__p = true; } else di.style.background = AC[di.dataset.icon]; });

const PLURAL = window.BK_SUP.plural;
const SEAS = ['New Vestroia', 'Gundalian Invaders', 'Mechtanium Surge'];
const money = d3.format('$,.0f'), int = d3.format(',');
const motion = !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let uid = 0;
// One flat shape per type, in the attribute's colour (BakuNano are always dark grey); the accent metal as a stripe.
const art = (r) => {
const id = 'bksm' + (uid++), m = METAL[r.accent], color = r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab');
const defs = m ? `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m[0]}"/><stop offset=".55" stop-color="${m[1]}"/><stop offset="1" stop-color="${m[2]}"/></linearGradient></defs>` : '';
const mt = m ? `url(#${id})` : null, o = `stroke="${INK}" stroke-width="4" stroke-linejoin="round"`, l = `stroke="${INK}" stroke-width="2.6" stroke-linecap="round" fill="none"`;
let b = '';
if (r.type === 'Trap') b = `<path d="M50 6 L92 50 L50 94 L8 50Z" fill="${color}" ${o}/><path d="M50 26 L72 50 L50 74 L28 50Z" fill="rgba(255,255,255,.14)" ${l}/><path d="M50 6V26M92 50H72M50 94V74M8 50H28" ${l}/>`;
else if (r.type === 'Battle Gear') b = `<rect x="16" y="56" width="14" height="28" rx="4" fill="${color}" ${o}/><rect x="70" y="56" width="14" height="28" rx="4" fill="${color}" ${o}/><path d="M6 44 L50 16 L94 44 L94 66 L50 42 L6 66Z" fill="${color}" ${o}/>` + (mt ? `<path d="M18 46 L50 26 L82 46" stroke="${mt}" stroke-width="7" fill="none" stroke-linejoin="round"/>` : `<path d="M18 46 L50 26 L82 46" ${l}/>`);
else if (r.type === 'Mobile Assault') b = `<path d="M4 66 L16 44 L84 44 L96 66 L84 86 L16 86Z" fill="${color}" ${o}/><path d="M30 44 L38 24 L64 24 L72 44Z" fill="${color}" ${o}/><path d="M16 66 H84M28 44 L22 66M72 44 L78 66M44 24 V44" ${l}/>`;
else if (r.type === 'BakuNano') b = `<rect x="24" y="8" width="52" height="84" rx="26" fill="${color}" ${o}/><rect x="26" y="43" width="48" height="14" fill="${mt || 'rgba(255,255,255,.12)'}"/><rect x="24" y="8" width="52" height="84" rx="26" fill="none" ${o}/><path d="M50 18V36M50 64V82" ${l}/>`;
else if (r.type === 'Mechtogan') b = `<path d="M14 34 L24 8 L38 26 L62 26 L76 8 L86 34 L88 66 L70 92 L30 92 L12 66Z" fill="${color}" ${o}/><path d="M26 46 L74 46 L68 60 L32 60Z" fill="${mt || 'rgba(255,255,255,.2)'}" ${l}/><path d="M50 26V40M38 76H62M24 8 L30 30M76 8 L70 30" ${l}/>`;
else b = `<path d="M50 6 L88 18 L84 58 Q78 82 50 94 Q22 82 16 58 L12 18Z" fill="${color}" ${o}/><path d="M28 30 L50 46 L72 30M50 46V80" ${l}/>`;
return `<svg viewBox="0 0 100 100" aria-hidden="true">${defs}${b}</svg>`;
};
window.bkSupportArt = art;
// Cascade: the first rows of a list or table pop in one after another (later ones arrive together), used whenever a
// table or tier list comes into view through a switch. Only opacity and a small lift are animated, so it stays smooth.
// The delays come from each row's place in the list, so rows that are drawn a moment later still cascade.
window.bkCascade = (host) => { if (!host || !motion) return;
host.classList.remove('bk-cas'); void host.offsetWidth; host.classList.add('bk-cas'); clearTimeout(host._cas); host._cas = setTimeout(() => host.classList.remove('bk-cas'), 900); };
// Type filters show each type's shape in its donut colour instead of words.
const TYPE_SW = window.BK_SUP.color;
const typeUris = new Map();
const typeUri = t => {
 if (!typeUris.has(t)) {
  // Use the existing type silhouette on a contrasting badge, not the slice's own flat fill.
  const color = TYPE_SW[t] || '#8b96ab';
  const shape = art({type:t}).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')
   .replaceAll('#8b96ab',color).replaceAll('#4a505c',color)
   .replace(/fill="rgba\(255,255,255,([.\d]+)\)"/g,'fill="#ffffff" fill-opacity="$1"');
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#222936" stroke="#131923" stroke-width="4"/><circle cx="50" cy="50" r="39" fill="none" stroke="#ffffff" stroke-opacity=".18" stroke-width="2"/><g transform="translate(14 14) scale(.72)">'+shape+'</g></svg>';
  typeUris.set(t,'data:image/svg+xml;base64,'+btoa(svg));
 }
 return typeUris.get(t);
};
document.querySelectorAll('.bk-af[data-stype]:not([data-stype=""]),.bk-af[data-ctype]:not([data-ctype=""])').forEach((b) => {
const t = b.dataset.stype || b.dataset.ctype, i = document.createElement('i'); i.className = 'bk-tsw';
i.innerHTML = art({type: t}).split('#8b96ab').join(TYPE_SW[t]).split('#4a505c').join(TYPE_SW[t]);
const lab = b.textContent.trim() || t; b.title = lab; b.setAttribute('aria-label', lab); b.replaceChildren(i); });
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
dash.draw('kSupport', (el) => { const rs = rowsOf(); el.classList.remove('dash-skeleton'); el.textContent = rs ? int(rs.length) : '—';
// A category with no pieces yet (Mechtogans, say) keeps its filter hidden until one is added.
if (rs) document.querySelectorAll('.bk-af[data-stype]:not([data-stype=""]),.bk-af[data-ctype]:not([data-ctype=""])').forEach((b) => { b.hidden = !rs.some((r) => r.type === (b.dataset.stype || b.dataset.ctype)); }); });

// ---- Inventory: a Bakugan / Support switch; the Support side is a searchable table ----
const inv = document.getElementById('all-pieces');
const isw = inv ? [...inv.querySelectorAll('[data-iside]')] : [];
let side = 'bakugan';
// Switching sides crossfades: the old side stays where it is and fades out over the new one as it fades in,
// while the section's height glides from one to the other.
const swapSide = (s) => { side = s; isw.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.iside === s))); inv.classList.toggle('side-sup', s === 'support'); if (s === 'support') { dash.draw('supTable'); dash.draw('supSwarm'); dash.draw('supTiers'); } else { try { dash.draw('swarm'); dash.draw('tierlist'); } catch (e) {} } };
const ghosts = [];
const clearGhosts = () => { ghosts.splice(0).forEach((e) => { e.classList.remove('bk-ghost'); ['display', 'position', 'top', 'left', 'width', 'margin', 'opacity', 'z-index'].forEach((k) => e.style.removeProperty(k)); }); };
const setSide = (s, quiet) => {
try { localStorage.setItem('bk-iside', s); } catch (e) {}
if (quiet || !motion || side === s) { swapSide(s); return; }
clearTimeout(inv._t2); clearGhosts(); inv.querySelectorAll('.bk-in').forEach((e) => e.classList.remove('bk-in'));
const ib = inv.getBoundingClientRect(), from = inv.offsetHeight;
// Pin what's showing now in place, out of the flow, so the new side can fade in underneath it.
const outs = [...inv.children].filter((e) => !e.classList.contains('bk-ihead') && e.offsetHeight > 0 && getComputedStyle(e).display !== 'none');
const pos = outs.map((e) => [e.getBoundingClientRect(), getComputedStyle(e).display]);
outs.forEach((e, i) => { const [r, d] = pos[i]; e.classList.add('bk-ghost'); ghosts.push(e);
e.style.setProperty('display', d, 'important'); e.style.setProperty('position', 'absolute', 'important'); e.style.setProperty('top', (r.top - ib.top) + 'px', 'important');
e.style.setProperty('left', (r.left - ib.left) + 'px', 'important'); e.style.setProperty('width', r.width + 'px', 'important'); e.style.setProperty('margin', '0', 'important'); e.style.setProperty('z-index', '3'); });
inv.style.height = from + 'px'; inv.classList.add('bk-swapping');
swapSide(s);
const ins = [...inv.children].filter((e) => !e.classList.contains('bk-ihead') && !e.classList.contains('bk-ghost') && !e.hidden && (s === 'support' ? e.classList.contains('bk-sinv') : !e.classList.contains('bk-sinv')));
const list = s === 'support' ? inv.querySelector('.bk-spv:not([hidden]) :is(.bk-stl, tbody)') : inv.querySelector('.bk-pv:not([hidden]) :is(.bk-tl, tbody)');
window.bkCascade(list);
ins.forEach((e) => e.classList.add('bk-in'));
inv.style.height = ''; const to = inv.offsetHeight; inv.style.height = from + 'px'; void inv.offsetHeight;
requestAnimationFrame(() => { inv.style.height = to + 'px'; ghosts.forEach((e) => e.style.setProperty('opacity', '0')); ins.forEach((e) => e.classList.remove('bk-in')); });
inv._t2 = setTimeout(() => { inv.style.height = ''; inv.classList.remove('bk-swapping'); clearGhosts(); }, 460);
};
isw.forEach((b) => b.addEventListener('click', () => setSide(b.dataset.iside)));
try { if (localStorage.getItem('bk-iside') === 'support' && inv) setSide('support', true); } catch (e) {}
const q = document.getElementById('bk-supq'), tchips = inv ? [...inv.querySelectorAll('[data-stype]')] : [];
const tpick = new Set();
// Attributes work like the Bakugan side's: several at once, All clears them. The chips borrow the Bakugan chips' ball icons.
const achips = inv ? [...inv.querySelectorAll('[data-sattr]')] : [], apick = new Set(), mpick = multi(inv ? [...inv.querySelectorAll('[data-sacc]')] : [], 'sacc', () => { dash.draw('supTable'); dash.draw('supSwarm'); dash.draw('supTiers'); });
const paintA = () => achips.forEach((b) => { const a = b.dataset.sattr; if (!a || b.__painted) return; const src = document.querySelector(`#all-pieces .bk-stick .bk-af[data-attr="${a}"]`), si = src && src.querySelector('.bk-aico'), di = b.querySelector('.bk-aico');
if (src && src.style.getPropertyValue('--c')) { b.style.setProperty('--c', src.style.getPropertyValue('--c')); b.__painted = true; } else b.style.setProperty('--c', AC[a]);
if (si && di && si.getAttribute('style')) di.setAttribute('style', si.getAttribute('style')); else if (di) di.style.background = AC[a]; });
achips.forEach((b) => b.addEventListener('click', () => { const a = b.dataset.sattr; if (!a) apick.clear(); else if (apick.has(a)) apick.delete(a); else apick.add(a);
achips.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.sattr ? apick.has(x.dataset.sattr) : !apick.size))); dash.draw('supTable'); dash.draw('supSwarm'); dash.draw('supTiers'); }));
tchips.forEach((b) => b.addEventListener('click', () => { const t = b.dataset.stype; if (!t) tpick.clear(); else if (tpick.has(t)) tpick.delete(t); else tpick.add(t); tchips.forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.stype ? tpick.has(x.dataset.stype) : !tpick.size))); dash.draw('supTable'); dash.draw('supSwarm'); dash.draw('supTiers'); }));
if (q) { let qt = 0; q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { dash.draw('supTable'); dash.draw('supSwarm'); dash.draw('supTiers'); }, 140); }); }
const shown = () => { const rs = rowsOf() || []; const s = (q && q.value || '').trim().toLowerCase();
paintA(); return rs.filter((r) => (!tpick.size || tpick.has(r.type)) && (!apick.size || apick.has(r.attribute)) && (!mpick.size || mpick.has(r.accent)) && (!s || [r.name, r.type, r.season, r.attribute, r.accent, r.notes, r.diecast ? 'diecast' : ''].join(' ').toLowerCase().includes(s))); };
let sortK = 'value', sortD = -1;
const ths = inv ? [...inv.querySelectorAll('.bk-stable th[data-sk]')] : [];
ths.forEach((th) => th.addEventListener('click', () => { const k = th.dataset.sk; if (sortK === k) sortD = -sortD; else { sortK = k; sortD = k === 'value' ? -1 : 1; } dash.draw('supTable'); }));
dash.draw('supTable', (el) => {
if (!rowsOf()) return;
const rs = shown().sort((a, b) => { const x = a[sortK], y = b[sortK]; const c = sortK === 'value' ? (x || 0) - (y || 0) : String(x || '').localeCompare(String(y || '')); return c * sortD || a.name.localeCompare(b.name); });
ths.forEach((th) => th.setAttribute('aria-sort', th.dataset.sk === sortK ? (sortD > 0 ? 'ascending' : 'descending') : 'none'));
el.replaceChildren(...rs.map((r) => {
const tr = mk('tr'), nm = mk('td'), w = mk('span', 'bk-sname'); tr.className = 'bk-srow'; tr.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev));
w.append(mk('span', 'bk-snm', r.name)); nm.append(w);
const ty = mk('td'), tw0 = mk('span', 'bk-scell'), ti = mk('i', 'bk-tsw'); ti.innerHTML = art({type: r.type}).split('#8b96ab').join(TYPE_SW[r.type] || '#8b96ab').split('#4a505c').join(TYPE_SW[r.type] || '#8b96ab'); tw0.append(ti, mk('span', null, r.type)); ty.append(tw0);
const at = mk('td'), aw = mk('span', 'bk-scell');
if (r.attribute) { aw.append(window.bkAttrIcon ? window.bkAttrIcon(r.attribute, 16) : mk('i'), mk('span', null, r.attribute)); }
if (r.accent) { const mi = mk('i', 'bk-msw'); mi.innerHTML = metalIcon(r.accent); aw.append(mi, mk('span', null, r.accent)); }
if (!r.attribute && !r.accent) aw.append(mk('span', 'bk-mut', '—')); at.append(aw);
tr.append(nm, ty, at, mk('td', 'num', r.value == null ? '' : money(r.value)));
return tr;
}));
if (!rs.length) { const tr = mk('tr'), td = mk('td', 'bk-sempty', 'Nothing matches.'); td.colSpan = 4; tr.append(td); el.append(tr); }
});
// The Support side's price spread: every support piece placed by price, in its own price bands, following the
// search and type filter. Same parts as the Bakugan spread, so it moves and fades the same way.
const SB = [[0, 3, 'Under $3'], [3, 6, '$3–5'], [6, 10, '$6–9'], [10, 15, '$10–14'], [15, Infinity, '$15+']], SK = ['F', 'D', 'C', 'B', 'A'];
const discBg = (r) => `color-mix(in srgb,${r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab')} 22%,var(--support-disc-base,#0f1626))`;
dash.draw('supSwarm', {
mount: () => ({pos: new Map(), balls: new Map(), p: false}),
update: (el, st) => {
const allR = (rowsOf() || []).filter((r) => r.value != null && r.value > 0); if (!rowsOf()) return;
// Hidden until the Support side is picked: it is drawn then, at its real width.
if (!el.clientWidth) return;
el.classList.remove('dash-skeleton');
if (!allR.length) { el.replaceChildren(mk('p', 'bk-sempty', 'Add prices to the Support tab and they spread out here.')); st.svg = null; return; }
const rows = shown().filter((r) => r.value != null && r.value > 0), act = rows.length !== allR.length;
const W = el.clientWidth || 600;
// Identical prices have identical x coordinates on a log plot. A densely repeated price
// cannot fit in the fixed-height swarm without collisions; use the existing strip view.
const priceCounts = new Map();
rows.forEach(r => priceCounts.set(r.value, (priceCounts.get(r.value) || 0) + 1));
const crowded = Math.max(0, ...priceCounts.values()) >= 24;
const narrow = W < 560 || crowded;
const sig = rows.map(r => r.id).join(','), dataKey = W + '|' + narrow + '|' + allR.map(r => JSON.stringify([r.id,r.value,r.attribute,r.accent,r.type,r.name,r.diecast])).join(',');
if (st.dataKey === dataKey && st.sig === sig && el.childElementCount) return;
const refilter = st.dataKey === dataKey && st.sig !== sig, fresh = st.dataKey !== dataKey; st.dataKey = dataKey; st.sig = sig;
const bandOf = (i) => rows.filter((r) => r.value >= SB[i][0] && r.value < SB[i][1]);
const tot = sum(rows), share = (v) => (tot ? ' · ' + Math.round(v / tot * 100) + '%' : '');
const med = rows.length ? d3.median(rows, (r) => r.value) : null;
if (narrow) {
st.svg = null; st.balls = new Map(); st.pos = new Map();
const wrap = mk('div', 'bk-strips' + (motion && (refilter || !st.p) ? ' bk-refade' : ''));
SB.map((b, i) => i).reverse().forEach((i) => {
const rs = bandOf(i).sort(order), band = mk('div', 'bk-band' + (rs.length ? '' : ' empty')), h = mk('div', 'h');
const n = mk('span', 'n', SK[i] + '  ' + SB[i][2]); n.style.color = ['#b197fc','#74c0fc','#8ce99a','#ffd43b','#ffa94d'][i]; if (med != null && med >= SB[i][0] && med < SB[i][1]) n.append(mk('em', null, 'median ' + money(med)));
h.append(n, mk('span', 'k', rs.length + ' pcs' + share(sum(rs))), mk('b', null, rs.length ? money(sum(rs)) : '—'));
const dots = mk('div', 'dots');
rs.forEach((r) => { const d = mk('button', 'bk-ballc bk-sdisc'); d.type = 'button'; d.style.background = discBg(r); d.innerHTML = art(r); d.title = r.name + ' · ' + money(r.value); d.setAttribute('aria-label', d.title); d.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)); dots.append(d); });
band.append(h, dots); wrap.append(band);
});
el.replaceChildren(wrap); st.p = true; return;
}
const SH = 220, BH = 62, H = SH + BH, m = {l: 10, r: 10, t: 26}, yTop = m.t, yBot = SH - 16, cy = (yTop + yBot) / 2;
const lo = Math.max(.8, d3.min(allR, (r) => r.value) * .7), hi = Math.max(d3.max(allR, (r) => r.value) * 1.25, 24);
const x = d3.scaleLog().domain([lo, hi]).range([m.l, W - m.r]).clamp(true), edges = [lo, 3, 6, 10, 15, hi];
if (fresh || !st.svg || !el.contains(st.svg)) {
st.pos = new Map(); st.balls = new Map();
let s = `<div class="bk-sw" style="height:${H}px"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="Every support piece placed by price">`;
SB.forEach((b, i) => { if (i) s += `<line x1="${x(edges[i])}" x2="${x(edges[i])}" y1="${yTop - 4}" y2="${SH - 4}" class="sw-sep"/>`; });
s += `<line x1="${m.l}" x2="${W - m.r}" y1="${SH - 4}" y2="${SH - 4}" class="sw-axis"/>`;
s += `<g class="md" opacity="0"><line y1="${yTop - 6}" y2="${yBot}" class="sw-md"/><text x="5" y="${yTop - 10}" font-size="12" class="sw-mdt">median</text></g>`;
SB.forEach((b, i) => { const cx = (x(edges[i]) + x(edges[i + 1])) / 2;
s += `<text x="${cx}" y="${SH + 12}" text-anchor="middle" font-size="12" class="sw-lab"><tspan class="sw-tk">${SK[i]}</tspan>  ${b[2]}</text>`;
s += `<text class="zv sw-v" data-i="${i}" x="${cx}" y="${SH + 35}" text-anchor="middle" font-size="19"></text>`;
s += `<text x="${cx}" y="${SH + 53}" text-anchor="middle" font-size="12" class="sw-lab"><tspan class="zk" data-i="${i}"></tspan> pieces<tspan class="zp" data-i="${i}"></tspan></text>`; });
s += '</svg><div class="bk-swb" style="height:' + SH + 'px"></div></div>';
el.innerHTML = s; st.svg = el.querySelector('svg'); st.layer = el.querySelector('.bk-swb');
if (motion) el.firstElementChild.classList.add('bk-fadein');
st.layer.addEventListener('click', (ev) => { const b = ev.target.closest('.bk-sb'); if (!b || b.classList.contains('out')) return; window.bkOpen && window.bkOpen(b.__r, ev); });
}
SB.forEach((b, i) => { const rs = bandOf(i), v = sum(rs);
st.svg.querySelector(`.zv[data-i="${i}"]`).textContent = rs.length ? money(v) : '—';
st.svg.querySelector(`.zk[data-i="${i}"]`).textContent = String(rs.length);
st.svg.querySelector(`.zp[data-i="${i}"]`).textContent = v ? share(v) : ''; });
const mg = d3.select(st.svg).select('.md');
if (med != null) { (motion && st.mx != null ? mg.transition().duration(700).ease(d3.easeCubicInOut) : mg.interrupt()).attr('transform', `translate(${x(med)},0)`).attr('opacity', 1); st.mx = x(med); } else mg.attr('opacity', 0);
// Sized by value, larger when fewer are shown so the chart stays full.
const vmax = d3.max(allR, (r) => r.value), rad0 = (r) => Math.max(5, 7.5 * (.75 + .9 * Math.sqrt(r.value / vmax)));
const area = d3.sum(rows, (r) => Math.PI * rad0(r) * rad0(r)) || 1, plot = (W - m.l - m.r) * (yBot - yTop);
let k = Math.max(1, Math.min(2.6, Math.sqrt(plot * .14 / area))), nodes;
for (let t = 0; t < 5; t++) {
nodes = rows.map((r) => { const q = st.pos.get(r.id); return {r, rad: rad0(r) * k, x: q ? q.x : x(r.value), y: q ? q.y : cy}; });
const sim = d3.forceSimulation(nodes).alphaDecay(.04).force('x', d3.forceX((n) => x(n.r.value)).strength(.3)).force('y', d3.forceY(cy).strength(.12)).force('c', d3.forceCollide((n) => n.rad + .8).iterations(3)).stop();
for (let i = 0; i < 130; i++) sim.tick();
const over = nodes.filter((n) => n.y - n.rad < yTop - 2 || n.y + n.rad > yBot + 2).length;
if (k === 1 || over <= Math.max(1, nodes.length * .02)) break; k = Math.max(1, k * .82);
}
const seen = new Set(), animate = motion && refilter, pops = [];
if (animate) { st.layer.classList.add('moving'); clearTimeout(st.mt); st.mt = setTimeout(() => st.layer.classList.remove('moving'), 1000); }
nodes.forEach((n) => {
const y = Math.max(yTop + n.rad, Math.min(yBot - n.rad, n.y)); st.pos.set(n.r.id, {x: n.x, y}); seen.add(n.r.id);
let b = st.balls.get(n.r.id), isNew = false;
if (!b) { b = document.createElement('i'); b.className = 'bk-sb bk-sdisc'; b.innerHTML = art(n.r); st.layer.append(b); st.balls.set(n.r.id, b); isNew = true; }
b.__r = n.r; b.style.background = discBg(n.r); b.title = n.r.name + ' · ' + money(n.r.value);
const wasOut = b.classList.contains('out');
if ((isNew || wasOut) && (animate || (motion && !st.p))) { b.style.transition = 'none'; b.classList.add('out'); pops.push(b); } else b.classList.remove('out');
b.style.setProperty('--x', n.x.toFixed(1) + 'px'); b.style.setProperty('--y', y.toFixed(1) + 'px'); b.style.setProperty('--s', (n.rad / 50).toFixed(4));
});
if (pops.length) { void st.layer.offsetWidth; pops.forEach((b) => { b.style.transition = ''; b.classList.remove('out'); }); }
st.balls.forEach((b, id) => { if (!seen.has(id)) b.classList.add('out'); });
st.p = true;
}
});

// The support tier list: the price chart's bands as rows, each piece a chip. Tiers / Table flips between it and the table.
{
const svb = inv ? [...inv.querySelectorAll('.bk-spvsw button')] : [], svs = inv ? [...inv.querySelectorAll('.bk-spv')] : [];
const sview = (v, quiet) => { svb.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.spv === v))); svs.forEach((x) => { x.hidden = x.dataset.spv !== v; });
if (!quiet) { try { localStorage.setItem('bk-spview', v); } catch (e) {} } dash.draw(v === 'tiers' ? 'supTiers' : 'supTable');
if (!quiet) window.bkCascade(v === 'tiers' ? inv.querySelector('.bk-stl') : inv.querySelector('tbody[data-draw=supTable]')); };
svb.forEach((b) => b.addEventListener('click', () => sview(b.dataset.spv)));
try { if (localStorage.getItem('bk-spview') === 'table') sview('table', true); } catch (e) {}
const TCOL = {A: '#ffa94d', B: '#ffd43b', C: '#8ce99a', D: '#74c0fc', F: '#b197fc'};
dash.draw('supTiers', {
mount: () => ({open: {}, p: false}),
update: (el, st) => {
if (!rowsOf()) return;
const rows = shown().filter((r) => r.value != null && r.value > 0), sig = rows.map((r) => r.id + ':' + r.value).join(',') + JSON.stringify(st.open);
if (st.sig === sig && el.childElementCount) return;
const pop = motion && (!st.p || st.sig !== sig); st.sig = sig; st.p = true;
if (pop) { el.classList.remove('bk-pop'); void el.offsetWidth; el.classList.add('bk-pop'); }
let k = 0;
el.replaceChildren(...SB.map((b, i) => i).reverse().map((i) => {
const pcs = rows.filter((r) => r.value >= SB[i][0] && r.value < SB[i][1]).sort(order), L0 = SK[i];
const wrap = mk('div', 'bk-tlrow'), badge = mk('div', 'bk-tlbadge'); badge.style.background = TCOL[L0]; badge.style.boxShadow = 'inset -1px 0 0 rgba(0,0,0,.2)';
const c = mk('div', 'c', pcs.length + ' pcs · ' + money(sum(pcs)));
badge.append(mk('div', 'L', L0), mk('div', 'r', SB[i][2]), c);
const chips = mk('div', 'bk-chips'), all = st.open[L0] || pcs.length <= 35;
if (!pcs.length) chips.append(mk('span', 'bk-chip bk-none', '—'));
(all ? pcs : pcs.slice(0, 30)).forEach((r) => {
const chip = mk('span', 'bk-chip'); chip.style.setProperty('--d', Math.min(k++ * 12, 1400) + 'ms'); chip.title = [r.type, r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · ');
const dot = mk('i', 'dot bk-stdot'); dot.style.background = discBg(r); dot.innerHTML = art(r);
chip.append(dot, mk('span', null, r.name), mk('b', null, money(r.value)));
chip.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)); chips.append(chip);
});
if (pcs.length > 35) { const btn = mk('button', 'bk-more', st.open[L0] ? 'Show fewer' : 'Show all ' + pcs.length); btn.type = 'button'; btn.addEventListener('click', () => { st.open[L0] = !st.open[L0]; dash.draw('supTiers'); }); chips.append(btn); }
wrap.append(badge, chips); return wrap;
}));
}
});
}
// The CSV button downloads whichever side is showing.
const exp = document.getElementById('bk-export');
const cell = (v) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
if (exp) exp.addEventListener('click', async (ev) => {
if (side !== 'support') return;
ev.stopImmediatePropagation();
const rs = shown();
const head = ['#', 'Name', 'Type', 'Season', 'Attribute', 'Accent', 'Notes', 'Value (USD)'];
const body = rs.map((r) => [r.num, r.name, r.type, r.season, r.attribute, r.accent, r.notes, r.value].map(cell).join(','));
const csv = '﻿' + [head.join(','), ...body, ['', 'Total', '', '', '', '', '', '', sum(rs)].join(',')].join('\r\n');
const d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const name = 'bakugan-support-' + stamp + '.csv', blob = new Blob([csv], {type: 'text/csv'});
try { const dl = await runtime.use('downloads'); if (dl) await dl.save({filename: name, data: blob}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } } catch (e) {}
}, true);



// ---- Champions, Support side, Overall: search plus type, attribute and accent filters ----
const csec = document.getElementById('attribute-champions'), cq = document.getElementById('bk-csq');
const cdraw = () => { paintIcons(csec); dash.draw('supShelf'); };
const ctype = multi(csec ? [...csec.querySelectorAll('[data-ctype]')] : [], 'ctype', cdraw), cattr = multi(csec ? [...csec.querySelectorAll('[data-cattr]')] : [], 'cattr', cdraw), cacc = multi(csec ? [...csec.querySelectorAll('[data-cacc]')] : [], 'cacc', cdraw);
if (cq) cq.addEventListener('input', cdraw);
const cpass = (r) => { const q = (cq && cq.value || '').trim().toLowerCase();
return (!ctype.size || ctype.has(r.type)) && (!cattr.size || cattr.has(r.attribute)) && (!cacc.size || cacc.has(r.accent)) && (!q || [r.name, r.type, r.season, r.attribute, r.accent, r.notes, r.diecast ? 'diecast' : ''].join(' ').toLowerCase().includes(q)); };
const cfw = csec && csec.querySelector('.bk-cfw');
if (cfw) new MutationObserver(() => { const on = csec.classList.contains('sup-on') && csec.classList.contains('cv-shelf'); cfw.setAttribute('aria-hidden', String(!on)); cfw.inert = !on; if (on) paintIcons(csec); }).observe(csec, {attributes: true, attributeFilter: ['class']});
const cempty = (el) => el.replaceChildren(mk('p', 'bk-sempty', 'Nothing matches these filters.'));
// ---- Champions, Support side: the five most valuable of each type ----
dash.draw('supChamps', (el) => {
const rs0 = rowsOf(); if (!rs0) return;
const signature = JSON.stringify(rs0);
if (el.__champSignature === signature && el.childElementCount) return;
el.__champSignature = signature;
el.classList.remove('dash-skeleton'); if (motion) el.classList.add('bk-pop');
const rs = rs0;
// Cards cascade in left to right each time this view is shown, like the Bakugan champions.
el.classList.toggle('bk-pop', motion);
const TC = window.BK_SUP.color;
const types = TYPES.filter((t) => rs.some((r) => r.type === t)).sort((a, b) => sum(rs.filter((r) => r.type === b)) - sum(rs.filter((r) => r.type === a)));
if (!types.length) { el.replaceChildren(mk('p', 'bk-sempty', 'Add pieces to the Support tab of the sheet and they show up here.')); return; }
el.replaceChildren(...types.map((t) => {
const all = rs.filter((r) => r.type === t).sort(order), top = all.slice(0, 5), max = top[0].value || 1;
const card = mk('article', 'bk-champ bk-schamp'); card.style.setProperty('--c', TC[t]); card.style.setProperty('--d', (types.indexOf(t) * 90) + 'ms');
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

// ---- Champions, Support side, Overall: the 12 priciest (or cheapest) support pieces ----
const ssb = document.getElementById('bk-ssort');
if (ssb) ssb.addEventListener('click', () => setTimeout(() => dash.draw('supShelf'), 0));
dash.draw('supShelf', (el) => {
const rs0 = rowsOf(); if (!rs0) return;
const rs = rs0.filter(cpass);
const low = !!(ssb && ssb.classList.contains('low'));
const signature = JSON.stringify([low, rs]);
if (el.__shelfSignature === signature && el.childElementCount) return;
el.__shelfSignature = signature;
el.classList.remove('dash-skeleton'); if (motion) el.classList.add('bk-pop');
if (rs0.length && !rs.length) { cempty(el); return; }
const list = rs.filter((r) => r.value != null).sort((a, b) => (low ? a.value - b.value : b.value - a.value) || a.name.localeCompare(b.name)).slice(0, 12);
if (!list.length) { el.replaceChildren(mk('p', 'bk-sempty', 'Add prices to the Support tab of the sheet and the priciest show up here.')); return; }
el.replaceChildren(...list.map((r, i) => {
const card = mk('div', 'bk-piece'); card.style.setProperty('--c', r.type === 'BakuNano' ? '#8b96ab' : (AC[r.attribute] || '#8b96ab')); card.style.setProperty('--d', (i * 70) + 'ms'); card.style.setProperty('--i', i);
const orb = mk('div', 'orb bk-sorb'); orb.style.setProperty('--oc', r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab')); orb.innerHTML = art(r);
const ft = mk('div', 'ft', [r.type, r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · ')); ft.title = ft.textContent;
card.append(orb, mk('div', 'rk', '#' + (i + 1)), mk('div', 'nm', r.name), ft, mk('div', 'pr', money(r.value)));
card.tabIndex = 0; card.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)); card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') window.bkOpen && window.bkOpen(r, null); });
return card;
}));
});
// ---- Breakdown, Support side: the support pieces as bubbles, grouped by type, attribute or accent ----
{
const sec = document.getElementById('display-case');
const TYPE_C = window.BK_SUP.color;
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
head.querySelector('h2').after(kind);
// The Support side's own grouping: by type, or all of it on one shelf. It takes the Bakugan grouping's place.
const smodes = document.createElement('div'); smodes.className = 'bk-fmode bk-smodes'; smodes.setAttribute('role', 'group'); smodes.setAttribute('aria-label', 'Group Support by');
smodes.innerHTML = '<button type="button" class="bk-icon-switch" data-sm="type" aria-pressed="true" aria-label="Type" title="Type"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="8" height="7" rx="2"/><rect x="13" y="4" width="8" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/></svg><span class="bk-icon-label" aria-hidden="true">Type</span></button><button type="button" class="bk-icon-switch" data-sm="all" aria-pressed="false" aria-label="All" title="All"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="9.5" cy="10" r="2"/><circle cx="14.5" cy="10.5" r="1.5"/><circle cx="12" cy="14.5" r="2"/></svg><span class="bk-icon-label" aria-hidden="true">All</span></button>';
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
tip.append(a, mk('div', 't2', [r.type, r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · ')), mk('div', null, r.value == null ? 'No value' : money(r.value))); tip.hidden = false; };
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
st.smode = b.dataset.sm; st.tpick = null; smodes.querySelectorAll('button').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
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
cv.textContent = money(sum(rs)); cl.textContent = gg || a || m ? [m, a, gg && gg.name].filter(Boolean).join(' ') + ' · ' + rs.length : 'support value'; cl.style.color = gg ? gg.color : AC[a] || METAL_C[m] || '';
};
const paint = () => {
const one = st.smode === 'all', on = one ? st.hover || st.tpick : st.hover || st.focus, sel = one ? st.tpick : st.focus;
st.nodes.forEach((n, id) => n.el.classList.toggle('dim', (!!on && (one ? MODES.type.key(n.r) : n.key) !== on) || (st.apick.size > 0 && !st.apick.has(n.r.attribute)) || (st.mpick.size > 0 && !st.mpick.has(n.r.accent))));
achips.querySelectorAll('[data-apick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.apick ? st.apick.has(b.dataset.apick) : !st.apick.size)));
achips.querySelectorAll('[data-mpick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mpick ? st.mpick.has(b.dataset.mpick) : !st.mpick.size)));
box.querySelectorAll('.bk-fg').forEach((e) => e.classList.toggle('dim', !one && !!on && e.dataset.k !== on));
box.querySelectorAll('.bk-fl').forEach((e) => e.classList.toggle('dim', !one && !!on && e.dataset.k !== on));
g.selectAll('path,image').classed('dim', (d) => !!on && d.data.key !== on).attr('transform', (d) => { if (d.data.key !== sel) return null; const [x, y] = d3.arc().innerRadius(0).outerRadius(1).centroid(d); return `translate(${(x * 6).toFixed(1)},${(y * 6).toFixed(1)})`; });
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
if (gp) (st.npos || []).filter((n) => n.key === key).sort((a, b) => (b.r.value || 0) - (a.r.value || 0)).forEach((n) => {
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
const M = MODES.type; buildChips(rs);
const one = st.smode === 'all';
const groups = one ? (rs.length ? [{key: 'all', name: 'All Support', color: '#8b96ab', rs}] : [])
: M.order.map((k) => ({key: k, name: M.name(k), color: M.color(k), rs: rs.filter((r) => M.key(r) === k)})).filter((x) => x.rs.length);
groups.forEach((x) => { x.value = sum(x.rs); });
st.groups = groups;
// The side panel always breaks Support down by type; in All, a type there spotlights its pieces in the one cluster.
const types = one ? M.order.map((k) => ({key: k, name: M.name(k), color: M.color(k), rs: rs.filter((r) => M.key(r) === k)})).filter((x) => x.rs.length) : groups;
if (one) types.forEach((x) => { x.value = sum(x.rs); });
st.types = types;
// Support uses rectangular shelves rather than nested circular clusters.
const avail = st.avail || sfig.clientWidth || scase.clientWidth || 600;
// Layouts are cached by what shapes them, so flipping between Type and All, or back to Support, reuses them.
const lkey = (one ? 'all|' : 'type|') + avail + '|' + rs.map((r) => r.id + ':' + r.value + ':' + r.type).join(',');
let layout = layoutCache.get(lkey);
if (!layout) {
const typeKey = 'type|' + lkey.slice(lkey.indexOf('|') + 1);
const typeL = one ? (layoutCache.get(typeKey) || window.bkSupportLayout(types, avail)) : null;
layout = one ? fillTo(groups, avail, typeL.height) : window.bkSupportLayout(groups, avail);
if (layoutCache.size > 12) layoutCache.clear();
layoutCache.set(lkey, layout);
if (one && !layoutCache.has(typeKey)) layoutCache.set(typeKey, typeL);
}
if (!one && rs.length) warmAll('all|' + lkey.slice(lkey.indexOf('|') + 1), [{key: 'all', name: 'All Support', color: '#8b96ab', rs}], avail, layout.height);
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
lab.style.setProperty('--c', g.color); lab.querySelector('b').textContent = g.name; lab.querySelector('small').textContent = money(g.value) + ' · ' + g.rs.length;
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
n.key = key; n.r = r;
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
const paths = g.selectAll('path').data(pie, (d) => d.data.key);
paths.exit().remove();
const all = paths.enter().append('path').on('pointerenter', (e, d) => hl(d.data.key)).on('pointerleave', () => hl(null)).on('click', (e, d) => pick(d.data.key)).merge(paths);
all.attr('fill', (d) => d.data.color);
if (motion && st.drawn) all.transition().duration(520).ease(d3.easeCubicInOut).attrTween('d', function (d) { const p = this.__d || {startAngle: d.startAngle, endAngle: d.startAngle}; const it = d3.interpolate(p, d); this.__d = d; return (t) => arc(it(t)); });
else all.attr('d', (d) => { return arc(d); }).each(function (d) { this.__d = d; });
window.bkDonutIcons(g,pie,arc,d=>d.data.key,d=>typeUri(d.data.key),motion && st.drawn);
st.drawn = true;
const max = d3.max(types, (x) => x.value) || 1;
rowsEl.replaceChildren(...types.map((x) => {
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
share.textContent = '';
paint();
}
window.addEventListener('resize', () => { if (st.kind === 'support') draw(); });
dash.onData(() => { if (st.kind === 'support') draw(); });
try { if (localStorage.getItem('bk-bkind') === 'support') setKind('support', true); } catch (e) {}
}
}
}
