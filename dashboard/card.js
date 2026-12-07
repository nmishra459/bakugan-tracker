
{
const {ballBg, cssBall, C, money} = window.bk;
const pct = d3.format('.0%');
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const SIX = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'];
const enc = (v) => encodeURIComponent(String(v));
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mark = (e, src, field, id) => { e.dataset.source = src; e.dataset.field = field; e.dataset.where = 'id=' + enc(id); return e; };
// Grab the card's ball and turn it: it follows the pointer around its centre, leans a little toward it,
// keeps spinning when flicked and slows to a stop, then carries on with its slow idle turn from there.
// Find the pieces a ball's design is made of: draw its seam map, flood-fill the areas the seams enclose, fold
// specks into their neighbours, and cut the real art into one image per piece. The middle stays; the rest swing out.
const seamCache = new Map();
const seamPieces = (r, parts) => {
const art = (() => { const m = /url\("(.*)"\)/.exec(window.bk && window.bk.ballBg ? window.bk.ballBg(r) : ''); return m ? m[1] : null; })();
if (!art || !parts.lines) return Promise.resolve(null);
const key = art + '|' + parts.lines.length; if (seamCache.has(key)) return seamCache.get(key);
const N = 204, load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const job = Promise.all([load(art), load('data:image/svg+xml,' + encodeURIComponent(parts.lines))]).then(([ai, li]) => {
const cv = (w) => { const c = document.createElement('canvas'); c.width = c.height = w; return c; };
const lc = cv(N), lg = lc.getContext('2d'); lg.drawImage(li, 0, 0, N, N);
const px = lg.getImageData(0, 0, N, N).data, lab = new Int32Array(N * N).fill(-1);
for (let i = 0; i < N * N; i++) if (px[i * 4] < 128) lab[i] = -2; // seam or outside
// flood fill the open areas
const areas = []; let n = 0; const st = new Int32Array(N * N);
for (let i = 0; i < N * N; i++) { if (lab[i] !== -1) continue; let sp = 0, cnt = 0, sx = 0, sy = 0; st[sp++] = i; lab[i] = n;
while (sp) { const j = st[--sp]; cnt++; const x = j % N, y = (j / N) | 0; sx += x; sy += y;
if (x > 0 && lab[j - 1] === -1) { lab[j - 1] = n; st[sp++] = j - 1; } if (x < N - 1 && lab[j + 1] === -1) { lab[j + 1] = n; st[sp++] = j + 1; }
if (y > 0 && lab[j - N] === -1) { lab[j - N] = n; st[sp++] = j - N; } if (y < N - 1 && lab[j + N] === -1) { lab[j + N] = n; st[sp++] = j + N; } }
areas.push({n: cnt, cx: sx / cnt, cy: sy / cnt}); n++; }
// give every seam pixel inside the ball to the nearest area, so each piece keeps its outline
const R = N / 2, inBall = (x, y) => (x - R + .5) ** 2 + (y - R + .5) ** 2 <= (R * 0.97) ** 2;
for (let pass = 0; pass < 4; pass++) { const nx = lab.slice(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (lab[i] !== -2 || !inBall(x, y)) continue;
const nb = [i - 1, i + 1, i - N, i + N].find((j) => j >= 0 && j < N * N && lab[j] >= 0); if (nb !== undefined) nx[i] = lab[nb]; } lab.set(nx); }
// fold small areas into the neighbour they touch most
const total = areas.reduce((a, b) => a + b.n, 0), alias = areas.map((_, i) => i), root = (i) => { while (alias[i] !== i) i = alias[i]; return i; };
const touch = () => { const m = new Map(); for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const a = lab[y * N + x]; if (a < 0) continue; [lab[y * N + x + 1], lab[(y + 1) * N + x]].forEach((b) => { if (b < 0) return; const ra = root(a), rb = root(b); if (ra === rb) return; const k = ra < rb ? ra + ':' + rb : rb + ':' + ra; m.set(k, (m.get(k) || 0) + 1); }); } return m; };
for (let round = 0; round < 6; round++) {
const size = new Map(); areas.forEach((a, i) => { const k = root(i); size.set(k, (size.get(k) || 0) + a.n); });
const small = [...size].filter(([, v]) => v < total * 0.035).map(([k]) => k); if (!small.length) break;
const t = touch();
small.forEach((k) => { let best = -1, bw = 0; t.forEach((w, key) => { const [a, b] = key.split(':').map(Number); const o = a === k ? b : b === k ? a : -1; if (o >= 0 && w > bw && root(o) !== k) { bw = w; best = o; } }); if (best >= 0) alias[k] = root(best); });
}
// Mirror the left half onto the right so the pieces come in matching pairs.
const H = N / 2, fin = new Int32Array(N * N).fill(-1), cross = new Set();
for (let y = 0; y < N; y++) { const i = y * N + H - 1; if (lab[i] >= 0) cross.add(root(lab[i])); }
for (let y = 0; y < N; y++) for (let x = 0; x < H; x++) { const i = y * N + x; if (lab[i] < 0) continue; const g = root(lab[i]); fin[i] = g; fin[y * N + (N - 1 - x)] = cross.has(g) ? g : g + 100000; }
const groups = new Map(); for (let i = 0; i < N * N; i++) { const g = fin[i]; if (g < 0) continue; if (!groups.has(g)) groups.set(g, {g, n: 0, sx: 0, sy: 0, minD: 1e9, hx: 0, hy: 0, px: []}); const G = groups.get(g), x = i % N, y = (i / N) | 0; G.n++; G.sx += x; G.sy += y; G.px.push(i); const d = (x - R + .5) ** 2 + (y - R + .5) ** 2; if (d < G.minD || (d === G.minD && x < G.hx)) { G.minD = d; G.hx = x; G.hy = y; } }
const list = [...groups.values()], C = (N - 1) / 2;
const big = list.filter((G) => cross.has(G.g)).reduce((a, b) => (!a || b.n > a.n ? b : a), null) || list[0];
list.forEach((G) => { G.cx = G.sx / G.n; G.cy = G.sy / G.n; const mid = cross.has(G.g); G.stay = G === big || (mid && Math.hypot(G.cx - C, G.cy - C) < R * 0.16); });
const moving = list.filter((G) => !G.stay); if (moving.length < 2 || moving.length > 16) return null;
const A = cv(N), ag = A.getContext('2d'); ag.drawImage(ai, 0, 0, N, N); const ad = ag.getImageData(0, 0, N, N);
const s = 102 / N, left = moving.filter((G) => G.g < 100000).sort((a, b) => a.cy - b.cy);
const motion = (G) => {
if (G.stay) return {tx: 0, ty: 0, r: 0, dl: 0.09, hx: G.hx};
const src = G.g >= 100000 ? groups.get(G.g - 100000) : G, flip = G.g >= 100000 ? -1 : 1;
let dx = src.cx - C, dy = src.cy - C; if (cross.has(src.g)) dx = 0;
const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, push = 6 + 7 * Math.min(1, L / R);
const rot = cross.has(src.g) ? 0 : -(10 + 8 * Math.abs(uy));
return {tx: flip * ux * push, ty: uy * push, r: flip * rot, dl: 0.09 + Math.max(0, left.indexOf(src)) * 0.012, hx: flip === 1 ? src.hx : N - 1 - src.hx};
};
return list.map((G) => {
const c = cv(N), g = c.getContext('2d'), out = g.createImageData(N, N);
G.px.forEach((i) => { const k = i * 4; out.data[k] = ad.data[k]; out.data[k + 1] = ad.data[k + 1]; out.data[k + 2] = ad.data[k + 2]; out.data[k + 3] = ad.data[k + 3]; });
g.putImageData(out, 0, 0);
const m = motion(G), src = G.g >= 100000 ? groups.get(G.g - 100000) : G;
return {url: c.toDataURL(), stay: G.stay, ox: ((m.hx + .5) * s - 1).toFixed(2), oy: ((src.hy + .5) * s - 1).toFixed(2), tx: m.tx.toFixed(2), ty: m.ty.toFixed(2), r: m.r.toFixed(1), dl: m.dl.toFixed(3)};
});
});
seamCache.set(key, job); return job;
};
const spinnable = (orb, r) => {
const ball = orb.querySelector('.bk-ballc'); if (!ball) return;
orb.classList.add('bk-spin'); orb.title = 'Drag to spin, click to open';
let ang = 0, vel = 0, tx = 0, ty = 0, held = false, idle = true, raf = 0, lastT = 0, last = 0, lastMove = 0, cx = 0, cy = 0, half = 1;
let downX = 0, downY = 0, downT = 0, moved = false, opened = false, rig = null, shutT = 0;
const readAngle = () => { const m = /matrix\(([^)]+)\)/.exec(getComputedStyle(ball).transform || ''); if (!m) return 0; const [a, b] = m[1].split(',').map(Number); return Math.atan2(b, a) * 180 / Math.PI; };
const paint = () => { ball.style.transform = `rotate(${ang.toFixed(2)}deg)`; orb.style.transform = `perspective(700px) rotateX(${ty.toFixed(2)}deg) rotateY(${tx.toFixed(2)}deg) scale(${held && !opened ? 0.97 : 1})`; };
const toIdle = () => { const a = ((ang % 360) + 360) % 360; ball.style.transform = ''; ball.style.animationDelay = (-a / 360 * 28).toFixed(2) + 's'; orb.style.transform = ''; orb.classList.remove('free'); idle = true; };
const step = (t) => {
raf = 0; if (!orb.isConnected) return;
const dt = lastT ? Math.min(3, (t - lastT) / 16.67) : 1; lastT = t;
if (!held) { ang += vel * dt; vel *= Math.pow(0.96, dt); tx *= Math.pow(0.86, dt); ty *= Math.pow(0.86, dt); }
paint();
if (!held && !opened && Math.abs(vel) < 0.05 && Math.abs(tx) < 0.1 && Math.abs(ty) < 0.1) { toIdle(); return; }
if (opened && !held && Math.abs(tx) < 0.1 && Math.abs(ty) < 0.1) return;
raf = requestAnimationFrame(step);
};
const go = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(step); } };
const at = (e) => Math.atan2(e.clientY - cy, e.clientX - cx) * 180 / Math.PI;
// Click the ball and it opens like the toy: it turns upright and splits along its two seams. The top quarters
// swing out like wings and the bottom quarters drop like legs; the centre plates stay where they are.
// Click again and it folds back into a ball.
const toggle = () => {
clearTimeout(shutT);
const parts = window.bkArmorParts && r ? window.bkArmorParts(r, 'bko') : null;
if (!parts) return;
if (!opened) {
opened = true; vel = 0;
if (idle) { ang = readAngle(); idle = false; }
orb.classList.add('free');
if (!rig) {
rig = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
rig.setAttribute('viewBox', '-1 -1 102 102'); rig.setAttribute('class', 'bk-rig'); rig.setAttribute('aria-hidden', 'true');
const quarters = `<g class="bo bo-bl">${parts.bl}</g><g class="bo bo-br">${parts.br}</g><g class="bo bo-tl">${parts.tl}</g><g class="bo bo-tr">${parts.tr}</g><g class="bo bo-c">${parts.center}</g>`;
rig.innerHTML = `<defs>${parts.defs}</defs><g class="bo-all"><ellipse class="bo-in" cx="50" cy="52" rx="17" ry="26" fill="${parts.inside}" stroke="${parts.ink}" stroke-width="2"/>${quarters}</g>`;
orb.append(rig);
// Where the design's own seams cut it into pieces, open along those instead of the plain quarters.
seamPieces(r, parts).then((ps) => {
if (!ps || !rig.isConnected) return;
const all = rig.querySelector('.bo-all');
all.innerHTML = `<circle cx="50" cy="50" r="46.5" fill="${parts.inside}" stroke="${parts.ink}" stroke-width="2"/>` + ps.map((q) => `<image class="bo bo-p${q.stay ? ' stay' : ''}" href="${q.url}" x="-1" y="-1" width="102" height="102" style="--ox:${q.ox}px;--oy:${q.oy}px;--tx:${q.tx}px;--ty:${q.ty}px;--r:${q.r}deg;--dl:${q.dl}s"/>`).join('');
}).catch(() => {});
}
// turn upright the short way round first
const a = ((ang % 360) + 540) % 360 - 180;
rig.style.setProperty('--a', a.toFixed(1) + 'deg'); ang = 0;
orb.classList.add('opening'); orb.classList.remove('open');
requestAnimationFrame(() => requestAnimationFrame(() => orb.classList.add('open')));
// The sound sets the timing: a click as it turns upright, then the burst as it opens (90 ms).
if (window.bkOpenSound) window.bkOpenSound();
} else {
opened = false; orb.classList.remove('open');
shutT = setTimeout(() => { orb.classList.remove('opening'); ball.style.transform = 'rotate(0deg)'; go(); }, motion ? 220 : 0);
}
orb.setAttribute('aria-label', opened ? 'Close the ball' : 'Open the ball');
};
orb.addEventListener('pointerdown', (e) => {
if (e.button > 0) return;
e.stopPropagation(); e.preventDefault();
const rc = orb.getBoundingClientRect(); cx = rc.left + rc.width / 2; cy = rc.top + rc.height / 2; half = rc.width / 2;
downX = e.clientX; downY = e.clientY; downT = performance.now(); moved = false;
if (idle && !opened) { ang = readAngle(); idle = false; }
orb.classList.add('free', 'held'); held = true; vel = 0; last = at(e); lastMove = performance.now();
try { orb.setPointerCapture(e.pointerId); } catch (_) {}
go();
});
orb.addEventListener('pointermove', (e) => {
if (!held) return;
if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) moved = true;
if (opened || !moved) return;
const a = at(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360; last = a; ang += d;
const now = performance.now(), ms = Math.max(1, now - lastMove); lastMove = now;
vel = vel * 0.5 + (d / ms) * 16.67 * 0.5;
const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / half)), ny = Math.max(-1, Math.min(1, (e.clientY - cy) / half));
tx = nx * 9; ty = -ny * 9; go();
});
const up = (e) => {
if (!held) return; held = false; orb.classList.remove('held');
const tap = !moved && performance.now() - downT < 450 && e && e.type === 'pointerup';
if (performance.now() - lastMove > 90) vel = 0;
vel = Math.max(-36, Math.min(36, vel));
if (!motion) { vel = 0; tx = ty = 0; }
if (tap) toggle();
go();
};
orb.addEventListener('pointerup', up); orb.addEventListener('pointercancel', up); orb.addEventListener('lostpointercapture', up);
orb.addEventListener('click', (e) => e.stopPropagation());
orb.tabIndex = 0; orb.setAttribute('role', 'button'); orb.setAttribute('aria-label', 'Open the ball');
orb.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); } });
};

