
{
const {ballBg, cssBall, C, money} = window.bk;
const pct = d3.format('.0%');
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const SIX = [...window.bkSchema.attributes];
const enc = (v) => encodeURIComponent(String(v));
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const mark = (e, src, field, id) => { e.dataset.source = src; e.dataset.field = field; e.dataset.where = 'id=' + enc(id); return e; };
// Grab the card's ball and turn it: it follows the pointer around its centre, leans a little toward it,
// keeps spinning when flicked and slows to a stop, then carries on with its slow idle turn from there.
// Find the pieces a ball's design is made of: draw its seam map, flood-fill the areas the seams enclose, fold
// specks into their neighbours, and cut the real art into one image per piece. The middle stays; the rest swing out.
const seamCache = new Map();
const seamPieces = (r, parts, N = 204, urls = true) => {
const art = (() => { const m = /url\("(.*)"\)/.exec(window.bk && window.bk.ballBg ? window.bk.ballBg(r) : ''); return m ? m[1] : null; })();
if (!art || !parts.lines) return Promise.resolve(null);
const key = art + '|' + parts.lines + '|' + N + (urls ? '' : 'L'); if (seamCache.has(key)) { const hit = seamCache.get(key); seamCache.delete(key); seamCache.set(key, hit); return hit; }
const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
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
// Anchor each moving plate along the edge it shares with the stationary core.
const anchors = new Map();
for (const G of moving) {
let xsum = 0, ysum = 0, count = 0;
for (const i of G.px) {
const x = i % N, y = (i / N) | 0;
const adjacent = [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1];
if (adjacent.some((j) => j >= 0 && groups.get(fin[j])?.stay)) { xsum += x; ysum += y; count++; }
}
if (count) anchors.set(G.g, {x: xsum / count, y: ysum / count});
}
const s = 102 / N;
const motion = (G) => {
if (G.stay) return {tx: 0, ty: 0, r: 0, dl: 0.09, hx: G.hx, hy: G.hy};
const src = G.g >= 100000 ? groups.get(G.g - 100000) : G, flip = G.g >= 100000 ? -1 : 1;
let dx = src.cx - C, dy = src.cy - C; if (cross.has(src.g)) dx = 0;
const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, push = 6 + 7 * Math.min(1, L / R);
const anchor = anchors.get(src.g) || {x: src.hx, y: src.hy};
const rot = cross.has(src.g) ? 0 : -(18 + 17 * Math.abs(uy));
return {tx: flip * ux * push * .65, ty: uy * push * .65, r: flip * rot, dl: 0.09, hx: flip === 1 ? anchor.x : N - 1 - anchor.x, hy: anchor.y};
};
// Each piece is cut from the art at twice the map's size along a smooth line: its patch of the map is softened a
// little and cut where it crosses halfway, so edges run smoothly instead of stepping pixel by pixel, and lone seam
// pixels fall away. Near the rim each point belongs to the piece just inside it, so pieces keep the ball's outline.
const S2 = N * 2, A2 = cv(S2), a2 = A2.getContext('2d'); if (urls) a2.drawImage(ai, 0, 0, S2, S2);
const ad2 = urls ? a2.getImageData(0, 0, S2, S2) : null, Cm = (N - 1) / 2, rimR = R * .93;
const blur = (f) => { const t = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s2 = 0, n2 = 0; for (let d = -1; d <= 1; d++) { const xx = x + d; if (xx >= 0 && xx < N) { s2 += f[y * N + xx]; n2++; } } t[y * N + x] = s2 / n2; }
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s2 = 0, n2 = 0; for (let d = -1; d <= 1; d++) { const yy = y + d; if (yy >= 0 && yy < N) { s2 += t[yy * N + x]; n2++; } } f[y * N + x] = s2 / n2; } };
const cut = (G) => {
const f = new Float32Array(N * N); G.px.forEach((i) => { f[i] = 1; }); blur(f); blur(f);
let x0 = N, x1 = 0, y0 = N, y1 = 0; G.px.forEach((i) => { const x = i % N, y = (i / N) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; });
const sample = (u, v) => { const dx = u - Cm, dy = v - Cm, rr = Math.hypot(dx, dy); if (rr > rimR) { u = Cm + dx / rr * rimR; v = Cm + dy / rr * rimR; }
const xa = Math.max(0, Math.min(N - 2, Math.floor(u))), ya = Math.max(0, Math.min(N - 2, Math.floor(v))), fx = Math.min(1, Math.max(0, u - xa)), fy = Math.min(1, Math.max(0, v - ya));
return (f[ya * N + xa] * (1 - fx) + f[ya * N + xa + 1] * fx) * (1 - fy) + (f[(ya + 1) * N + xa] * (1 - fx) + f[(ya + 1) * N + xa + 1] * fx) * fy; };
const c = cv(S2), g = c.getContext('2d'), out = g.createImageData(S2, S2), pad = 4;
const near = (x, y) => { const dx = x - Cm, dy = y - Cm, rr = Math.hypot(dx, dy); return rr > rimR ? [Cm + dx / rr * rimR, Cm + dy / rr * rimR] : [x, y]; };
for (let y = 0; y < S2; y++) for (let x = 0; x < S2; x++) {
const u = (x + .5) / 2 - .5, v = (y + .5) / 2 - .5, [nu, nv] = near(u, v);
if (nu < x0 - pad || nu > x1 + pad || nv < y0 - pad || nv > y1 + pad) continue;
const val = sample(u, v); if (val <= .3) continue;
const a = val >= .7 ? 1 : (val - .3) / .4, k = (y * S2 + x) * 4;
out.data[k] = ad2.data[k]; out.data[k + 1] = ad2.data[k + 1]; out.data[k + 2] = ad2.data[k + 2]; out.data[k + 3] = ad2.data[k + 3] * a * a * (3 - 2 * a);
}
g.putImageData(out, 0, 0); return c.toDataURL();
};
const pieces = list.map((G) => {
const url = urls ? cut(G) : null;
const m = motion(G);
return {url, g: G.g, cx: (G.cx + .5) * s - 1, cy: (G.cy + .5) * s - 1, stay: G.stay, ox: ((m.hx + .5) * s - 1).toFixed(2), oy: ((m.hy + .5) * s - 1).toFixed(2), tx: m.tx.toFixed(2), ty: m.ty.toFixed(2), r: m.r.toFixed(1), dl: m.dl.toFixed(3)};
});
// The 3D view also needs the map of which piece each pixel belongs to.
if (!urls) pieces.labels = {N, fin};
return pieces;
});
seamCache.set(key, job);
while (seamCache.size > 24) seamCache.delete(seamCache.keys().next().value);
job.catch(() => { if (seamCache.get(key) === job) seamCache.delete(key); });
return job;
};
// The colour the inside glows when a ball opens: the attribute's, or green for Gundalian Invaders Darkus.
const glowOf = (r) => (r.group === 'Darkus' && r.season === 'Gundalian Invaders' ? '#2fd07a' : C[r.group] || '#b4bcc9');
const spinnable = (orb, r) => {
const ball = orb.querySelector('.bk-ballc'); if (!ball) return;
orb.classList.add('bk-spin'); orb.title = 'Drag to spin, click to open';
let ang = 0, vel = 0, tx = 0, ty = 0, held = false, idle = true, raf = 0, lastT = 0, last = 0, lastMove = 0, cx = 0, cy = 0, half = 1;
let downX = 0, downY = 0, downT = 0, moved = false, opened = false, rig = null, shutT = 0, cycle = 0;
const parts = window.bkArmorParts && r ? window.bkArmorParts(r, 'bko') : null;
let panels = null, renderedPanels = false;
if (parts) seamPieces(r, parts).then((ps) => { panels = ps; }).catch(() => {});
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
const turn = ++cycle;
if (!parts) return;
if (!opened) {
opened = true; vel = 0;
if (idle) { ang = readAngle(); idle = false; }
orb.classList.add('free');
if (!rig) {
rig = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
rig.setAttribute('viewBox', '-1 -1 102 102'); rig.setAttribute('class', 'bk-rig'); rig.setAttribute('aria-hidden', 'true');
const quarters = `<g class="bo bo-bl">${parts.bl}</g><g class="bo bo-br">${parts.br}</g><g class="bo bo-tl">${parts.tl}</g><g class="bo bo-tr">${parts.tr}</g><g class="bo bo-c">${parts.center}</g>`;
// The inside glows in the piece's attribute colour as it opens (green for Gundalian Invaders Darkus, as in 3D),
// and that light shows through the centre plates in front of it.
const gc = glowOf(r);
rig.style.setProperty('--edge', parts.inside);
rig.innerHTML = `<defs>${parts.defs}<radialGradient id="bkoglow"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".22" stop-color="${gc}" stop-opacity=".95"/><stop offset=".6" stop-color="${gc}" stop-opacity=".35"/><stop offset="1" stop-color="${gc}" stop-opacity="0"/></radialGradient></defs><g class="bo-all"><ellipse class="bo-in" cx="50" cy="52" rx="17" ry="26" fill="${parts.inside}" stroke="${parts.ink}" stroke-width="2"/><ellipse class="bo-glow" cx="50" cy="52" rx="15" ry="22" fill="url(#bkoglow)"/>${quarters}<circle class="bo-shine" cx="50" cy="51" r="17" fill="url(#bkoglow)"/></g>`;
orb.append(rig);
// Where the design's own seams cut it into pieces, open along those instead of the plain quarters.
}
// Choose the prepared rig only at the start of a fully closed cycle.
if (panels && !renderedPanels && !orb.classList.contains('opening')) {
const ps = panels, all = rig.querySelector('.bo-all');
all.innerHTML = `<circle cx="50" cy="50" r="46.5" fill="${parts.inside}" stroke="${parts.ink}" stroke-width="2"/><circle class="bo-glow" cx="50" cy="50" r="40" fill="url(#bkoglow)"/>` + ps.map((q) => `<image class="bo bo-p${q.stay ? ' stay' : ''}" href="${q.url}" x="-1" y="-1" width="102" height="102" style="--ox:${q.ox}px;--oy:${q.oy}px;--tx:${q.tx}px;--ty:${q.ty}px;--r:${q.r}deg;--dl:${q.dl}s"/>`).join('') + '<circle class="bo-shine" cx="50" cy="50" r="22" fill="url(#bkoglow)"/>';
renderedPanels = true;
}
// turn upright the short way round first
const a = ((ang % 360) + 540) % 360 - 180;
rig.style.setProperty('--a', a.toFixed(1) + 'deg'); ang = 0;
orb.classList.add('opening'); orb.classList.remove('open');
requestAnimationFrame(() => requestAnimationFrame(() => { if (opened && cycle === turn && orb.isConnected) orb.classList.add('open'); }));
// The sound sets the timing: a click as it turns upright, then the burst as it opens (90 ms).
if (window.bkOpenSound) window.bkOpenSound();
} else {
opened = false; orb.classList.remove('open');
shutT = setTimeout(() => { if (opened || cycle !== turn) return; orb.classList.remove('opening'); ball.style.transform = 'rotate(0deg)'; go(); }, motion ? 220 : 0);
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

window.bkSeamPieces = seamPieces;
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
const SUP_PL = window.BK_SUP.plural;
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
card.append(x, top, stage, nm, sub, hero, stats, vers, ...(copies.length > 1 ? [typeEl] : []), links);
let sx = null, sy = null;
card.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; sx = e.clientX; sy = e.clientY; });
card.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) st.step(dx < 0 ? 1 : -1); });
el.replaceChildren(back, card);
const host = el.parentElement; const hr = host.getBoundingClientRect(), ch = card.offsetHeight || 460;
const want = (st.y != null ? st.y - hr.top : (window.innerHeight / 2) - hr.top) - ch / 2;
card.style.top = Math.max(16, Math.min(want, host.scrollHeight - ch - 16)) + 'px';
if (st.fresh) { st.fresh = false; if (!matchMedia('(max-width:600px), (max-height:600px)').matches) requestAnimationFrame(() => card.scrollIntoView({block: 'nearest', behavior: motion ? 'smooth' : 'auto'})); x.focus({preventScroll: true}); }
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
if (window.bk3d) window.bk3d.mount(top, stage, r, 168);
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
b.title = [p.attribute || 'Attribute-less', p.finish, p.value == null ? null : money(p.value)].filter(Boolean).join(' · ');
b.setAttribute('aria-label', b.title);
if (p.id !== r.id) b.addEventListener('click', (e) => { e.stopPropagation(); st.id = p.id; dash.draw('cardview'); });
strip.append(b);
});
moldEl.append(lab, strip);
}
const save = mk('button', 'bk-tc-price bk-tc-save bk-icon-save'); save.type = 'button'; save.title = 'Download PNG'; save.setAttribute('aria-label','Save as image'); save.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>';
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
if (st.fresh) { st.fresh = false; if (!matchMedia('(max-width:600px), (max-height:600px)').matches) requestAnimationFrame(() => card.scrollIntoView({block: 'nearest', behavior: motion ? 'smooth' : 'auto'})); x.focus({preventScroll: true}); }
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
