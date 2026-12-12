
{
const {ballBg, cssBall, C, money} = window.bk;
const pct = d3.format('.0%');
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const SIX = [...window.bkSchema.attributes];
const enc = (v) => encodeURIComponent(String(v));
const {mk} = window.bkDom;
const mark = (e, src, field, id) => { e.dataset.source = src; e.dataset.field = field; e.dataset.where = 'id=' + enc(id); return e; };
const {spinnable} = window.bkCardMotion;
const orbOf = (r, size) => {
const b = cssBall(r); const o = mk('div', 'bk-orbx'); o.style.width = o.style.height = size + 'px';
const ball = mk('div', ('bk-ballc ' + b.cls).trim()); ball.style.setProperty('--c', b.c); ball.style.background = ballBg(r); o.append(ball); return o;
};
const rowById = (id) => { const d = dash.data('all'); return d.status === 'ok' ? d.data.find((r) => r.id === id) : null; };
const supList = () => { const d = dash.data('support'); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
const supById = (id) => (/^sup-/.test(String(id)) ? supList().find((r) => r.id === id) : null);
const supOrder = () => supList().slice().sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id)));
const allPowerRank=r=>{const d=dash.data('all'),s=window.bkPowerReference.powerScore(r);return s===null||d.status!=='ok'?null:1+d.data.filter(x=>{const v=window.bkPowerReference.powerScore(x);return v!==null&&v>s;}).length;};
// Keep the original three-stat grid intact. Power belongs beneath the price, not in another tile.
const powerLine=(r,support=false)=>{
 const reference=window.bkPowerReference,d=reference.describe(r);
 const line=mk('div','bk-tc-power'),reading=mk('div','bk-tc-power-reading');
 const label=mk('span','l',support&&r.type!=='Trap'?'Power bonus':'G-Power');
 const value=mk('b','v');reference.paint(value,r,{unit:false});
 // Keep the rank available as detail, rather than competing with the primary price rank.
 const rank=support?null:allPowerRank(r);
 if(rank!==null){value.title+=' · Estimated power rank #'+rank+'. '+reference.rankNote;value.setAttribute('aria-label',value.title);}
 reading.append(label,value);line.append(reading);
 if(d.provisional)line.append(mk('small','bk-tc-power-status','* Provisional'));
 return line;
};
const factById = (id) => { const f = dash.data('facts'); return f.status === 'ok' && f.data ? f.data.find((x) => x.id === id) : null; };
const subline = (r) => [r.attribute || 'No attribute', r.finish, r.notes].filter(Boolean).join(' · ');

// Shared Brawl arena state.
const brawl = window.bkBrawl = window.bkBrawl || {a: null, b: null, phase: 'ready', next: 'a'};

