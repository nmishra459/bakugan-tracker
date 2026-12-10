// Brawl section: pick two Bakugan (or shuffle), press Brawl, watch them roll for the Gate Card, read the result.
// Launch tuning, camera, slow motion, collision shapes, diagnostics and the replay timeline sit in a settings panel.
(function () {
const P = window.bkBrawlPhysics, Arena = window.bkBrawlArena;
const state = window.bkBrawl = window.bkBrawl || {a: null, b: null, next: 'a'};
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };
const icon = (paths) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>';
const SHUFFLE = icon('<path d="M3 7h4l10 10h4M3 17h4l10-10h4M18 4l3 3-3 3M18 14l3 3-3 3"/>');
const GEAR = icon('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>');
const nameOf = (r) => r.bakugan || 'Bakugan';
const labelOf = (r) => [r.bakugan, r.group, r.finish].filter(Boolean).join(' · ');
const poolOf = () => {
const d = window.dash.data('all');
return d.status === 'ok' ? d.data.filter((r) => r.bakugan && r.group).sort((a, b) => labelOf(a).localeCompare(labelOf(b))) : [];
};
// Two different Bakugan at random.
const randomPair = (pool, rand = Math.random) => {
const i = Math.floor(rand() * pool.length), j = (i + 1 + Math.floor(rand() * (pool.length - 1))) % pool.length;
return [pool[i].id, pool[j].id];
};
// A natural throw: speeds, aims and starting orientations vary a little from one launch to the next.
const naturalShot = (rand = Math.random) => {
const g = () => Math.sqrt(-2 * Math.log(rand() + 1e-12)) * Math.cos(2 * Math.PI * rand());
return {speed: 4.6 + rand() * 2, aim: g() * 0.07, phase: rand() * Math.PI * 2, tilt: g() * 0.35};
};
const RAD = Math.PI / 180;

const stats = {battles: 0, renders: 0, get builds() { return current && current.renderer ? current.renderer.stats.builds : 0; },
get live() { return current && current.renderer ? current.renderer.stats.live : 0; }, released: 0};
let current = null;

const mount = (el) => {
const ui = {renderer: null, ready: false, profiles: null, raf: 0, version: 0, sim: null, rec: null, mode: 'idle', cursor: 0,
paused: false, view: null, lastT: 0, acc: 0, paths: null, releaseTimer: 0, outcome: null};
current = ui;
el.className = 'bk-bw';
el.replaceChildren();
const sec = el.closest('section') || document;

// ---- Default controls ----
const pick = make('div', 'bk-bw-pick');
const selects = ['a', 'b'].map((side) => {
const s = make('select', 'bk-bw-sel side-' + side);
s.setAttribute('aria-label', side === 'a' ? 'Left Bakugan' : 'Right Bakugan');
s.addEventListener('change', () => { state[side] = s.value; chooseFighters(); });
return s;
});
const shuffle = make('button', 'bk-bw-icon');
shuffle.type = 'button'; shuffle.innerHTML = SHUFFLE;
shuffle.setAttribute('aria-label', 'Random fighters'); shuffle.title = 'Random fighters';
pick.append(selects[0], shuffle, selects[1]);
const stage = make('div', 'bk-bw-stage');
const canvas = make('canvas', 'bk-brawl-canvas');
canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Brawl arena');
stage.append(canvas);
const result = make('p', 'bk-bw-result');
result.setAttribute('role', 'status'); result.setAttribute('aria-live', 'polite');
const bar = make('div', 'bk-bw-bar');
const go = make('button', 'bk-btn go bk-bw-go', 'Brawl!');
go.type = 'button';
const replay = make('button', 'bk-btn ghost bk-bw-replay', 'Replay');
replay.type = 'button'; replay.hidden = true;
const gear = make('button', 'bk-bw-icon bk-bw-gear');
gear.type = 'button'; gear.innerHTML = GEAR;
gear.setAttribute('aria-label', 'Brawl settings'); gear.title = 'Settings'; gear.setAttribute('aria-expanded', 'false');
const center = make('div', 'bk-bw-acts');
center.append(replay, go);
bar.append(make('span'), center, gear);

// ---- Settings ----
const panel = make('div', 'bk-bw-settings');
panel.id = 'bk-bw-settings'; panel.hidden = true;
gear.setAttribute('aria-controls', panel.id);
const field = (text, input, cls) => { const l = make('label', 'bk-bw-field' + (cls ? ' ' + cls : '')); l.append(make('span', null, text), input); panel.append(l); return input; };
const range = (min, max, step, value) => { const i = make('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value; return i; };
const check = (on) => { const i = make('input'); i.type = 'checkbox'; i.checked = on; return i; };
const layout = make('select');
for (const [v, t] of [['shared', 'One shared card'], ['split', 'A card each']]) { const o = make('option', null, t); o.value = v; layout.append(o); }
field('Gate Card', layout);
const vary = field('Vary each launch', check(true), 'tick');
const shotInputs = ['Left', 'Right'].map((side) => ({
speed: field(side + ' speed', range(2, 9, 0.1, 5.6)),
aim: field(side + ' aim', range(-25, 25, 1, 0)),
phase: field(side + ' base turn', range(0, 359, 1, 80)),
tilt: field(side + ' base tilt', range(-40, 40, 1, 0))
}));
const slow = field('Slow motion', check(false), 'tick');
const follow = field('Follow the action', check(true), 'tick');
const orbit = field('Camera angle', range(-70, 70, 1, 0));
const colliders = field('Collision shapes', check(false), 'tick');
const diagOn = field('Diagnostics', check(false), 'tick');
const scrub = field('Replay timeline', range(0, 0, 1, 0), 'wide');
scrub.disabled = true;
const diag = make('pre', 'bk-bw-diag');
diag.hidden = true;
panel.append(diag);
el.append(pick, stage, result, bar, panel);

const shotsFromInputs = () => shotInputs.map((s) => ({speed: +s.speed.value, aim: +s.aim.value * RAD, phase: +s.phase.value * RAD, tilt: +s.tilt.value * RAD}));
const showShots = (shots) => shots.forEach((s, i) => {
const f = shotInputs[i];
f.speed.value = s.speed.toFixed(1); f.aim.value = Math.round(s.aim / RAD);
f.phase.value = Math.round(((s.phase / RAD) % 360 + 360) % 360); f.tilt.value = Math.round(s.tilt / RAD);
});
const opts = () => ({layout: layout.value});

// ---- Camera: frame the card and both Bakugan, easing as they move ----
const boxOf = (bodies) => {
if (!follow.checked) return {x0: -6.6, x1: 6.6, z0: -3, z1: 3};
const cards = P.LAYOUTS[layout.value].cards;
let x0 = Math.min(...cards.map((c) => c.x - c.hx)) - 0.8, x1 = Math.max(...cards.map((c) => c.x + c.hx)) + 0.8;
let z0 = -2.2, z1 = 2.2;
for (const b of bodies) { x0 = Math.min(x0, b.x - 1.2); x1 = Math.max(x1, b.x + 1.2); z0 = Math.min(z0, b.z - 1.2); z1 = Math.max(z1, b.z + 1.2); }
// Do not push in so far that the scene loses its sense of a tabletop.
const half = Math.max(3.4, (x1 - x0) / 2), mid = (x0 + x1) / 2;
return {x0: mid - half, x1: mid + half, z0, z1};
};
const aim = (bodies, dt) => {
const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1;
const want = Arena.fit(boxOf(bodies), w / h, +orbit.value * RAD);
want.orbit = +orbit.value * RAD;
if (!ui.view || !dt || !motion) { ui.view = want; return ui.view; }
const k = 1 - Math.exp(-dt * 2.4);
const v = ui.view;
v.distance += (want.distance - v.distance) * k;
for (let i = 0; i < 3; i++) v.target[i] += (want.target[i] - v.target[i]) * k;
v.orbit += (want.orbit - v.orbit) * Math.min(1, k * 2);
return v;
};

// ---- Drawing ----
const frameBodies = () => ui.mode === 'replay' && ui.rec ? ui.rec.frame(ui.cursor).bodies : ui.sim.bodies;
const render = (dt = 0) => {
if (!ui.ready || !el.isConnected) return;
const bodies = frameBodies();
const extras = {};
if (!panel.hidden && ui.mode === 'idle') extras.paths = ui.paths || (ui.paths = P.trajectory(ui.profiles, shotsFromInputs(), opts()));
if (colliders.checked) {
extras.colliders = bodies.map((b, i) => {
const s = P.spheres(Object.assign({}, b, {profile: ui.profiles[i], _sph: null}));
return Array.from({length: s.n}, (_, k) => ({x: s.x[k], y: s.y[k], z: s.z[k], r: s.r[k]}));
});
}
ui.renderer.draw(bodies, aim(bodies, dt), extras);
stats.renders++;
};
const loop = (t) => {
if (!el.isConnected || ui.paused) return;
const dt = ui.lastT ? Math.min(0.1, (t - ui.lastT) / 1000) : 0;
ui.lastT = t;
const speed = slow.checked ? 0.25 : 1;
let more = false;
if (ui.mode === 'live') {
ui.acc += dt * speed;
while (ui.acc >= P.DT && ui.sim.running) { P.step(ui.sim); ui.rec.push(); ui.acc -= P.DT; }
more = ui.sim.running;
if (!more) finish();
} else if (ui.mode === 'replay') {
ui.cursor = Math.min(ui.rec.length - 1, ui.cursor + dt * speed / P.DT);
scrub.value = String(Math.floor(ui.cursor));
more = ui.cursor < ui.rec.length - 1;
}
render(dt);
updateDiag();
// Keep easing the camera for a moment after everything stops.
if (more || (ui.settle -= dt) > 0) ui.raf = requestAnimationFrame(loop);
else ui.raf = 0;
};
const run = () => { cancelAnimationFrame(ui.raf); ui.lastT = 0; ui.paused = false; ui.settle = 0.8; ui.raf = requestAnimationFrame(loop); };

// ---- Battle flow ----
const reset = () => {
cancelAnimationFrame(ui.raf); ui.raf = 0;
ui.sim = P.create(ui.profiles || [], opts());
ui.rec = null; ui.mode = 'idle'; ui.cursor = 0; ui.paths = null; ui.outcome = null;
replay.hidden = true; scrub.disabled = true; scrub.max = '0'; scrub.value = '0';
result.textContent = ''; result.className = 'bk-bw-result';
if (ui.renderer) ui.renderer.setLayout(P.LAYOUTS[layout.value]);
};
const say = (o) => {
const rows = ui.rows, b = ui.sim.bodies;
result.replaceChildren();
result.className = 'bk-bw-result ' + o.kind;
if (o.kind === 'win') {
const w = rows[o.winner], l = rows[1 - o.winner];
const why = o.reason === 'dislodged' ? 'knocked ' + nameOf(l) + ' off the card' : 'opened on the card';
result.append(make('b', null, nameOf(w) + ' wins'), ' ' + why);
} else if (o.kind === 'draw') {
result.append(make('b', null, 'Draw'), ' both opened on the card');
} else {
result.append(make('b', null, 'No contest'), b.some((q) => q.detached) ? ' nobody held the card' : ' neither opened on the card');
}
};
const finish = () => {
ui.mode = 'done';
ui.outcome = P.outcome(ui.sim);
say(ui.outcome);
replay.hidden = false;
scrub.disabled = false; scrub.max = String(ui.rec.length - 1); scrub.value = scrub.max; ui.cursor = ui.rec.length - 1;
stats.battles++;
};
const brawl = () => {
if (!ui.ready) { ui.queued = true; return; }
const shots = vary.checked ? [naturalShot(), naturalShot()] : shotsFromInputs();
if (vary.checked) showShots(shots);
reset();
ui.shots = shots;
P.launch(ui.sim, shots);
ui.rec = P.recorder(ui.sim);
ui.mode = 'live'; ui.acc = 0;
if (!motion) {
// Reduced motion: work the battle out at once and show where it ended.
while (ui.sim.running) { P.step(ui.sim); ui.rec.push(); }
finish(); render(); updateDiag();
return;
}
run();
};
const playBack = () => {
if (!ui.rec) return;
ui.mode = 'replay'; ui.cursor = 0;
if (!motion) { ui.cursor = ui.rec.length - 1; render(); return; }
run();
};

// ---- Diagnostics ----
const updateDiag = () => {
diag.hidden = !diagOn.checked;
if (diag.hidden || !ui.sim) return;
const s = ui.sim, f = ui.mode === 'replay' && ui.rec ? ui.rec.frame(ui.cursor) : {time: s.time, hits: s.hits};
const lines = ['time ' + f.time.toFixed(2) + ' s   contacts ' + f.hits + '   peak impact ' + s.peak.toFixed(1) + ' (hold ' + P.HOLD + ')'];
s.bodies.forEach((b, i) => lines.push((i ? 'right' : 'left ') + '  mass ' + b.mass.toFixed(2) + (b.profile ? '   panels ' + Object.keys(b.panels).length : '') +
'   ' + (b.anchored ? 'held' : b.detached ? 'knocked off' : b.target ? 'open' : 'rolling') + (b.onCard ? ' on card' : '')));
if (ui.shots) ui.shots.forEach((q, i) => lines.push((i ? 'right' : 'left ') + '  launch ' + q.speed.toFixed(2) + ' u/s  aim ' + (q.aim / RAD).toFixed(1) +
'°  turn ' + ((q.phase / RAD % 360 + 360) % 360).toFixed(0) + '°  tilt ' + (q.tilt / RAD).toFixed(1) + '°'));
lines.push(s.events.slice(-8).map((e) => e.t.toFixed(2) + ' ' + e.type + (e.body >= 0 ? (e.body ? ' right' : ' left') : '')).join('\n'));
diag.textContent = lines.join('\n');
};

// ---- Fighters ----
const chooseFighters = () => {
const pool = poolOf();
if (pool.length < 2) { result.textContent = 'Add at least two Bakugan to brawl.'; return; }
const ids = new Set(pool.map((r) => r.id));
if (!ids.has(state.a) || !ids.has(state.b) || state.a === state.b) [state.a, state.b] = randomPair(pool);
const rows = [state.a, state.b].map((id) => pool.find((r) => r.id === id));
selects.forEach((s, i) => {
if (s.options.length !== pool.length) s.replaceChildren(...pool.map((r) => { const o = make('option', null, labelOf(r)); o.value = r.id; return o; }));
s.value = rows[i].id;
});
const key = rows.map((r) => r.id).join('|');
if (key === ui.key) return;
ui.key = key; ui.rows = rows; ui.ready = false;
const version = ++ui.version;
canvas.classList.add('loading');
ensureRenderer().setFighters(rows).then((profiles) => {
if (version !== ui.version || !profiles) return;
ui.profiles = profiles; ui.ready = true;
canvas.classList.remove('loading');
reset(); render();
if (ui.queued) { ui.queued = false; brawl(); }
}).catch((e) => {
if (version !== ui.version) return;
canvas.classList.remove('loading');
result.textContent = 'The arena could not be drawn on this device.';
console.error(e);
});
};
const ensureRenderer = () => {
clearTimeout(ui.releaseTimer);
if (!ui.renderer) { ui.renderer = Arena.create(canvas); ui.renderer.setLayout(P.LAYOUTS[layout.value]); }
return ui.renderer;
};

// ---- Events ----
const ac = new AbortController(), on = (t, ev, fn) => t.addEventListener(ev, fn, {signal: ac.signal});
on(go, 'click', brawl);
on(replay, 'click', playBack);
on(shuffle, 'click', () => { const pool = poolOf(); if (pool.length > 1) { [state.a, state.b] = randomPair(pool); chooseFighters(); } });
on(gear, 'click', () => {
panel.hidden = !panel.hidden;
gear.setAttribute('aria-expanded', String(!panel.hidden));
ui.paths = null; render();
});
// Changing a launch setting returns to the starting line and shows where the balls would roll.
const toStart = () => { if (ui.mode !== 'live') { reset(); } ui.paths = null; render(); };
shotInputs.forEach((s) => Object.values(s).forEach((i) => on(i, 'input', () => { vary.checked = false; toStart(); })));
on(layout, 'change', toStart);
on(vary, 'change', () => { ui.paths = null; render(); });
for (const c of [colliders, follow, orbit]) on(c, 'input', () => { if (!ui.raf) { ui.settle = 0.8; run(); } });
on(diagOn, 'change', updateDiag);
on(scrub, 'input', () => {
if (!ui.rec) return;
cancelAnimationFrame(ui.raf); ui.raf = 0;
ui.mode = 'replay'; ui.cursor = +scrub.value;
render(); updateDiag();
});
// Drag from either ball across the table to aim it; the sliders do the same from the keyboard.
let drag = null;
on(canvas, 'pointerdown', (e) => {
if (panel.hidden || ui.mode === 'live' || !ui.ready) return;
const p = ui.renderer.pickGround(e.clientX, e.clientY);
if (!p) return;
const i = p[0] < 0 ? 0 : 1, b = ui.sim.bodies[i];
if (Math.hypot(p[0] - b.x, p[1] - b.z) > 1.6) return;
drag = {i, id: e.pointerId};
canvas.setPointerCapture(e.pointerId);
});
on(canvas, 'pointermove', (e) => {
if (!drag || drag.id !== e.pointerId) return;
const p = ui.renderer.pickGround(e.clientX, e.clientY);
if (!p) return;
const b = ui.sim.bodies[drag.i], dx = (p[0] - b.x) * -b.side, dz = p[1] - b.z;
if (dx < 0.1) return;
const s = shotInputs[drag.i];
s.aim.value = String(Math.max(-25, Math.min(25, Math.atan2(dz, dx) / RAD)));
s.speed.value = String(Math.max(2, Math.min(9, Math.hypot(dx, dz) * 1.4)));
vary.checked = false; toStart();
});
const release = (e) => { if (drag && drag.id === e.pointerId) drag = null; };
on(canvas, 'pointerup', release); on(canvas, 'pointercancel', release);
const resize = new ResizeObserver(() => { if (!ui.raf) render(); });
resize.observe(canvas);
// The table follows the page's light or dark theme.
const themeWatch = new MutationObserver(() => { if (ui.renderer) { ui.renderer.refreshTheme(); render(); } });
const root = el.closest('.bk');
if (root) themeWatch.observe(root, {attributes: true, attributeFilter: ['class']});

chooseFighters();
const api = mountApi.active = {
// The section was closed: stop drawing, and give the GPU memory back if it stays closed.
pause() {
cancelAnimationFrame(ui.raf); ui.raf = 0; ui.paused = true;
clearTimeout(ui.releaseTimer);
ui.releaseTimer = setTimeout(() => {
if (!ui.renderer) return;
ui.renderer.dispose(); ui.renderer = null; ui.ready = false; ui.key = ''; stats.released++;
}, mountApi.RELEASE_MS);
},
// Shown again (or new data): pick up where it was.
update() {
ui.paused = false;
clearTimeout(ui.releaseTimer);
if (!ui.renderer) { ui.key = ''; chooseFighters(); return; }
chooseFighters();
if (ui.mode === 'live' || ui.mode === 'replay') run(); else render();
},
dispose() {
cancelAnimationFrame(ui.raf); clearTimeout(ui.releaseTimer); ac.abort(); resize.disconnect(); themeWatch.disconnect();
if (ui.renderer) { ui.renderer.dispose(); ui.renderer = null; }
if (current === ui) current = null;
if (mountApi.active === api) mountApi.active = null;
},
brawl, state: ui,
// Where each fighter appears on the canvas, for checking the framing.
onScreen: () => ui.renderer && ui.sim ? frameBodies().map((b) => ui.renderer.project([b.x, b.y, b.z])) : null
};
return api;
};
const mountApi = {mount, RELEASE_MS: 60000, randomPair, naturalShot};
window.bkBrawlUI = mountApi;
window.bkBrawlStats = stats;
})();
