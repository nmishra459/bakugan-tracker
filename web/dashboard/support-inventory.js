{
const {AC, multi, metalIcon, money, motion, art, TYPE_SW, rowsOf, mk, order, sum} = window.bkSupportViews;

// ---- Inventory: a Bakugan / Support switch; the Support side is a searchable table ----
const inv = document.getElementById('all-pieces');
const isw = inv ? [...inv.querySelectorAll('[data-iside]')] : [];
let side = 'bakugan';
// Switching sides crossfades: the old side stays where it is and fades out over the new one as it fades in,
// while the section's height glides from one to the other.
const swapSide = (s) => { side = s; isw.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.iside === s))); inv.classList.toggle('side-sup', s === 'support'); if (s === 'support') { dash.draw('supTable'); dash.draw('supSwarm'); dash.draw('supTiers'); } else { try { dash.draw('swarm'); dash.draw('tierlist');dash.draw('powerCoverage'); } catch (e) {} } };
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
ths.forEach((th) => th.addEventListener('click', () => { const k = th.dataset.sk; if (sortK === k) sortD = -sortD; else { sortK = k; sortD = k === 'value'||k==='gPower' ? -1 : 1; } dash.draw('supTable'); }));
dash.draw('supTable', (el) => {
if (!rowsOf()) return;
const rs = shown().sort((a, b) => { const x = sortK==='gPower'?window.bkPowerReference.powerScore(a):a[sortK], y = sortK==='gPower'?window.bkPowerReference.powerScore(b):b[sortK]; if(sortK==='gPower'){if(x==null||y==null)return (x==null)-(y==null);return (x-y)*sortD||a.name.localeCompare(b.name);} const c = sortK === 'value' ? (x || 0) - (y || 0) : String(x || '').localeCompare(String(y || '')); return c * sortD || a.name.localeCompare(b.name); });
ths.forEach((th) => th.setAttribute('aria-sort', th.dataset.sk === sortK ? (sortD > 0 ? 'ascending' : 'descending') : 'none'));
el.replaceChildren(...rs.map((r) => {
const tr = mk('tr'), nm = mk('td'), w = mk('span', 'bk-sname'); tr.className = 'bk-srow'; tr.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev));
w.append(mk('span', 'bk-snm', r.name)); nm.append(w);
const ty = mk('td'), tw0 = mk('span', 'bk-scell'), ti = mk('i', 'bk-tsw'); ti.innerHTML = art({type: r.type}).split('#8b96ab').join(TYPE_SW[r.type] || '#8b96ab').split('#4a505c').join(TYPE_SW[r.type] || '#8b96ab'); tw0.append(ti, mk('span', null, r.type)); ty.append(tw0);
const at = mk('td'), aw = mk('span', 'bk-scell');
if (r.attribute) { aw.append(window.bkAttrIcon ? window.bkAttrIcon(r.attribute, 16) : mk('i'), mk('span', null, r.attribute)); }
if (r.accent) { const mi = mk('i', 'bk-msw'); mi.innerHTML = metalIcon(r.accent); aw.append(mi, mk('span', null, r.accent)); }
if (!r.attribute && !r.accent) aw.append(mk('span', 'bk-mut', '—')); at.append(aw);
const gp=mk('td','num');window.bkPowerReference.paint(gp,r);tr.append(nm, ty, at,gp,mk('td', 'num', r.value == null ? '' : money(r.value)));
return tr;
}));
if (!rs.length) { const tr = mk('tr'), td = mk('td', 'bk-sempty', 'Nothing matches.'); td.colSpan = 5; tr.append(td); el.append(tr); }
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
const head = ['#', 'Name', 'Type', 'Season', 'Attribute', 'Accent', 'Notes', 'G-Power', 'Provisional G-Power candidates', 'Value (USD)'];
const body = rs.map((r) => [r.num, r.name, r.type, r.season, r.attribute, r.accent, r.notes,r.gPowerText,r.gPowerText?'':window.bkPowerReference.details(window.bkPowerReference.lookup(r)), r.value].map(cell).join(','));
const csv = '﻿' + [head.join(','), ...body, ['', 'Total', '', '', '', '', '', '', '', sum(rs)].join(',')].join('\r\n');
const d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const name = 'bakugan-support-' + stamp + '.csv', blob = new Blob([csv], {type: 'text/csv'});
try { const dl = await runtime.use('downloads'); if (dl) await dl.save({filename: name, data: blob}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); } } catch (e) {}
}, true);
}
