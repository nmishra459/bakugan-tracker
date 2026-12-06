
{
const {ballBg, cssBall, C, money} = window.bk;
const pct = d3.format('.0%');
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const SIX = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'];
const enc = (v) => encodeURIComponent(String(v));
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mark = (e, src, field, id) => { e.dataset.source = src; e.dataset.field = field; e.dataset.where = 'id=' + enc(id); return e; };
const orbOf = (r, size) => {
const b = cssBall(r); const o = mk('div', 'bk-orbx'); o.style.width = o.style.height = size + 'px';
const ball = mk('div', ('bk-ballc ' + b.cls).trim()); ball.style.setProperty('--c', b.c); ball.style.background = ballBg(r); o.append(ball); return o;
};
const rowById = (id) => { const d = dash.data('all'); return d.status === 'ok' ? d.data.find((r) => r.id === id) : null; };
const factById = (id) => { const f = dash.data('facts'); return f.status === 'ok' && f.data ? f.data.find((x) => x.id === id) : null; };
const subline = (r) => [r.attribute || 'No attribute', r.finish, r.notes].filter(Boolean).join(' · ');

// Brawl state shared by the card's "Send to Brawl" button and the arena.
const brawl = window.bkBrawl = window.bkBrawl || {a: null, b: null, phase: 'ready', next: 'a'};
const sendToBrawl = (id) => {
if (brawl.a === id || brawl.b === id) return;
brawl[brawl.next] = id; brawl.next = brawl.next === 'a' ? 'b' : 'a'; brawl.phase = 'ready';
dash.draw('brawl');
document.querySelectorAll('#brawl').forEach((s) => s.scrollIntoView({behavior: motion ? 'smooth' : 'auto', block: 'start'}));
};

// Piece card: opens over the page wherever a piece is tapped.
dash.draw('cardview', {
mount: (el) => {
const st = {id: null, y: null, ac: new AbortController()};
const close = () => { st.id = null; dash.draw('cardview'); };
window.addEventListener('bk:open', (ev) => { st.id = ev.detail.id; st.y = ev.detail.y; st.fresh = true; dash.draw('cardview'); }, {signal: st.ac.signal});
// Step through every piece, priciest first, without closing the card: arrows, arrow keys or a swipe.
const order = () => { const d = dash.data('all'); return d.status === 'ok' ? d.data.filter((r) => r.value != null).sort((a, b) => b.value - a.value || a.bakugan.localeCompare(b.bakugan) || String(a.id).localeCompare(String(b.id))) : []; };
st.step = (k) => { const list = order(); if (!list.length || !st.id) return; const i = list.findIndex((r) => r.id === st.id); const n = list[(Math.max(0, i) + k + list.length) % list.length]; st.id = n.id; st.dir = k; dash.draw('cardview'); };
window.addEventListener('keydown', (ev) => {
if (!st.id) return;
if (ev.key === 'Escape') close();
else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); st.focusNav = ev.key === 'ArrowRight' ? 'next' : 'prev'; st.step(ev.key === 'ArrowRight' ? 1 : -1); }
}, {signal: st.ac.signal});
st.close = close; return st;
},
update: (el, st) => {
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
const navBtn = (cls, label, k, glyph) => { const b = mk('button', 'bk-tc-nav ' + cls); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = glyph; b.addEventListener('click', (e) => { e.stopPropagation(); st.focusNav = cls; st.step(k); }); return b; };
const prev = navBtn('prev', 'Previous piece', -1, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
const next = navBtn('next', 'Next piece', 1, '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
stage.append(prev, next);
const nm = mk('h3', 'bk-tc-name', r.bakugan);
if (r.tab === 'B1') nm.append(mk('small', 'bk-b1', 'B1'));
if (r.tab === 'BakuTech') nm.append(mk('small', 'bk-b1 bt', 'BT'));
if (r.season) nm.append(mk('span', 'bk-tc-season', r.season));
const sub = mk('div', 'bk-tc-sub', [r.finish, r.notes].filter(Boolean).join(' · ') || 'Standard');
const hero = mark(mk('div', 'bk-tc-val', r.value == null ? '—' : money(r.value)), 'all', 'value', r.id);
const stats = mk('div', 'bk-tc-stats');
const stat = (label, valEl) => { const s = mk('div', 'bk-tc-stat'); s.append(mk('span', 'l', label), valEl); stats.append(s); };
if (f && f.rank != null) { const v = mk('b', 'v'); v.append('#', mark(mk('span', null, String(f.rank)), 'facts', 'rank', r.id)); stat('Rank', v); }
if (f && f.beats != null) stat('Beats', mark(mk('b', 'v', pct(f.beats)), 'facts', 'beats', r.id));
if (f) stat('Copies', mark(mk('b', 'v', String(f.copies)), 'facts', 'copies', r.id));
const vers = mk('div', 'bk-tc-vers'); vers.append(mk('span', 'l', 'Versions you own'));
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
const counts = d3.rollup(allD.data, (v) => v.length, (p) => window.bkMold(p.bakugan));
const rank = 1 + [...counts.values()].filter((n) => n > sibs.length).length;
moldEl = mk('div', 'bk-tc-mold');
const lab = mk('span', 'l', 'All ' + sibs.length + ' ' + mold + (/s$/.test(mold) ? '' : 's'));
if (rank <= 10) lab.append(mk('em', null, rank === 1 ? 'most collected' : '#' + rank + ' most collected'));
const strip = mk('div', 'bk-tc-sib');
sibs.slice(0, 30).forEach((p) => {
const b = mk('button', 'bk-ballc' + (p.id === r.id ? ' on' : '')); b.type = 'button';
b.style.setProperty('--c', C[p.group] || C.Other); b.style.background = ballBg(p);
b.title = [p.attribute || 'Attribute-less', p.finish, p.value == null ? null : money(p.value)].filter(Boolean).join(' · ');
b.setAttribute('aria-label', b.title);
if (p.id !== r.id) b.addEventListener('click', (e) => { e.stopPropagation(); st.id = p.id; dash.draw('cardview'); });
strip.append(b);
});
moldEl.append(lab, strip);
}
const save = mk('button', 'bk-tc-price bk-tc-save', 'Save as image'); save.type = 'button';
save.addEventListener('click', () => { if (window.bkSnap) window.bkSnap(card, r.bakugan, save); });
const links = mk('div', 'bk-tc-links'); links.append(price, save);
card.append(x, top, stage, nm, sub, hero, stats, vers, ...(moldEl ? [moldEl] : []), links);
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
if (st.fresh) { st.fresh = false; requestAnimationFrame(() => card.scrollIntoView({block: 'nearest', behavior: motion ? 'smooth' : 'auto'})); x.focus({preventScroll: true}); }
else if (st.focusNav) { (st.focusNav === 'next' ? next : prev).focus({preventScroll: true}); st.focusNav = null; }
},
unmount: (el, st) => { if (st && st.ac) st.ac.abort(); }
});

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
info.append(mk('div', 'bk-spot-name', r.bakugan), mk('div', 'bk-spot-sub', subline(r)));
const val = mk('div', 'bk-spot-val'); val.append(mark(mk('b', null, money(r.value)), 'all', 'value', r.id));
const open = mk('button', 'bk-btn ghost', 'Open card'); open.type = 'button';
open.addEventListener('click', (ev) => window.bkOpen(r, ev));
el.replaceChildren(orbOf(r, 72), info, val, open);
});

