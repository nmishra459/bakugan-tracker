{
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
// Grab the card's ball and turn it: it follows the pointer around its centre, leans a little toward it,
// keeps spinning when flicked and slows to a stop, then carries on with its slow idle turn from there.
// Find the pieces a ball's design is made of: draw its seam map, flood-fill the areas the seams enclose, fold
// specks into their neighbours, and cut the real art into one image per piece. The middle stays; the rest swing out.
const seamCache = new Map();
const seamPieces = (r, parts) => {
const art = (() => { const m = /url\("(.*)"\)/.exec(window.bk && window.bk.ballBg ? window.bk.ballBg(r) : ''); return m ? m[1] : null; })();
if (!art || !parts.lines) return Promise.resolve(null);
const key = art + '|' + parts.lines; if (seamCache.has(key)) { const hit = seamCache.get(key); seamCache.delete(key); seamCache.set(key, hit); return hit; }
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
return list.map((G) => {
const c = cv(N), g = c.getContext('2d'), out = g.createImageData(N, N);
G.px.forEach((i) => { const k = i * 4; out.data[k] = ad.data[k]; out.data[k + 1] = ad.data[k + 1]; out.data[k + 2] = ad.data[k + 2]; out.data[k + 3] = ad.data[k + 3]; });
g.putImageData(out, 0, 0);
const m = motion(G), src = G.g >= 100000 ? groups.get(G.g - 100000) : G;
return {url: c.toDataURL(), stay: G.stay, ox: ((m.hx + .5) * s - 1).toFixed(2), oy: ((m.hy + .5) * s - 1).toFixed(2), tx: m.tx.toFixed(2), ty: m.ty.toFixed(2), r: m.r.toFixed(1), dl: m.dl.toFixed(3)};
});
});
seamCache.set(key, job);
while (seamCache.size > 24) seamCache.delete(seamCache.keys().next().value);
job.catch(() => { if (seamCache.get(key) === job) seamCache.delete(key); });
return job;
};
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
rig.innerHTML = `<defs>${parts.defs}</defs><g class="bo-all"><ellipse class="bo-in" cx="50" cy="52" rx="17" ry="26" fill="${parts.inside}" stroke="${parts.ink}" stroke-width="2"/>${quarters}</g>`;
orb.append(rig);
// Where the design's own seams cut it into pieces, open along those instead of the plain quarters.
}
// Choose the prepared rig only at the start of a fully closed cycle.
if (panels && !renderedPanels && !orb.classList.contains('opening')) {
const ps = panels, all = rig.querySelector('.bo-all');
all.innerHTML = `<circle cx="50" cy="50" r="46.5" fill="${parts.inside}" stroke="${parts.ink}" stroke-width="2"/>` + ps.map((q) => `<image class="bo bo-p${q.stay ? ' stay' : ''}" href="${q.url}" x="-1" y="-1" width="102" height="102" style="--ox:${q.ox}px;--oy:${q.oy}px;--tx:${q.tx}px;--ty:${q.ty}px;--r:${q.r}deg;--dl:${q.dl}s"/>`).join('');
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

window.bkCardMotion = Object.freeze({spinnable});
}
