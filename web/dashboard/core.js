{
const money = d3.format('$,.0f'), pct = d3.format('.0%'), int = d3.format(',');
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const {C, kind, ballBg, cssBall} = window.bkBallArt;
const openCard = (r, ev) => window.dispatchEvent(new CustomEvent('bk:open', {detail: {id: r.id, y: ev && ev.clientY != null ? ev.clientY : null}}));
window.bkOpen = openCard;
const jumpSel = document.getElementById('bk-jump');
if (jumpSel) jumpSel.addEventListener('change', () => {
const t = document.getElementById(jumpSel.value); jumpSel.value = '';
if (t) t.scrollIntoView({behavior: motion ? 'smooth' : 'auto', block: 'start'});
});

// One filter bar (search, attribute, season, and B1/B2, 32/36 or Arc 1/Arc 2 within a season), used by All Pieces and the Tier List.
let tierF = null; // the Prices filter bar, shared by the price chart and the tier list
const {filterBar} = window.bkFilters;
// One filter bar for the whole Pieces section, made up front so it works whichever view is showing.
// The shelf (under Top Pieces > Overall) has its own filter bar.
const shelfF = filterBar(document.querySelector('#attribute-champions .bk-tpv[data-cv=shelf]'), () => { dash.draw('shelf'); });
tierF = filterBar(document.getElementById('all-pieces'), () => { ['tierlist', 'swarm', 'shelf', 'shelfNote', 'table','powerCoverage'].forEach((n) => dash.draw(n)); });
dash.draw('powerCoverage',el=>{
 const M=window.bkPowerMetric,d=dash.data('all');
 el.hidden=M.get('inventory')!=='power'||d.status!=='ok';
 if(el.hidden)return;
 const rows=d.data.filter(tierF.pass),c=M.counts(rows);
 el.textContent=c.comparable+'/'+rows.length+' ranked · '+c.provisional+' provisional*';
 el.title='* Provisional G-Powers. Highest recorded or candidate reading; conditional and missing readings remain unranked.';
});
// Export: the Inventory, as filtered, downloads as a CSV that opens in Excel or Sheets.
{
const btn = document.getElementById('bk-export');
const cell = (v) => { const t = v == null ? '' : String(v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
if (btn) btn.addEventListener('click', async () => {
const all = dash.data('all'); if (!all || !all.data) return;
const rows = tierF && tierF.active() ? all.data.filter(tierF.pass) : all.data;
const head = ['Tab', '#', 'Bakugan', 'Attribute', 'Season', 'Finish', 'Notes', 'G-Power', 'Provisional G-Power candidates', 'Value (USD)'];
const body = rows.map((r) => [r.tab, r.num, r.bakugan, r.attribute, r.season, r.finish, r.notes, r.gPowerText, r.gPowerText?'':window.bkPowerReference.details(window.bkPowerReference.lookup(r)), r.value].map(cell).join(','));
const total = rows.reduce((s, r) => s + (r.value || 0), 0);
const csv = '\ufeff' + [head.join(','), ...body, ['', '', 'Total', '', '', '', '', '', '', total].join(',')].join('\r\n');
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


const one = (name, src, field, fmt) => dash.draw(name, (el) => {
const d = dash.data(src);
if (d.status === 'loading') return;
el.classList.remove('dash-skeleton');
const v = d.status === 'ok' && d.data && d.data[0] ? d.data[0][field] : null;
el.textContent = v == null ? '—' : fmt(v);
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
const gp=window.bkPowerReference.describe(r);if(gp.text!=='—')c.append(' · '+gp.text+(['unmarked','unreadable'].includes(gp.text)?'':' G')+(gp.provisional?'*':''));tip.append(a,b,c);tip.hidden=false;
};
const tipMove = (el, tip, x, y, w) => { tip.style.left = Math.max(0, Math.min(x + 14, w - 240)) + 'px'; tip.style.top = Math.max(0, y - 74) + 'px'; };
const showTip = (el, tip, r, x, y) => {
tipFill(tip, r);
tipMove(el, tip, x, y, el.clientWidth);
};
const grow = (el, st) => {
const bars = el.querySelectorAll('.bk-bar>i');
if (motion && !st.p) { st.p = true; bars.forEach((b) => { b.style.width = '0%'; }); requestAnimationFrame(() => requestAnimationFrame(() => bars.forEach((b, i) => { b.style.transitionDelay = Math.min(i * 20, 200) + 'ms'; b.style.width = b.dataset.w; }))); }
else { st.p = true; bars.forEach((b) => { b.style.transition = 'none'; b.style.width = b.dataset.w; }); }
};

const SEAS = [...window.bkSchema.seasons, ''];
// Sizes and arcs inside a season (see bkSub): their own sides of the season's cluster, and lines under its row.
const subOf = (code) => ({label: window.bkSubName[code], code, test: (r) => window.bkSub(r) === code});
const SUBS = {'Battle Brawlers': [subOf('B1'), subOf('B2')], 'Mechtanium Surge': [subOf('A1'), subOf('A2')], BakuTech: [subOf('32'), subOf('36')]};
const SEASON_AB = {'Battle Brawlers': 'BB', 'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Mechtanium Surge': 'MS', BakuTech: 'BT', '': 'Other'};
const SEASON_C = {'Battle Brawlers': '#ff8a1f', 'New Vestroia': '#3cc49a', 'Gundalian Invaders': '#9b6bff', 'Mechtanium Surge': '#a9b4c4', BakuTech: '#38c6d9', '': '#4a5366'};
// Every season is a flat colour.
const SEASON_BG = (s) => SEASON_C[s];
const TL = {S: ['#ff6b6b', '$200+', 200, Infinity], A: ['#ffa94d', '$100–199', 100, 200], B: ['#ffd43b', '$50–99', 50, 100], C: ['#8ce99a', '$25–49', 25, 50], D: ['#74c0fc', '$10–24', 10, 25], F: ['#b197fc', 'Under $10', 0, 10]};
const LIMIT = 30;
window.bkCore = Object.freeze({money,pct,int,motion,openCard,tierF,shelfF,failed,tipFor,tipFill,tipMove,showTip,grow,SEAS,SUBS,SEASON_AB,SEASON_C,SEASON_BG,TL,LIMIT});
window.bk = {ballBg, cssBall, C, money, kind};
}
