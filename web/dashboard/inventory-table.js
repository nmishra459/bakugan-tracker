{
const {money, motion, openCard, tierF, TL} = window.bkCore;
const {C, ballBg, attrIcon} = window.bkBallArt;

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
const metric=window.bkPowerMetric.get('inventory');const st={open:new Set(),key:metric==='power'?'gPower':'value',dir:-1,limit:Infinity,metric};
st.f = tierF;
// Tap a column header to sort; tap again to flip.
const ths = el.closest('table') ? [...el.closest('table').querySelectorAll('thead th[data-field]')] : [];
const mark = () => ths.forEach((th) => th.setAttribute('aria-sort', th.dataset.field === st.key ? (st.dir > 0 ? 'ascending' : 'descending') : 'none'));
ths.forEach((th) => {
th.tabIndex = 0; th.classList.add('sortable'); if(th.dataset.field==='gPower')th.title='Sort by highest recorded or provisional G-Power; conditional and unknown readings last';
const go = () => { const k = th.dataset.field; if (st.key === k) st.dir = -st.dir; else { st.key = k; st.dir = k === 'value' || k === 'gPower' ? -1 : 1; } mark(); rerun(); };
th.addEventListener('click', go); th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
mark();st.mark=mark;
return st;
},
update: (el, st) => {
const d = dash.data('all');
if (d.status !== 'ok') { if (d.status === 'error') el.replaceChildren(); return; }
const metric=window.bkPowerMetric.get('inventory');if(st.metric!==metric){st.metric=metric;st.key=metric==='power'?'gPower':'value';st.dir=-1;st.mark();}
const rows = d.data.filter(st.f.pass)
.sort((x, y) => {
const k = st.key;
if (k === 'value' || k === 'gPower') { const a=k==='gPower'?window.bkPowerReference.powerScore(x):x[k], b=k==='gPower'?window.bkPowerReference.powerScore(y):y[k];if(a==null||b==null)return (a==null)-(b==null);return st.dir*(a-b)||x.bakugan.localeCompare(y.bakugan); }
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
const tr = document.createElement('tr'); tr.className = 'bk-more'; const c = document.createElement('td'); c.colSpan = 5;
const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Show all ' + rows.length;
b.addEventListener('click', (ev) => { ev.stopPropagation(); st.limit = Infinity; dash.draw('table'); });
c.append(b); tr.append(c); more.push(tr);
} else if (!rows.length) {
const tr = document.createElement('tr'); tr.className = 'bk-more'; const c = document.createElement('td'); c.colSpan = 5; c.textContent = 'No pieces match.'; tr.append(c); more.push(tr);
}
const sig = [st.f.sig(), st.key, st.dir,window.bkPowerMetric.get('inventory')].join('|');
const body = sig + '#' + st.limit + '#' + [...st.open].join(',') + '#' + shown.map((r) => [r.id,r.bakugan,r.attribute,r.tab,r.value,r.gPowerText,r.finish,r.notes].join(':')).join('|');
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
const powerCell=td('','num');window.bkPowerReference.paint(powerCell,r);
tr.append(nm, at, td(r.finish), powerCell, td(r.value == null ? '—' : money(r.value), 'num'));
if (r.notes) {
tr.classList.add('has-notes');
const ni = document.createElement('span'); ni.className = 'bk-nico'; ni.title = r.notes; ni.setAttribute('aria-label', 'Notes: ' + r.notes);
ni.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 2.5h6l3 3v8h-9z"/><path d="M9.5 2.5v3h3M5.5 8.5h5M5.5 11h3.5"/></svg>';
nm.insertBefore(ni, nm.querySelector('.bk-ttr'));
}
// A thin tier-coloured edge (same colours as the Tier List) so the price breaks are easy to spot.
if(window.bkPowerMetric.get('inventory')==='power'){const M=window.bkPowerMetric;tr.style.setProperty('--tc',M.tiers[M.tier(r)][0]);}else if (r.value != null) { const tk = r.value >= 200 ? 'S' : r.value >= 100 ? 'A' : r.value >= 50 ? 'B' : r.value >= 25 ? 'C' : r.value >= 10 ? 'D' : 'F'; tr.style.setProperty('--tc', TL[tk][0]); }
// A row opens the piece's full card.
tr.tabIndex = 0; tr.setAttribute('role', 'button'); tr.setAttribute('aria-label', r.bakugan + (r.value == null ? '' : ', ' + money(r.value)) + '. Open card');
tr.addEventListener('click', (ev) => openCard(r, ev));
tr.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openCard(r, ev); } });
return [tr];
}), ...more);
}
});
}
