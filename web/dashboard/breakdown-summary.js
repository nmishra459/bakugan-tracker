{
const {money, motion, failed, grow, SEAS, SUBS, SEASON_AB, SEASON_C, SEASON_BG, TL} = window.bkCore;
const {C, BASE7, ballBg, defs, attrIcon, attrUri} = window.bkBallArt;

// Seasons live inside Value by Attribute: chips pick a season; bars are split by season.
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

// Shared donut artwork: keyed icons use the same centroid, size and visibility on both charts.
window.bkDonutIcons = (g, pie, arc, key, artwork, animate, duration = 520, inline = false) => {
 const tag = inline ? 'svg' : 'image';
 const imgs = g.selectAll(':scope > .bk-donut-icon').data(pie, key).join(tag)
 .attr('class','bk-donut-icon').attr('width',26).attr('height',26).style('pointer-events','none').raise();
 if (inline) {
  imgs.attr('viewBox','0 0 100 100').attr('aria-hidden','true').each(function(a) {
   const k=key(a); if(this._artKey!==k){this.innerHTML=artwork(a);this._artKey=k;}
  });
 } else imgs.attr('href',artwork);
 const fits = a => a.endAngle - a.startAngle > .3;
 const place = (sel, a) => sel.attr('x', arc.centroid(a)[0] - 13).attr('y', arc.centroid(a)[1] - 13)
 .attr('opacity', fits(a) ? 1 : 0);
 imgs.interrupt();
 imgs.each(function(a) {
  const im = d3.select(this), visible = fits(a);
  // A slice whose destination cannot fit an icon must stay hidden throughout the transition.
  if (!visible) im.attr('opacity',0);
  if (!animate || !this._cur) { place(im, a); this._cur = {startAngle:a.startAngle,endAngle:a.endAngle,padAngle:a.padAngle}; return; }
  const node = this, i = d3.interpolate(node._cur, {startAngle:a.startAngle,endAngle:a.endAngle,padAngle:a.padAngle});
  im.transition().duration(duration).ease(d3.easeCubicInOut).tween('pos', () => t => {
   const c = i(t), [x,y] = arc.centroid(c); node._cur = {...c};
   im.attr('x',x-13).attr('y',y-13).attr('opacity',visible && fits(c) ? (t===1 ? 1 : Math.min(1,(c.endAngle-c.startAngle-.3)*12)) : 0);
  });
 });
 return imgs;
};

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
if (animate) {
 paths.transition().duration(520).ease(d3.easeCubicInOut).attrTween('d', function (a) {
 const i = d3.interpolate(this._cur || a, {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}); this._cur = i(1);
 return (t) => arc(i(t)); });
} else {
 paths.attr('d', arc).each(function (a) { this._cur = {startAngle: a.startAngle, endAngle: a.endAngle, padAngle: a.padAngle}; });
}
window.bkDonutIcons(g,pie,arc,a=>a.data.attribute,a=>attrUri(a.data.attribute),animate);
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


// Display Case side panel: one view per grouping. The attribute view is above; these three swap in with the case's mode.
const sideKey = (rows) => JSON.stringify(rows.map(r=>[r.id,r.value,r.gPowerText,r.bakugan,r.attribute,r.finish,r.notes,r.group,r.season]));
const sideHL = (key) => window.dispatchEvent(new CustomEvent('bk:attrhl', {detail: key}));
const sideZoom = (key) => window.dispatchEvent(new CustomEvent('bk:attrzoom', {detail: key}));
// A donut plus one row per group: icon, name, value · pieces, and a bar. Hover spotlights the cluster; click zooms.
const seasonOfP = (r) => (r.tab === 'BakuTech' ? 'BakuTech' : r.season || '');
// Season and price views: attribute chips to pick one attribute, a donut that morphs to it, and bars split by attribute.
const softPick = {};
const softPing = () => window.dispatchEvent(new Event('bk:soft'));
const richSide = (name, defsFn, centerLab, withSeasons, countOnly=false) => dash.draw(name, {
mount: () => ({pick: new Set(), spick: new Set(), zpick: new Set()}),
update: (el, st) => {
const d = dash.data('all'); if (d.status !== 'ok') return;
const all = d.data, pick = st.pick, spick = st.spick, k = sideKey(all), build = st.k !== k || !el.firstChild; st.k = k;
softPick[name] = {a: pick, s: spick, z: st.zpick};
const format=countOnly?v=>String(v):money;
const val = (rs) => countOnly?rs.length:d3.sum(rs, (r) => r.value || 0), inPick = (r) => (!pick.size || pick.has(r.group)) && (!spick.size || spick.has(seasonOfP(r))) && (!st.zpick.size || st.zpick.has(window.bkSub(r)));
const groups = defsFn().map((g) => { const rs = all.filter(g.test); return {...g, rs, full: val(rs), parts: BASE7.map((a) => ({a, v: val(rs.filter((r) => r.group === a))})).filter((p) => p.v > 0)}; }).filter((g) => g.rs.length);
groups.forEach((g) => { const rs = g.rs.filter(inPick); g.value = val(rs); g.pieces = rs.length; });
const total = d3.sum(groups, (g) => g.value);
const S = 240, R = S / 2 - 6, arc = d3.arc().innerRadius(R * .64).outerRadius(R).cornerRadius(4).padAngle(.012);
if (build) {
const chips = document.createElement('div'); chips.className = 'bk-sch bk-ach' + (withSeasons ? ' bk-achc' : ''); chips.setAttribute('role', 'group'); chips.setAttribute('aria-label', 'Highlight');
BASE7.forEach((a) => {
const rs = all.filter((r) => r.group === a); if (!rs.length) return;
const b = document.createElement('button'); b.type = 'button'; b.className = 'bk-sc'; b.dataset.a = a; b.style.setProperty('--c', C[a] || C.Other);
b.title = a; b.setAttribute('aria-label', a + ', ' + format(val(rs)));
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
g.parts.forEach((p) => { const i = document.createElement('i'); i.dataset.a = p.a; i.style.width = (p.v / max * 100).toFixed(2) + '%'; i.style.background = C[p.a] || C.Other; i.title = p.a + ' ' + format(p.v); bar.append(i); });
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
el.replaceChildren(chips, wrap);if(countOnly){const note=document.createElement('p');note.className='bk-power-note';note.textContent='* Provisional readings. Highest candidate or wheel reading; unranked includes conditional and missing powers.';el.append(note);}st.chips = chips; st.p = false;
}
st.groups = groups;
// Centre reads the total, or the hovered slice / row.
st.show = (key) => {
const g = key && st.groups.find((x) => x.key === key);
st.cv.textContent = format(g ? g.value : total);
const tag = [...pick, ...[...spick].map((s) => SEASON_AB[s]), ...st.zpick].join(' · ');
st.cl.textContent = g ? g.label : tag ? tag + ' ' + centerLab : (countOnly?'pieces':'total value');
st.cl.style.color = g ? g.color : pick.size === 1 ? C[[...pick][0]] : spick.size === 1 ? SEASON_C[[...spick][0]] : '';
};
st.show(null);
st.chips.querySelectorAll('.bk-sc').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s != null ? spick.has(b.dataset.s) : pick.has(b.dataset.a))));
st.rows.classList.toggle('picked', pick.size > 0);
st.rows.querySelectorAll('.bk-row').forEach((row) => {
const g = groups.find((x) => x.key === row.dataset.k); if (!g) return;
row.querySelectorAll('.bk-bar.seg>i').forEach((i) => i.classList.toggle('on', pick.has(i.dataset.a)));
const n = row.querySelector('.n'); n.firstChild.textContent = format(g.value); n.lastChild.textContent = countOnly?' pcs':' · '+g.pieces;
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
richSide('sidePower',()=>window.bkPowerMetric.keys.map(k=>({key:k,label:window.bkPowerMetric.tiers[k][1],short:k==='U'?'?':k,color:window.bkPowerMetric.tiers[k][0],test:r=>window.bkPowerMetric.tier(r)===k,icon:g=>{const i=document.createElement('i');i.className='bk-tico';i.style.setProperty('--c',g.color);i.textContent=k==='U'?'?':k;return i;}})),'pieces',true,true);
// Soft highlight for the case: what the active panel's chips pick, without regrouping anything.
window.bkSoftTest = (mode) => {
if (mode === 'attr' || mode === 'all') { const sn = seasonSel.s; return !sn.size ? null : (r) => sn.has(seasonOfP(r)); }
const p = softPick[mode === 'season' ? 'sideSeason' : mode === 'price' ? 'sidePrice' : mode==='power'?'sidePower':''];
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
}