// A support piece's card: the same card, with the piece's shape in place of the ball and the details support pieces have.
const SUP_C = {Pyrus: '#ff5a3d', Aquos: '#3b8cff', Darkus: '#9b6bff', Haos: '#ffc425', Subterra: '#d08a3e', Ventus: '#2fd07a'};
const supCard = (el, st, r) => {
el.classList.add('open');
const back = mk('div', 'bk-cv-back'); back.addEventListener('click', st.close);
const slide = st.dir && motion ? (st.dir > 0 ? ' from-r' : ' from-l') : ''; st.dir = 0;
const card = mk('article', 'bk-tc bk-tc-sup' + (st.fresh && motion ? ' fresh' : '') + slide);
card.style.setProperty('--c', r.type === 'BakuNano' ? '#8b96ab' : (SUP_C[r.attribute] || '#8b96ab'));
card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', r.name);
const x = mk('button', 'bk-tc-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', st.close);
const top = mk('div', 'bk-tc-top'); top.append(mk('span', 'bk-tc-attr', r.type === 'BakuNano' ? 'BakuNano' : (r.attribute || 'No attribute')));
const stage = mk('div', 'bk-tc-stage'); const art = mk('div', 'bk-tc-sart'); art.innerHTML = window.bkSupportArt ? window.bkSupportArt(r) : ''; stage.append(art);
const navBtn = (cls, label, k, glyph) => { const b = mk('button', 'bk-tc-nav ' + cls); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = glyph; b.addEventListener('click', (e) => { e.stopPropagation(); st.focusNav = cls; st.step(k); }); return b; };
const prev = navBtn('prev', 'Previous piece', -1, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
const next = navBtn('next', 'Next piece', 1, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
stage.append(prev, next);
const nm = mk('h3', 'bk-tc-name', r.name);
nm.append(mk('span', 'bk-tc-season', [r.type, r.season].filter(Boolean).join(' · ')));
const sub = mk('div', 'bk-tc-sub', [r.accent ? r.accent + ' accent' : '', r.diecast ? 'Diecast' : '', r.notes].filter(Boolean).join(' · ') || 'Standard');
const hero = mk('div', 'bk-tc-val', r.value == null ? '—' : money(r.value));
const all = supList();
const stats = mk('div', 'bk-tc-stats');
const stat = (label, v) => { const s = mk('div', 'bk-tc-stat'); s.append(mk('span', 'l', label), mk('b', 'v', v)); stats.append(s); };
// Rank and Beats among all support pieces, like a Bakugan card; copies of this exact piece.
const copies = all.filter((p) => p.name.toLowerCase() === r.name.toLowerCase());
if (r.value != null) { stat('Rank', '#' + (1 + all.filter((p) => (p.value ?? -1) > r.value).length)); stat('Beats', pct(all.length > 1 ? all.filter((p) => p.value != null && p.value < r.value).length / (all.length - 1) : 0)); }
stat('Copies', String(copies.length));
// Coverage, as on a Bakugan card: which attributes (or, for BakuNano, which accents) of this piece you own.
const vers = mk('div', 'bk-tc-vers'), dots = mk('div', 'bk-tc-dots bk-tc-sdots');
const nano = r.type === 'BakuNano', opts = nano ? [...window.bkSchema.accents] : [...window.bkSchema.attributes];
vers.append(mk('span', 'l', nano ? 'Accent coverage' : 'Attribute coverage'));
opts.forEach((o) => { const has = copies.some((p) => (nano ? p.accent : p.attribute) === o); const d = mk('i', has ? 'on' : '');
d.innerHTML = window.bkSupportArt ? window.bkSupportArt({...r, attribute: nano ? r.attribute : o, accent: nano ? o : r.accent, diecast: false}) : '';
d.title = o + (has ? ' — owned' : ' — missing'); dots.append(d); });
vers.append(dots);
// The other copies of this same piece you own (other attributes or accents); tap one to flip the card to it.
const typeEl = mk('div', 'bk-tc-mold'), lab = mk('span', 'l', 'All ' + copies.length + ' ' + r.name), strip = mk('div', 'bk-tc-sib bk-tc-ssib');
copies.slice().sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name)).slice(0, 40).forEach((p) => {
const b = mk('button', p.id === r.id ? 'on' : ''); b.type = 'button'; b.innerHTML = window.bkSupportArt ? window.bkSupportArt(p) : '';
b.title = [p.name, p.attribute, p.accent, p.value == null ? null : money(p.value)].filter(Boolean).join(' · '); b.setAttribute('aria-label', b.title);
if (p.id !== r.id) b.addEventListener('click', (e) => { e.stopPropagation(); st.id = p.id; dash.draw('cardview'); });
strip.append(b); });
typeEl.append(lab, strip);
const q = ['Bakugan', r.name, r.type === 'Battle Gear' || r.type === 'Trap' ? '' : r.type, r.accent].filter(Boolean).join(' ');
const price = mk('a', 'bk-tc-price', 'Check sold prices on eBay ↗');
price.href = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(q) + '&LH_Sold=1&LH_Complete=1'; price.target = '_blank'; price.rel = 'noopener noreferrer';
const save = mk('button', 'bk-tc-price bk-tc-save bk-icon-save'); save.type = 'button'; save.title = 'Download PNG'; save.setAttribute('aria-label','Save as image'); save.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
save.addEventListener('click', () => { if (window.bkSnap) window.bkSnap(card, r.name, save); });
const links = mk('div', 'bk-tc-links'); links.append(price, save);
card.append(x,top,stage,nm,sub,hero,powerLine(r,true),stats,vers,...(copies.length>1?[typeEl]:[]),links);
let sx = null, sy = null;
card.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; });
card.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) st.step(dx < 0 ? 1 : -1); });
el.replaceChildren(back, card);
const host = el.parentElement; const hr = host.getBoundingClientRect(), ch = card.offsetHeight || 460;
const want = (st.y != null ? st.y - hr.top : (window.innerHeight / 2) - hr.top) - ch / 2;
card.style.top = Math.max(16, Math.min(want, host.scrollHeight - ch - 16)) + 'px';
if (st.fresh) { st.fresh = false; if (!matchMedia('(max-width:600px), (max-height:600px)').matches) requestAnimationFrame(() => card.scrollIntoView({block: 'nearest', behavior: motion ? 'smooth' : 'auto'})); x.focus({preventScroll: true}); }
else if (st.focusNav) { (st.focusNav === 'next' ? next : prev).focus({preventScroll: true}); st.focusNav = null; }
};

