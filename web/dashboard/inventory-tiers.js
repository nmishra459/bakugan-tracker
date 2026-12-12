{
const {money, motion, openCard, tierF, TL, LIMIT} = window.bkCore;
const {ballBg, cssBall} = window.bkBallArt;

dash.draw('tierlist', {
mount: () => ({open: {}, p: false, f: tierF, chips: new Map()}),
update: (el, st) => {
if (window.bkLater(el, st, 'tierlist')) return;
const t = dash.data('tierList'), a = dash.data('all');
if (t.status === 'error' || a.status === 'error') { el.textContent = 'The tier list could not load.'; return; }
if (t.status !== 'ok' || a.status !== 'ok') { if (!el.childElementCount) el.textContent = '—'; return; }
const M=window.bkPowerMetric,power=M.get('inventory')==='power',score=power?M.score:r=>r.value,defs=power?M.tiers:TL,fmt=power?M.label:r=>money(r.value);
const on = st.f.active(), sig = st.f.sig()+'|'+power;
const matching = a.data.filter(st.f.pass);
const pieceKey = p => JSON.stringify([p.id,p.value,p.finish,p.bakugan,p.attribute,p.group,p.notes,p.season,p.tab,p.variant,p.mold,p.gPowerText]);
const key = sig + '#' + matching.map(pieceKey).join('|');
const applyOpen = () => el.querySelectorAll('.bk-tlrow').forEach(w => { const expanded = !!st.open[w.dataset.tier]; w.classList.toggle('expanded', expanded); const btn = w.querySelector('.bk-more'); if (btn) { btn.textContent = expanded ? 'Show fewer' : 'Show all ' + w.dataset.count; btn.setAttribute('aria-expanded', String(expanded)); } });
if (st.key === key && el.childElementCount) { applyOpen(); return; }
const filterChanged = st.p && st.sig != null && st.sig !== sig;
const transition = filterChanged && window.bkCompactFilterStart?.(el);
st.key = key;
// Chips pop in on first load and again when the filters change; a data refresh redraws quietly.
const pop = !transition && motion && (!st.p || filterChanged);
if (pop) { el.classList.remove('bk-pop'); void el.offsetWidth; el.classList.add('bk-pop'); } else el.classList.remove('bk-pop');
st.p = true; st.sig = sig;
let k = 0, created = 0, reused = 0;
// Cache by stable inventory ID, but drop entries removed from the underlying collection.
// Detached filtered pieces remain available for the next filter; listeners follow current row data.
const liveIds = new Set(a.data.map(p=>p.id));
for (const id of st.chips.keys()) if (!liveIds.has(id)) st.chips.delete(id);
const eligible=matching.filter(p=>score(p)!=null&&score(p)>=0);
const tierRows=power?M.keys.map(tier=>({tier})):t.data;
// Sort once and partition once; every matching piece still gets its full artwork and animation.
const buckets = new Map(tierRows.map(row=>[row.tier,[]]));
const ranges=tierRows.filter(row=>row.tier!=='U').map(row=>({tier:row.tier,lo:defs[row.tier][2],hi:defs[row.tier][3]}));
for (const p of eligible.slice().sort((x,y)=>score(y)-score(x)||x.bakugan.localeCompare(y.bakugan))) {
  const range = ranges.find(r=>score(p)>=r.lo&&score(p)<r.hi);
  if (range) buckets.get(range.tier).push(p);
}
if(power)buckets.set('U',matching.filter(p=>score(p)==null));
const total=d3.sum(eligible,score);
const median=d3.median(eligible,score);
el.replaceChildren(...tierRows.map((row) => {
const [col, range, lo, hi] = defs[row.tier];
const wrap = document.createElement('div'); wrap.className = 'bk-tlrow'; wrap.dataset.tier = row.tier;
const badge = document.createElement('div'); badge.className = 'bk-tlbadge'; badge.style.background = col;
badge.style.boxShadow = 'inset -1px 0 0 rgba(0,0,0,.2)';
const L = document.createElement('div'); L.className = 'L'; L.textContent = row.tier;
const r = document.createElement('div'); r.className = 'r'; r.textContent = range;
const c = document.createElement('div'); c.className = 'c';
const pcs = buckets.get(row.tier);
const cp = document.createElement('span'), cv = document.createElement('span');
if(power){cp.textContent=pcs.length;const med=M.median(pcs);cv.textContent=med===null?'—':M.fmt(med)+(pcs.some(r=>window.bkPowerReference.describe(r).provisional)?'*':'');}
else if (on) { cp.textContent = pcs.length; cv.textContent = money(d3.sum(pcs, (p) => p.value)); }
else {
cp.dataset.source = 'tierList'; cp.dataset.field = 'pieces'; cp.dataset.where = 'tier=' + row.tier; cp.textContent = row.pieces;
cv.dataset.source = 'tierList'; cv.dataset.field = 'value'; cv.dataset.where = 'tier=' + row.tier; cv.textContent = money(row.value);
}
c.append(cp, ' pcs · ', cv); badge.append(L, r, c);
const chips = document.createElement('div'); chips.className = 'bk-chips';
// The compact header mirrors the phone Price Spread bands; individual pieces stay unlabeled.
const head = document.createElement('div'); head.className = 'bk-compact-head';
const n = document.createElement('span'); n.className = 'n'; n.style.color = col; n.textContent = range;
if (row.tier!=='U'&&median != null && median >= lo && median < hi) n.append(Object.assign(document.createElement('em'), {textContent:'median '+(power?M.fmt(median):money(median))}));
const value=d3.sum(pcs,score);
const count = document.createElement('span'); count.className = 'k'; count.textContent = pcs.length+' pcs'+(power?(matching.length?' · '+Math.round(pcs.length/matching.length*100)+'%':''):(value&&total?' · '+Math.round(value/total*100)+'%':''));
const amount = document.createElement('b'); amount.textContent=power?cv.textContent:money(value);
head.append(n,count,amount);
wrap.dataset.count = pcs.length;
wrap.classList.toggle('bk-tier-empty', !pcs.length);
pcs.forEach((p, index) => {
const fingerprint=pieceKey(p)+'|'+power;
let entry=st.chips.get(p.id);
if (!entry) {
 const chip=document.createElement('span'), dot=document.createElement('i'), nm=document.createElement('span'), pr=document.createElement('b');
 chip.className='bk-chip'; chip.dataset.id=p.id; chip.setAttribute('role','button'); chip.tabIndex=0;
 chip.append(dot,nm,pr);
 entry={chip,dot,nm,pr,row:p,fingerprint:null};
 chip.addEventListener('click',ev=>openCard(entry.row,ev));
 chip.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();openCard(entry.row,ev);}});
 st.chips.set(p.id,entry);created++;
} else reused++;
entry.row=p;
const {chip,dot,nm,pr}=entry;
if(entry.fingerprint!==fingerprint){
 entry.fingerprint=fingerprint;
 chip.setAttribute('aria-label',[p.attribute,p.finish,p.bakugan,fmt(p)].filter(Boolean).join(' '));
 chip.title=[p.attribute,p.finish,p.notes,window.bkPowerReference.rankLabel(p)].filter(Boolean).join(' · ');
 const b=cssBall(p);dot.className=('dot '+b.cls).trim();dot.style.setProperty('--c',b.c);dot.style.background=ballBg(p);
 nm.textContent=(p.finish?p.finish+' ':'')+p.bakugan;pr.textContent=fmt(p);
}
chip.classList.toggle('bk-tier-extra',pcs.length>LIMIT+5&&index>=LIMIT);
chip.style.setProperty('--d',Math.min(k++*12,1400)+'ms');
chips.append(chip);
});

if (pcs.length > LIMIT + 5) {
const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'bk-more';
btn.textContent = st.open[row.tier] ? 'Show fewer' : 'Show all ' + pcs.length;
btn.addEventListener('click', () => { st.open[row.tier] = !st.open[row.tier]; applyOpen(); });
chips.append(btn);
}
wrap.append(badge, head, chips); return wrap;
}));
applyOpen();
window.bkTierRenderStats={created,reused,rendered:created+reused,cached:st.chips.size};
if (transition) window.bkCompactFilterEnd?.(el, transition);
}
});

}
