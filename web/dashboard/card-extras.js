{
const {mk,mark,orbOf,rowById,factById,brawl,motion,money,C,subline} = window.bkCardViews;
// Bakugan of the day: the same piece all day, a new one each day.
dash.draw('spotlight', (el) => {
const d = dash.data('all');
if (d.status === 'loading') return;
el.classList.remove('dash-skeleton');
if (d.status !== 'ok' || !d.data.length) { el.textContent = d.status === 'error' ? 'The spotlight could not load.' : '—'; return; }
const pool = d.data.filter((r) => r.value != null).sort((a, b) => a.id.localeCompare(b.id));
if (!pool.length) { el.textContent = '—'; return; }
const day = d3.timeFormat('%Y-%m-%d')(new Date());
let h = 2166136261; for (const ch of day) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
const r = pool[h % pool.length], f = factById(r.id);
el.style.setProperty('--c', C[r.group] || C.Other);
const info = mk('div', 'bk-spot-info');
info.append(mk('div','bk-spot-name',r.bakugan),mk('div','bk-spot-sub',subline(r)));const gp=mk('div','bk-spot-sub');window.bkPowerReference.paint(gp,r);info.append(gp);
const val = mk('div', 'bk-spot-val'); val.append(mark(mk('b', null, money(r.value)), 'all', 'value', r.id));
const open = mk('button', 'bk-btn ghost', 'Open card'); open.type = 'button';
open.addEventListener('click', (ev) => window.bkOpen(r, ev));
el.replaceChildren(orbOf(r, 72), info, val, open);
});

// Brawl arena.
dash.draw('brawl', {
mount: (el) => {
const st = {ac: new AbortController(), timer: null,metric:'power'};
const score=r=>st.metric==='power'?window.bkPowerReference.powerScore(r):r.value;st.score=score;
const sec = el.closest('section') || document;
const pick = () => {
const d = dash.data('all'); const pool = d.status === 'ok' ? d.data.filter(r=>score(r)!=null) : [];
if (pool.length < 2) return;
const i = Math.floor(Math.random() * pool.length); let j = Math.floor(Math.random() * (pool.length - 1)); if (j >= i) j++;
brawl.a = pool[i].id; brawl.b = pool[j].id; brawl.phase = 'ready'; brawl.next = 'a';
};
st.pick = pick;
sec.querySelectorAll('[data-brawl]').forEach((btn) => btn.addEventListener('click', () => {
if((btn.dataset.brawl==='power'&&st.metric==='power')||(btn.dataset.brawl==='price'&&st.metric==='value'))return;
clearTimeout(st.timer);
if(btn.dataset.brawl==='power'||btn.dataset.brawl==='price'){
 const metric=btn.dataset.brawl==='power'?'power':'value';if(st.metric===metric)return;
 st.metric=metric;st.metricChanged=true;sec.querySelectorAll('[data-brawl=power],[data-brawl=price]').forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
 const a=rowById(brawl.a),b=rowById(brawl.b);if(!a||!b||score(a)==null||score(b)==null)pick();
 brawl.phase='ready';dash.draw('brawl');return;
}
if (btn.dataset.brawl === 'random') { pick(); dash.draw('brawl'); return; }
if (!brawl.a || !brawl.b) pick();
brawl.phase = motion ? 'clash' : 'done'; dash.draw('brawl');
if (motion) st.timer = setTimeout(() => { brawl.phase = 'done'; dash.draw('brawl'); }, 1500);
}, {signal: st.ac.signal}));
return st;
},
update: (el, st) => {
const d = dash.data('all');
if (d.status !== 'ok') { el.textContent = d.status === 'error' ? 'The fighters could not load.' : '—'; return; }
if(!brawl.a||!brawl.b||!rowById(brawl.a)||!rowById(brawl.b)||st.score(rowById(brawl.a))==null||st.score(rowById(brawl.b))==null)st.pick();
const A = rowById(brawl.a), B = rowById(brawl.b);
if (!A || !B) { el.textContent = '—'; return; }
const done = brawl.phase === 'done';
const sa=st.score(A),sb=st.score(B);const res=done&&sa!=null&&sb!=null?(sa===sb?'tie':sa>sb?'a':'b'):null;
el.className = 'bk-arena phase-' + brawl.phase;
const fighter = (r, side) => {
const w = mk('div', 'bk-fighter side-' + side + (res ? (res === 'tie' ? ' tie' : res === side ? ' win' : ' lose') : ''));
w.style.setProperty('--c', C[r.group] || C.Other);
const o = orbOf(r, 104); o.classList.add('bk-fball');
const badge = mk('div', 'bk-fbadge', res === 'tie' ? 'Draw' : res === side ? 'Wins!' : res ? 'Knocked out' : '');
const val = mk('div', 'bk-fval');
if(done){if(st.metric==='power'){val.textContent=window.bkPowerReference.rankLabel(r);val.title=window.bkPowerReference.rankNote;}else val.append(mark(mk('b',null,money(r.value)),'all','value',r.id));}else val.textContent='?';
w.append(badge, o, mk('div', 'bk-fname', r.bakugan), mk('div', 'bk-fsub', subline(r)), val);
w.addEventListener('click', (ev) => { if (ev.target.closest('.bk-fball')) window.bkOpen(r, ev); });
return w;
};
el.replaceChildren(fighter(A,'a'),mk('div','bk-vs','VS'),fighter(B,'b'));
if(st.metricChanged&&motion){void el.offsetWidth;el.classList.add('bk-fadein');}st.metricChanged=false;
},
unmount: (el, st) => { if (st) { clearTimeout(st.timer); st.ac.abort(); } }
});
}
