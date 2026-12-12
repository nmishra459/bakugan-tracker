{
const {money, motion, openCard, tierF, failed, tipFor, tipMove, showTip, grow} = window.bkCore;
const {C, ballBg, ball, cssBall} = window.bkBallArt;

// Price Spread: every piece as a ball on a log price axis, split into price bands.
// Under each band: its name, the value it holds, and how many pieces are in it.

// Charts far below the screen get their first drawing done when the browser is idle, so opening the page isn't one
// long freeze. Returns true when this draw should wait.
window.bkLater = (el, st, name) => {
if (st.p || st.idleGo) return false;
// Only the Breakdown at the top of the page draws straight away; the rest waits for the first idle moment.
const sec = el.closest('section'); if (!sec || sec.id === 'display-case') return false;
if (!st.idleSet) {
st.idleSet = true;
const go = () => { if (st.idleGo) return; st.idleGo = true; if (st.observer) st.observer.disconnect(); if (el.isConnected) dash.draw(name); };
const schedule = () => { if (window.requestIdleCallback) requestIdleCallback(go, {timeout: 1200}); else setTimeout(go, 0); };
if (window.IntersectionObserver) {
st.observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { st.observer.disconnect(); schedule(); } }, {rootMargin: '500px'});
st.observer.observe(sec);
} else schedule();
}
return true;
};
dash.draw('swarm', {
mount: () => ({p: false, pos: new Map()}),
update: (el, st) => {
if (window.bkLater(el, st, 'swarm')) return;
const d = dash.data('all'), sm = dash.data('summary'), tb = dash.data('tiers');
if (failed(el, d, 'The prices could not load.')) return;
const M=window.bkPowerMetric,power=M.get('inventory')==='power',score=power?M.score:r=>r.value,fmt=power?M.fmt:money;
const all=d.data.filter(r=>score(r)!=null&&(power?score(r)>=0:score(r)>0));
if (!all.length) { el.textContent=power?'No comparable G-Powers.':'—';st.dataKey=null;return; }
// Follows the search and filters at the top of Prices.
const f = tierF, act = !!(f && f.active()), sig = act ? f.sig() : '';
const rows = act ? all.filter(f.pass) : all;
// Hidden (the Support side is showing): nothing to lay out; it is redrawn at its real width when it comes back.
if (!el.clientWidth && st.dataKey) return;
const W = el.clientWidth || 600, narrow = W < 560;
const dataKey = W+'|'+power+'|'+all.map(r=>[r.id,score(r),r.gPowerText,r.attribute,r.finish,r.notes].join(':')).join(',');
if (st.dataKey === dataKey && st.sig === sig && el.childElementCount) return;
const sameData=st.dataKey===dataKey,refilter=sameData&&st.sig!==sig;
// A metric switch is a new scale for the same pieces, not a new chart.
const metricChanged=st.p&&st.power!==power;
const morph=metricChanged&&!narrow&&st.width===W&&st.mode==='swarm'&&st.svg&&el.contains(st.svg)&&st.layer&&el.contains(st.layer);
st.dataKey=dataKey;st.sig=sig;st.power=power;st.width=W;
const TC = ['#b197fc', '#74c0fc', '#8ce99a', '#ffd43b', '#ffa94d', '#ff6b6b'], TK = ['F', 'D', 'C', 'B', 'A', 'S'];
const BANDS = power?M.keys.filter(k=>k!=='U').reverse().map(k=>[M.tiers[k][2],M.tiers[k][3],M.tiers[k][1]]):[[0, 10, 'Under $10'], [10, 25, '$10–24'], [25, 50, '$25–49'], [50, 100, '$50–99'], [100, 200, '$100–199'], [200, Infinity, '$200+']];
// Band totals: the published tier figures when unfiltered, otherwise summed from the matching pieces.
const bandStat = (i) => {
const [lo, hi] = BANDS[i], rs = rows.filter(r=>score(r)>=lo&&score(r)<hi);
const t = !power&&!act && tb.status === 'ok' ? tb.data[i] : null;
return {rs, t, value: t ? t.value : d3.sum(rs,score), median:d3.median(rs,score)??null, pieces: t ? t.pieces : rs.length};
};
// Each band's share of the value on show, as a whole percent.
const share = (v) => { const tot = d3.sum(BANDS, (_, j) => bandStat(j).value); return tot ? Math.round(v / tot * 100) + '%' : ''; };
const setNum = (node, text, t, field) => {
node.textContent = text;
if (t) Object.assign(node.dataset, {source: 'tiers', field, where: 'tier=' + encodeURIComponent(t.tier)});
else { delete node.dataset.source; delete node.dataset.field; delete node.dataset.where; }
};
const fadeIn = motion && !st.p;

// ---- phones: one strip per price band ----
if (narrow) {
st.mode = 'strip'; st.svg = null;
const med = power||act ? d3.median(rows,score) : sm.status === 'ok' && sm.data[0] ? sm.data[0].median : null;
const wrap = document.createElement('div'); wrap.className = 'bk-strips' + (fadeIn ? ' bk-fadein' : (refilter||metricChanged) && motion ? ' bk-refade' : '');
BANDS.map((b, i) => i).reverse().forEach((i) => {
const [lo, hi, name] = BANDS[i], s = bandStat(i);
const rs = s.rs.slice().sort((x, y) => score(y)-score(x)||x.bakugan.localeCompare(y.bakugan));
const band = document.createElement('div'); band.className = 'bk-band' + (rs.length ? '' : ' empty');
const head = document.createElement('div'); head.className = 'h';
const n = document.createElement('span'); n.className = 'n'; n.textContent = name; n.style.color = TC[i];
if (med != null && med >= lo && med < hi) n.append(Object.assign(document.createElement('em'), {textContent: 'median ' + fmt(med)+(power&&rows.some(r=>window.bkPowerReference.describe(r).provisional)?'*':'')}));
const v = document.createElement('b'); setNum(v,power?(s.median===null?'—':fmt(s.median)+(s.rs.some(r=>window.bkPowerReference.describe(r).provisional)?'*':'')):money(s.value),s.t,'value');
const k = document.createElement('span'); k.className = 'k'; k.textContent = s.pieces+' pcs'+(power?(rows.length?' · '+Math.round(s.pieces/rows.length*100)+'%':''):(s.value?' · '+share(s.value):''));
head.append(n, k, v);
const dots = document.createElement('div'); dots.className = 'dots';
rs.forEach((r) => {
const b = cssBall(r); const dot = document.createElement('button'); dot.type = 'button'; dot.className = ('bk-ballc ' + b.cls).trim();
dot.style.setProperty('--c', b.c); dot.style.background = ballBg(r); dot.title = (r.attribute ? r.attribute + ' ' : '') + r.bakugan+' · '+(power?M.label(r):money(r.value));
dot.setAttribute('aria-label', dot.title); dot.addEventListener('click', (ev) => openCard(r, ev));
dots.append(dot);
});
band.append(head, dots); wrap.append(band);
});
el.replaceChildren(wrap); st.p = true; return;
}

// ---- wide: every piece placed by price. Balls are HTML moved with CSS transforms (GPU), and grow when fewer are shown ----
const SH = 220, BH = 62, H = SH + BH, m = {l: 10, r: 10, t: 14};
const lo=power?0:Math.min(Math.max(1,d3.min(all,score)*.8),9),hi=power?Math.max(1200,Math.ceil((d3.max(all,score)||0)/200)*200+100):Math.max(d3.max(all,score)*1.15,260);
const x = (power?d3.scaleLinear():d3.scaleLog()).domain([lo, hi]).range([m.l, W - m.r]).clamp(true);
const edges = power?[lo,200,400,600,800,1000,hi]:[lo,10,25,50,100,200,hi];
const yTop = m.t, yBot = SH - 16, cy = (yTop + yBot) / 2;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
if (!sameData || st.mode !== 'swarm' || !st.svg || !el.contains(st.svg)) {
st.mode='swarm';if(!morph){st.pos=new Map();st.balls=new Map();st.mx=null;}
let s = `<div class="bk-sw" style="height:${H}px"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${power?'Every comparable piece placed by highest G-Power, with median per band':'Every piece placed by price, with the value held in each price band'}">`;
BANDS.forEach((b, i) => { const x0 = x(edges[i]), x1 = x(edges[i + 1]); s += `<rect x="${x0}" y="${yTop - 6}" width="${Math.max(0, x1 - x0)}" height="${SH - yTop + 2}" class="sw-band" fill="none"/>`; });
BANDS.forEach((b, i) => { if (i) s += `<line x1="${x(edges[i])}" x2="${x(edges[i])}" y1="${yTop - 4}" y2="${SH - 4}" class="sw-sep"/>`; });
s += `<line x1="${m.l}" x2="${W - m.r}" y1="${SH - 4}" y2="${SH - 4}" class="sw-axis"/>`;
s += `<g class="md" opacity="0"><line y1="${yTop - 6}" y2="${yBot}" class="sw-md"/><text x="5" y="${yTop + 4}" font-size="12" class="sw-mdt">median</text></g>`;
BANDS.forEach((b, i) => {
const cx = (x(edges[i]) + x(edges[i + 1])) / 2;
s += `<text x="${cx}" y="${SH + 12}" text-anchor="middle" font-size="12" class="sw-lab"><tspan class="sw-tk">${TK[i]}</tspan>  ${esc(b[2])}</text>`;
s += `<text class="zv sw-v" data-i="${i}" x="${cx}" y="${SH + 35}" text-anchor="middle" font-size="19"></text>`;
s += `<text x="${cx}" y="${SH + 53}" text-anchor="middle" font-size="12" class="sw-lab"><tspan class="zk" data-i="${i}"></tspan> pieces<tspan class="zp" data-i="${i}"></tspan></text>`;
});
s += '</svg><div class="bk-swb"></div></div>';
if(morph){
 // Keep the live ball layer, pointer handlers and previous positions. Only the axis changes.
 const template=document.createElement('template');template.innerHTML=s;
 const next=template.content.querySelector('svg'),oldMedian=st.svg.querySelector('.md');
 const md=next.querySelector('.md');if(oldMedian?.hasAttribute('transform')){md.setAttribute('transform',oldMedian.getAttribute('transform'));md.setAttribute('opacity',oldMedian.getAttribute('opacity')||'1');}
 if(motion)next.classList.add('bk-refade');st.svg.replaceWith(next);st.svg=next;st.tip.hidden=true;
}else{
 el.innerHTML=s;st.svg=el.querySelector('svg');st.layer=el.querySelector('.bk-swb');st.tip=tipFor(el);
 if(fadeIn)el.firstElementChild.classList.add('bk-fadein');
 const tip=st.tip,layer=st.layer;
layer.addEventListener('pointerover', (ev) => { const b = ev.target.closest('.bk-sb'); if (!b || b.classList.contains('out')) return; const bb = el.getBoundingClientRect(); showTip(el, tip, b.__r, ev.clientX - bb.left, ev.clientY - bb.top); });
layer.addEventListener('pointermove', (ev) => { if (tip.hidden) return; const bb = el.getBoundingClientRect(); tipMove(el, tip, ev.clientX - bb.left, ev.clientY - bb.top, el.clientWidth); });
layer.addEventListener('pointerout', (ev) => { const b = ev.target.closest('.bk-sb'); if (b && !(ev.relatedTarget && b.contains(ev.relatedTarget))) tip.hidden = true; });
layer.addEventListener('click', (ev) => { const b = ev.target.closest('.bk-sb'); if (!b || b.classList.contains('out')) return; tip.hidden = true; openCard(b.__r, ev); });
}
}
const svg=d3.select(st.svg),animate=motion&&(refilter||morph);
BANDS.forEach((b, i) => {
const s = bandStat(i);
setNum(st.svg.querySelector(`.zv[data-i="${i}"]`), s.pieces?(power?fmt(s.median)+(s.rs.some(r=>window.bkPowerReference.describe(r).provisional)?'*':''):money(s.value)):'—', s.t, 'value');
setNum(st.svg.querySelector(`.zk[data-i="${i}"]`), String(s.pieces), s.t, 'pieces');
const zp = st.svg.querySelector(`.zp[data-i="${i}"]`); if(zp)zp.textContent=power?(rows.length?' · '+Math.round(s.pieces/rows.length*100)+'%':''):(s.value?' · '+share(s.value):'');
});
const med=power||act?d3.median(rows,score):sm.status==='ok'&&sm.data[0]?sm.data[0].median:null;
const mg = svg.select('.md'), mx=med!=null?x(med):null;
if (mx != null) { (animate && st.mx != null ? mg.transition().duration(700).ease(d3.easeCubicInOut) : mg.interrupt()).attr('transform', `translate(${mx},0)`).attr('opacity', 1); st.mx = mx; }
else mg.attr('opacity', 0);

// Ball size: by value, then scaled up when the filter leaves fewer pieces, so the chart stays full.
const vmax=Math.max(1,d3.max(all,score)),rad0=r=>Math.max(3,4.4*(.75+.9*Math.sqrt(score(r)/vmax)));
const area = d3.sum(rows, (r) => Math.PI * rad0(r) * rad0(r)) || 1, plot = (W - m.l - m.r) * (yBot - yTop);
let k = Math.max(1, Math.min(3.4, Math.sqrt(plot * .15 / area))), nodes;
// The unfiltered layout is remembered in the browser: next visit, if the pieces are unchanged, it is reused as is.
const hk = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
const ckey = !act ? 'bk-swarm-' + hk(dataKey) : null;
let cached = null; if (ckey) { try { cached = JSON.parse(localStorage.getItem(power?'bk-power-swarm':'bk-swarm') || 'null'); } catch (e) {} if (!cached || cached.k !== ckey) cached = null; }
if (cached) { const m0 = new Map(cached.n.map((q) => [q[0], q])); nodes = rows.map((r) => { const q = m0.get(r.id); return q ? {r, x: q[1], y: q[2], rad: q[3]} : null; }); if (nodes.some((n) => !n)) { nodes = null; cached = null; } }
// Each try starts from where the last one left the balls, so later tries settle in far fewer steps.
for (let tries = 0; tries < 5 && !cached; tries++) {
nodes = rows.map((r, j) => { const q = nodes ? nodes[j] : st.pos.get(r.id); return {r, rad: rad0(r) * k, x: q ? q.x : x(score(r)), y: q ? q.y : cy}; });
const warm = tries > 0 || st.pos.size > 0;
const sim = d3.forceSimulation(nodes).alpha(warm ? .5 : 1).alphaDecay(.045).force('x', d3.forceX((n) => x(score(n.r))).strength(.7)).force('y', d3.forceY(cy).strength(.07))
.force('c', d3.forceCollide((n) => n.rad + .6).iterations(2)).stop();
for (let i = 0, nT = warm ? 70 : 120; i < nT; i++) sim.tick();
// Too crowded for the chart's height at this size? Shrink a little and lay out again.
const over = nodes.filter((n) => n.y - n.rad < yTop - 2 || n.y + n.rad > yBot + 2).length;
if (k === 1 || over <= Math.max(1, nodes.length * .02)) break;
k = Math.max(1, k * .82);
}
if (ckey && !cached) { try { localStorage.setItem(power?'bk-power-swarm':'bk-swarm', JSON.stringify({k: ckey, n: nodes.map((n) => [n.r.id, +n.x.toFixed(1), +n.y.toFixed(1), +n.rad.toFixed(2)])})); } catch (e) {} }
const fy = (n) => Math.max(yTop + n.rad, Math.min(yBot - n.rad, n.y));
const layer = st.layer, seen = new Set(), pops = [];
if (animate) { layer.classList.add('moving'); clearTimeout(st.mt); st.mt = setTimeout(() => layer.classList.remove('moving'), 1000); }
nodes.forEach((n) => {
const y = fy(n); st.pos.set(n.r.id, {x: n.x, y}); seen.add(n.r.id);
let b = st.balls.get(n.r.id), fresh = false;
if (!b) {
b = document.createElement('i'); b.className = 'bk-sb'; b.style.background = ballBg(n.r);
b.dataset.id=n.r.id;
layer.append(b);st.balls.set(n.r.id,b);fresh=true;
}
b.__r=n.r;
const bg=ballBg(n.r);if(b.__bg!==bg){b.style.background=bg;b.__bg=bg;}
b.setAttribute('aria-label',(n.r.attribute?n.r.attribute+' ':'')+n.r.bakugan+' · '+(power?M.label(n.r):money(n.r.value)));
if (fresh && animate) { b.style.transition = 'none'; b.classList.add('out'); pops.push(b); } else b.classList.remove('out');
b.style.setProperty('--x', n.x.toFixed(1) + 'px'); b.style.setProperty('--y', y.toFixed(1) + 'px'); b.style.setProperty('--s', (n.rad / 50).toFixed(4));
});
if (pops.length) { void layer.offsetWidth; pops.forEach((b) => { b.style.transition = ''; b.classList.remove('out'); }); }
// Filtered-out balls shrink away and stay parked, ready to come back.
st.balls.forEach((b, id) => { if (!seen.has(id)) b.classList.add('out'); });
st.p = true;
},
unmount: () => {}
});
}