// The Bakugan opening sound, when a piece card opens, at the volume set in the sound menu.
let openAudio = null;
const openSound = window.bkOpenSound = () => {
const lv = window.bkSnd ? window.bkSnd.level('open') : 0.4; if (!lv) return;
try {
openAudio = openAudio || Object.assign(new Audio('data:audio/mpeg;base64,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6ghAegWsVwhZNDWMk5l3PF2qTEFNRTMuMTAwqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//uQxPCDGLIQ9kMN9cL2whQEMz/Yqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq'));
openAudio.volume = Math.min(1, lv * 0.6); openAudio.currentTime = 0; const pr = openAudio.play(); if (pr && pr.catch) pr.catch(() => {});
} catch (e) {}
};
const orbOf = (r, size) => {
const b = cssBall(r); const o = mk('div', 'bk-orbx'); o.style.width = o.style.height = size + 'px';
const ball = mk('div', ('bk-ballc ' + b.cls).trim()); ball.style.setProperty('--c', b.c); ball.style.background = ballBg(r); o.append(ball); return o;
};
const rowById = (id) => { const d = dash.data('all'); return d.status === 'ok' ? d.data.find((r) => r.id === id) : null; };
const supList = () => { const d = dash.data('support'); return d.status === 'ok' && Array.isArray(d.data) ? d.data : []; };
const supById = (id) => (/^sup-/.test(String(id)) ? supList().find((r) => r.id === id) : null);
const supOrder = () => supList().slice().sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name) || String(a.id).localeCompare(String(b.id)));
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

