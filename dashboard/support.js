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
window.bkSupportViews = Object.freeze({AC, METAL, TYPES, multi, metalIcon, paintIcons, PLURAL, SEAS, money, int, motion, art, TYPE_SW, typeUri, rowsOf, about, mk, token, order, sum});
}