// Brawl arena.
dash.draw('brawl', {
mount: (el) => {
const st = {ac: new AbortController(), timer: null};
const sec = el.closest('section') || document;
const pick = () => {
const d = dash.data('all'); const pool = d.status === 'ok' ? d.data.filter((r) => r.value != null) : [];
if (pool.length < 2) return;
const i = Math.floor(Math.random() * pool.length); let j = Math.floor(Math.random() * (pool.length - 1)); if (j >= i) j++;
brawl.a = pool[i].id; brawl.b = pool[j].id; brawl.phase = 'ready'; brawl.next = 'a';
};
st.pick = pick;
sec.querySelectorAll('[data-brawl]').forEach((btn) => btn.addEventListener('click', () => {
clearTimeout(st.timer);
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
if (!brawl.a || !brawl.b || !rowById(brawl.a) || !rowById(brawl.b)) st.pick();
const A = rowById(brawl.a), B = rowById(brawl.b);
if (!A || !B) { el.textContent = '—'; return; }
const done = brawl.phase === 'done';
const res = done ? (A.value === B.value ? 'tie' : A.value > B.value ? 'a' : 'b') : null;
el.className = 'bk-arena phase-' + brawl.phase;
const fighter = (r, side) => {
const w = mk('div', 'bk-fighter side-' + side + (res ? (res === 'tie' ? ' tie' : res === side ? ' win' : ' lose') : ''));
w.style.setProperty('--c', C[r.group] || C.Other);
const o = orbOf(r, 104); o.classList.add('bk-fball');
const badge = mk('div', 'bk-fbadge', res === 'tie' ? 'Draw' : res === side ? 'Wins!' : res ? 'Knocked out' : '');
const val = mk('div', 'bk-fval');
if (done) val.append(mark(mk('b', null, money(r.value)), 'all', 'value', r.id)); else val.textContent = '?';
w.append(badge, o, mk('div', 'bk-fname', r.bakugan), mk('div', 'bk-fsub', subline(r)), val);
w.addEventListener('click', (ev) => { if (ev.target.closest('.bk-fball')) window.bkOpen(r, ev); });
return w;
};
el.replaceChildren(fighter(A, 'a'), mk('div', 'bk-vs', 'VS'), fighter(B, 'b'));
},
unmount: (el, st) => { if (st) { clearTimeout(st.timer); st.ac.abort(); } }
});
}