// A support piece's card: the same card, with the piece's shape in place of the ball and the details support pieces have.
const SUP_C = {Pyrus: '#ff5a3d', Aquos: '#3b8cff', Darkus: '#9b6bff', Haos: '#ffc425', Subterra: '#d08a3e', Ventus: '#2fd07a'};
const SUP_PL = {Trap: 'Traps', 'Battle Gear': 'Battle Gear', 'Mobile Assault': 'Mobile Assaults', BakuNano: 'BakuNano', 'Battle Suit': 'Battle Suits'};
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
const all = supList(), same = all.filter((p) => p.type === r.type), ord = supOrder();
const stats = mk('div', 'bk-tc-stats');
const stat = (label, v) => { const s = mk('div', 'bk-tc-stat'); s.append(mk('span', 'l', label), mk('b', 'v', v)); stats.append(s); };
// Rank and Beats among all support pieces, like a Bakugan card; copies of this exact piece.
const copies = all.filter((p) => p.name.toLowerCase() === r.name.toLowerCase());
if (r.value != null) { stat('Rank', '#' + (1 + all.filter((p) => (p.value ?? -1) > r.value).length)); stat('Beats', pct(all.length > 1 ? all.filter((p) => p.value != null && p.value < r.value).length / (all.length - 1) : 0)); }
stat('Copies', String(copies.length));
// Coverage, as on a Bakugan card: which attributes (or, for BakuNano, which accents) of this piece you own.
const vers = mk('div', 'bk-tc-vers'), dots = mk('div', 'bk-tc-dots bk-tc-sdots');
const nano = r.type === 'BakuNano', opts = nano ? ['Copper', 'Gold', 'Silver'] : ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'];
vers.append(mk('span', 'l', nano ? 'Accent coverage' : 'Attribute coverage'));
opts.forEach((o) => { const has = copies.some((p) => (nano ? p.accent : p.attribute) === o); const d = mk('i', has ? 'on' : '');
d.innerHTML = window.bkSupportArt ? window.bkSupportArt({...r, attribute: nano ? r.attribute : o, accent: nano ? o : r.accent, diecast: false}) : '';
d.title = o + (has ? ' — owned' : ' — missing'); dots.append(d); });
vers.append(dots);
// Every piece of this type, priciest first; tap one to flip the card to it.
const typeEl = mk('div', 'bk-tc-mold'), lab = mk('span', 'l', 'All ' + same.length + ' ' + (SUP_PL[r.type] || r.type)), strip = mk('div', 'bk-tc-sib bk-tc-ssib');
same.slice().sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name)).slice(0, 40).forEach((p) => {
const b = mk('button', p.id === r.id ? 'on' : ''); b.type = 'button'; b.innerHTML = window.bkSupportArt ? window.bkSupportArt(p) : '';
b.title = [p.name, p.attribute, p.accent, p.value == null ? null : money(p.value)].filter(Boolean).join(' · '); b.setAttribute('aria-label', b.title);
if (p.id !== r.id) b.addEventListener('click', (e) => { e.stopPropagation(); st.id = p.id; dash.draw('cardview'); });
strip.append(b); });
typeEl.append(lab, strip);
const q = ['Bakugan', r.name, r.type === 'Battle Gear' || r.type === 'Trap' ? '' : r.type, r.accent].filter(Boolean).join(' ');
const price = mk('a', 'bk-tc-price', 'Check sold prices on eBay ↗');
price.href = 'https://www.ebay.com/sch/i.html?_nkw=' + encodeURIComponent(q) + '&LH_Sold=1&LH_Complete=1'; price.target = '_blank'; price.rel = 'noopener noreferrer';
const save = mk('button', 'bk-tc-price bk-tc-save', 'Save as image'); save.type = 'button';
save.addEventListener('click', () => { if (window.bkSnap) window.bkSnap(card, r.name, save); });
const links = mk('div', 'bk-tc-links'); links.append(price, save);
card.append(x, top, stage, nm, sub, hero, stats, vers, ...(same.length > 1 ? [typeEl] : []), links);
let sx = null, sy = null;
card.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; });
card.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) st.step(dx < 0 ? 1 : -1); });
el.replaceChildren(back, card);
const host = el.parentElement; const hr = host.getBoundingClientRect(), ch = card.offsetHeight || 460;
const want = (st.y != null ? st.y - hr.top : (window.innerHeight / 2) - hr.top) - ch / 2;
card.style.top = Math.max(16, Math.min(want, host.scrollHeight - ch - 16)) + 'px';
if (st.fresh) { st.fresh = false; requestAnimationFrame(() => card.scrollIntoView({block: 'nearest', behavior: motion ? 'smooth' : 'auto'})); x.focus({preventScroll: true}); }
else if (st.focusNav) { (st.focusNav === 'next' ? next : prev).focus({preventScroll: true}); st.focusNav = null; }
void ord;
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
