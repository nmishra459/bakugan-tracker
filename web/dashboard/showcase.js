{
const {money, motion, openCard, tierF, shelfF, failed, grow} = window.bkCore;
const {C, clear, ballBg, attrBall, cssBall} = window.bkBallArt;
const M=window.bkPowerMetric;

dash.draw('shelfNote', (el) => { el.textContent = tierF && tierF.active() ? '· filtered' : ''; });

// The shelf shows the 12 priciest pieces, or the 12 cheapest.
const shelfSort = {mode: 'value'};
// One small toggle beside the heading flips the shelf between priciest and cheapest.
const ssBtn = document.getElementById('bk-ssort');
if (ssBtn) ssBtn.addEventListener('click', () => {
shelfSort.mode = shelfSort.mode === 'low' ? 'value' : 'low';
const low = shelfSort.mode === 'low';const power=M.get('showcase')==='power'&&!ssBtn.closest('section').classList.contains('sup-on');
ssBtn.classList.toggle('low', low);
ssBtn.setAttribute('aria-label', power?(low?'Showing weakest first. Switch to strongest':'Showing strongest first. Switch to weakest'):(low ? 'Showing cheapest first. Switch to priciest' : 'Showing priciest first. Switch to cheapest'));
dash.draw('shelf');
});
dash.draw('shelf', {
mount: () => ({p: false}),
update: (el, st) => {
const all = dash.data('all');
if (failed(el, all, 'The top pieces could not load.')) return;
const src = shelfF.active() ? all.data.filter(shelfF.pass) : all.data;
const power=M.get('showcase')==='power',score=power?M.score:r=>r.value,fmt=power?M.label:r=>money(r.value);
const pool=src.filter(r=>score(r)!=null),mode=shelfSort.mode;
const byVal = (x, y) => score(y)-score(x)||x.bakugan.localeCompare(y.bakugan);
let list;
if (mode === 'low') list = pool.sort((x, y) => score(x)-score(y)||x.bakugan.localeCompare(y.bakugan));
else list = pool.sort(byVal);
list = list.slice(0, 12);
const key=power+'|'+mode+'#'+ list.map((r) => r.id + ':' + r.value + ':' + r.finish + ':' + r.notes + ':' + r.gPowerText).join('|');
if (st.key === key && el.childElementCount) return;
const again = st.p && st.key != null;
st.key = key;
if (motion && !st.p) el.classList.add('bk-pop'); else el.classList.remove('bk-pop');
st.p = true;
// On a filter change the cards fade and rise in with a short stagger instead of snapping.
if (motion && again) { el.classList.remove('bk-swap'); void el.offsetWidth; el.classList.add('bk-swap'); } else el.classList.remove('bk-swap');
if (!list.length) { const e = document.createElement('div'); e.className = 'bk-empty'; const t = document.createElement('span'); t.textContent = 'Nothing matches.'; const c = document.createElement('button'); c.type = 'button'; c.className = 'bk-clear'; c.textContent = 'Clear filters'; c.addEventListener('click', () => shelfF.reset()); e.append(t, c); el.replaceChildren(e); return; }
el.replaceChildren(...list.map((r, i) => {
const b = cssBall(r);
const card = document.createElement('div'); card.className = 'bk-piece'; card.style.setProperty('--c', b.c); card.style.setProperty('--d', (i * 70) + 'ms'); card.style.setProperty('--i', i);
const orb = document.createElement('div'); orb.className = 'orb'; orb.style.setProperty('--fd', (-i * .37) + 's');
const ballEl = document.createElement('div'); ballEl.className = ('bk-ballc ' + b.cls).trim(); ballEl.style.setProperty('--c', b.c); ballEl.style.background = ballBg(r); orb.append(ballEl);
const rk = document.createElement('div'); rk.className = 'rk'; rk.textContent = '#' + (i + 1);
const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = r.bakugan;
const ft = document.createElement('div'); ft.className = 'ft'; ft.textContent = [r.attribute, r.finish, r.notes].filter(Boolean).join(' · '); ft.title = ft.textContent; nm.title = r.bakugan;
const pr = document.createElement('div'); pr.className = 'pr'; pr.textContent=fmt(r);if(power)pr.title=window.bkPowerReference.describe(r).detail;card.append(orb,rk,nm,ft,pr); card.tabIndex = 0; card.addEventListener('click', (ev) => openCard(r, ev)); card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') openCard(r, null); }); return card;
}));
}
});

dash.draw('champs', {
mount: () => ({p: false}),
update: (el, st) => {
const power=M.get('showcase')==='power',all=dash.data('all');
let d=dash.data('attrTop'),ba=dash.data('byAttribute');
if(power&&all.status==='ok'){const groups=[...window.bkSchema.attributes].map(attribute=>({attribute,rows:all.data.filter(r=>r.attribute===attribute&&M.score(r)!=null)}));d={status:'ok',data:groups.flatMap(g=>g.rows.slice().sort((a,b)=>M.score(b)-M.score(a)||a.bakugan.localeCompare(b.bakugan)).slice(0,5).map((r,i)=>({...r,rank:i+1})))};ba={status:'ok',data:groups.map(g=>({attribute:g.attribute,pieces:g.rows.length,value:M.median(g.rows)??0,provisional:g.rows.some(r=>window.bkPowerReference.describe(r).provisional)}))};}else if(power)return;
const score=power?M.score:r=>r.value,fmt=power?M.label:r=>money(r.value);
if (d.status === 'error' || ba.status === 'error') { el.textContent = 'The attribute leaders could not load.'; return; }
if (d.status !== 'ok' || ba.status !== 'ok') { if (!el.childElementCount) el.textContent = '—'; return; }
const key=JSON.stringify([power,d.data,ba.data]);
if (st.key === key && el.childElementCount) return;
st.key = key;
// Metric changes reuse the existing card cascade and bar growth; ordinary data refreshes stay quiet.
const metricChanged=st.p&&st.power!==power,enter=motion&&(!st.p||metricChanged);
st.power=power;el.classList.remove('bk-pop');if(enter){void el.offsetWidth;el.classList.add('bk-pop');}
if(metricChanged)st.p=false;
// Most valuable attribute first (by the attribute's total value).
const totOf = (a) => (ba.data.find((r) => r.attribute === a) || {}).value || 0;
const attrs = [...window.bkSchema.attributes].filter((a) => d.data.some((r) => r.attribute === a)).sort((x, y) => totOf(y) - totOf(x));
el.replaceChildren(...attrs.map((a, ai) => {
const rows = d.data.filter((r) => r.attribute === a), tot = ba.data.find((r) => r.attribute === a);
const card = document.createElement('article'); card.className = 'bk-champ'; card.style.setProperty('--c', C[a]); card.style.setProperty('--d', (ai * 90) + 'ms');
const head = document.createElement('header');
const orb = document.createElement('div'); orb.className = 'orb'; orb.style.setProperty('--fd', (-ai * .5) + 's');
// Showcase headings represent attributes, not the finish of their highest-priced piece.
const champ = attrBall(a);
const b = cssBall(champ);
const ballEl = document.createElement('div'); ballEl.className = ('bk-ballc ' + b.cls).trim(); ballEl.style.setProperty('--c', b.c); ballEl.style.background = ballBg(champ); orb.append(ballEl);
const info = document.createElement('div');
const h = document.createElement('h3'); h.textContent = a;
const t = document.createElement('div'); t.className = 'tot';
if(power&&tot){const tv=document.createElement('b');tv.textContent=M.fmt(tot.value)+(tot.provisional?'*':'');t.append(tv,' median · '+tot.pieces+' pieces');}
else if (tot) {
const w = 'attribute=' + encodeURIComponent(a);
const tv = document.createElement('b'); tv.dataset.source = 'byAttribute'; tv.dataset.field = 'value'; tv.dataset.where = w; tv.textContent = money(tot.value);
const tp = document.createElement('span'); tp.dataset.source = 'byAttribute'; tp.dataset.field = 'pieces'; tp.dataset.where = w; tp.textContent = tot.pieces;
t.append(tv, ' across ', tp, ' pieces');
}
info.append(h, t); head.append(orb, info);
const ol = document.createElement('ol'); const max=score(rows[0])||1;
rows.forEach((r) => {
const li = document.createElement('li');
const rk = document.createElement('span'); rk.className = 'rk'; rk.textContent = r.rank;
const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = r.bakugan;
const extra = [r.finish, r.notes].filter(Boolean).join(' · ');
if (extra) { const sm = document.createElement('small'); sm.textContent = extra; nm.append(sm); }
const pr=document.createElement('span');pr.className='pr';if(!power){pr.dataset.source='attrTop';pr.dataset.field='value';pr.dataset.where='attribute='+encodeURIComponent(a)+'&rank='+r.rank;}else pr.title=window.bkPowerReference.describe(r).detail;pr.textContent=fmt(r);
const bar = document.createElement('div'); bar.className = 'bk-bar';
const fill = document.createElement('i'); fill.dataset.w = (score(r)/max*100).toFixed(1) + '%'; fill.style.background = C[a]; bar.append(fill);
li.append(rk, nm, pr, document.createElement('span'), bar); if (r.id) li.addEventListener('click', (ev) => openCard(r, ev)); ol.append(li);
});
card.append(head, ol); return card;
}));
grow(el, st);
}
});
}