// Piece card: opens over the page wherever a piece is tapped.
dash.draw('cardview', {
mount: (el) => {
const st = {id: null, y: null, ac: new AbortController()};
const close = () => { st.id = null; dash.draw('cardview'); };
window.addEventListener('bk:open', (ev) => { st.id = ev.detail.id; st.y = ev.detail.y; st.fresh = true; dash.draw('cardview'); }, {signal: st.ac.signal});
// Step through every piece, priciest first, without closing the card: arrows, arrow keys or a swipe.
const order = () => { const d = dash.data('all'); return d.status === 'ok' ? d.data.filter((r) => r.value != null).sort((a, b) => b.value - a.value || a.bakugan.localeCompare(b.bakugan) || String(a.id).localeCompare(String(b.id))) : []; };
st.step = (k) => { const list = supById(st.id) ? supOrder() : order(); if (!list.length || !st.id) return; const i = list.findIndex((r) => r.id === st.id); const n = list[(Math.max(0, i) + k + list.length) % list.length]; st.id = n.id; st.dir = k; dash.draw('cardview'); };
window.addEventListener('keydown', (ev) => {
if (!st.id) return;
if (ev.key === 'Escape') close();
else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); st.focusNav = ev.key === 'ArrowRight' ? 'next' : 'prev'; st.step(ev.key === 'ArrowRight' ? 1 : -1); }
}, {signal: st.ac.signal});
st.close = close; return st;
},
update: (el, st) => {
const sp = st.id ? supById(st.id) : null;
if (sp) { supCard(el, st, sp); return; }
const r = st.id ? rowById(st.id) : null;
el.classList.toggle('open', !!r);
if (!r) { el.replaceChildren(); return; }
const f = factById(r.id);
const back = mk('div', 'bk-cv-back'); back.addEventListener('click', st.close);
const slide = st.dir && motion ? (st.dir > 0 ? ' from-r' : ' from-l') : ''; st.dir = 0;
const card = mk('article', 'bk-tc' + (st.fresh && motion ? ' fresh' : '') + slide); card.style.setProperty('--c', C[r.group] || C.Other);
card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', r.bakugan);
const x = mk('button', 'bk-tc-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', st.close);
const top = mk('div', 'bk-tc-top'); top.append(mk('span', 'bk-tc-attr', r.group === 'Attribute-less' ? (r.attribute || 'Attribute-less') : r.group));
const stage = mk('div', 'bk-tc-stage'); const orb = orbOf(r, 168); orb.classList.add('bk-tc-orb'); stage.append(orb);
spinnable(orb, r);
const navBtn = (cls, label, k, glyph) => { const b = mk('button', 'bk-tc-nav ' + cls); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = glyph; b.addEventListener('click', (e) => { e.stopPropagation(); st.focusNav = cls; st.step(k); }); return b; };
const prev = navBtn('prev', 'Previous piece', -1, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
const next = navBtn('next', 'Next piece', 1, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
stage.append(prev, next);
const nm = mk('h3', 'bk-tc-name', r.bakugan);
if (r.tab === 'B1') nm.append(mk('small', 'bk-b1', 'B1'));
if (r.tab === 'BakuTech') nm.append(mk('small', 'bk-b1 bt', 'BT'));
if (r.season) nm.append(mk('span', 'bk-tc-season', r.season + (/^A/.test(window.bkSub(r)) ? ' · ' + window.bkSubName[window.bkSub(r)] : '')));
const sub = mk('div', 'bk-tc-sub', [r.finish, r.notes].filter(Boolean).join(' · ') || 'Standard');
const hero = mark(mk('div', 'bk-tc-val', r.value == null ? '—' : money(r.value)), 'all', 'value', r.id);
const stats = mk('div', 'bk-tc-stats');
const stat = (label, valEl) => { const s = mk('div', 'bk-tc-stat'); s.append(mk('span', 'l', label), valEl); stats.append(s); };
if (f && f.rank != null) { const v = mk('b', 'v'); v.append('#', mark(mk('span', null, String(f.rank)), 'facts', 'rank', r.id)); stat('Rank', v); }
if (f && f.beats != null) stat('Beats', mark(mk('b', 'v', pct(f.beats)), 'facts', 'beats', r.id));
if (f) stat('Copies', mark(mk('b', 'v', String(f.copies)), 'facts', 'copies', r.id));

const vers = mk('div', 'bk-tc-vers'); vers.append(mk('span', 'l', 'Attribute coverage'));
const owned = f ? f.versions.split(',') : [];
const row = mk('div', 'bk-tc-dots');
SIX.forEach((g, gi) => { const d = mk('i', owned.includes(g) ? 'on' : ''); d.style.setProperty('--c', C[g]); d.style.background = ballBg({group: g, variant: gi}); d.title = g + (owned.includes(g) ? ' — owned' : ' — missing'); row.append(d); });
vers.append(row);
// Discreet price check: eBay sold listings for this exact piece.
const q = ['Bakugan', r.group === 'Attribute-less' ? r.attribute.replace(/\s*\/\s*/g, ' ') : r.group, r.bakugan.replace(/\?$/, ''), r.finish].filter(Boolean).join(' ');
const price = mk('a', 'bk-tc-price', 'Check sold prices on eBay ↗');
price.href = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(q) + '&LH_Sold=1&LH_Complete=1';
price.target = '_blank'; price.rel = 'noopener noreferrer';
// Every copy of this mold you own, priciest first; tap one to flip the card to it.
const allD = dash.data('all'), mold = window.bkMold(r.bakugan);
const sibs = allD.status === 'ok' ? allD.data.filter((p) => window.bkMold(p.bakugan) === mold).sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || String(a.id).localeCompare(String(b.id))) : [];
let moldEl = null;
if (sibs.length > 1) {
moldEl = mk('div', 'bk-tc-mold');
const lab = mk('span', 'l', 'All ' + sibs.length + ' ' + mold + (/s$/.test(mold) ? '' : 's'));
const strip = mk('div', 'bk-tc-sib');
sibs.slice(0, 30).forEach((p) => {
const b = mk('button', 'bk-ballc' + (p.id === r.id ? ' on' : '')); b.type = 'button';
b.style.setProperty('--c', C[p.group] || C.Other); b.style.background = ballBg(p);
b.title = [p.attribute || 'Attribute-less', p.finish, p.gPowerText ? 'G-Power: '+p.gPowerText : null, p.value == null ? null : money(p.value)].filter(Boolean).join(' · ');
b.setAttribute('aria-label', b.title);
if (p.id !== r.id) b.addEventListener('click', (e) => { e.stopPropagation(); st.id = p.id; dash.draw('cardview'); });
strip.append(b);
});
moldEl.append(lab, strip);
}
const save = mk('button', 'bk-tc-price bk-tc-save bk-icon-save'); save.type = 'button'; save.title = 'Download PNG'; save.setAttribute('aria-label','Save as image'); save.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
save.addEventListener('click', () => { if (window.bkSnap) window.bkSnap(card, r.bakugan, save); });
const links = mk('div', 'bk-tc-links'); links.append(price, save);
card.append(x,top,stage,nm,sub,hero,powerLine(r),stats,vers,...(moldEl?[moldEl]:[]),links);
// Swipe left or right on the card to move between pieces.
let sx = null, sy = null;
card.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; });
card.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) st.step(dx < 0 ? 1 : -1); });
el.replaceChildren(back, card);
// Place the card beside where the piece was tapped, kept inside the page.
const host = el.parentElement; const hr = host.getBoundingClientRect();
const ch = card.offsetHeight || 520;
const want = (st.y != null ? st.y - hr.top : (window.innerHeight / 2) - hr.top) - ch / 2;
card.style.top = Math.max(16, Math.min(want, host.scrollHeight - ch - 16)) + 'px';
if (st.fresh) { st.fresh = false; if (!matchMedia('(max-width:600px), (max-height:600px)').matches) requestAnimationFrame(() => card.scrollIntoView({block: 'nearest', behavior: motion ? 'smooth' : 'auto'})); x.focus({preventScroll: true}); }
else if (st.focusNav) { (st.focusNav === 'next' ? next : prev).focus({preventScroll: true}); st.focusNav = null; }
},
unmount: (el, st) => { if (st && st.ac) st.ac.abort(); }
});

window.bkCardViews = Object.freeze({mk,mark,orbOf,rowById,factById,brawl,motion,money,C,subline});
}
