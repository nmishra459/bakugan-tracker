// Brawl physics: contacts, rolling, magnetic attachment, outcomes and replay. Pure Node; no browser needed.
const test = require('node:test');
const assert = require('node:assert/strict');
const p = require('../dashboard/brawl-sim.js');

const run = (sim, steps = 4000) => { for (let i = 0; i < steps && sim.running; i++) p.step(sim); return sim; };
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
// A simple mold: one panel that swings straight out to the side.
const flapProfile = () => ({
radial: Array.from({length: 64}, () => [0.8, 0]), ground: 0.68,
hinges: [{id: 7, movable: true, inertia: 0.08, travel: 0.8}, {id: 8, movable: true, inertia: 0.18, travel: 0.6}],
lobes: [{id: 7, closed: [0.6, 0, 0], open: [0.98, 0, 0], r: 0.18}, {id: 8, closed: [-0.6, 0, 0], open: [-0.9, 0, 0], r: 0.18}]
});
// Latch a body where it stands and let it finish opening.
const settleOpen = (b) => { p.latch(b); b.open = 1; for (const h of Object.values(b.panels)) h.q = 1; };

// ---- Contacts ----
test('two closed balls collide with conserved linear momentum and reduced relative speed', () => {
const [a, b] = p.create().bodies;
a.x = -0.5; b.x = 0.5; a.vx = 4; b.vx = -2;
assert.ok(p.collide(a, b));
assert.ok(near(a.vx + b.vx, 2));
assert.ok(b.vx > a.vx);
assert.ok(b.x - a.x > 1.3);
});
test('unequal mold masses conserve total linear momentum at impact', () => {
const [a, b] = p.create([{mass: 1.2}, {mass: 0.9}]).bodies;
a.x = -0.5; b.x = 0.5; a.vx = 4; b.vx = -2;
const before = a.mass * a.vx + b.mass * b.vx;
assert.ok(p.collide(a, b));
assert.ok(near(a.mass * a.vx + b.mass * b.vx, before));
});
test('glancing contact transfers tangential velocity without changing total linear momentum', () => {
const [a, b] = p.create().bodies;
a.x = -0.5; b.x = 0.5; a.vx = 3; b.vx = -2; a.vz = 1; b.vz = -1;
assert.ok(p.collide(a, b));
assert.ok(near(a.vz + b.vz, 0));
assert.ok(Math.abs(a.omega) + Math.abs(b.omega) > 0.01);
});
test('compound contacts distinguish panel reach from empty space', () => {
const [a, b] = p.create([flapProfile(), null]).bodies;
a.open = 1; a.target = 1; a.yaw = 0; a.x = -0.8; b.x = 0.8; a.vx = 3; b.vx = -2;
a.panels[7].q = 1; a.panels[8].q = 0;
assert.equal(p.panelContact(a, b).ids[0], 7);
assert.ok(p.collide(a, b));
a.yaw = Math.PI; a.x = -0.8; b.x = 0.8;
assert.equal(p.panelContact(a, b), null);
});
test('exact hinge transform follows a curved path, including the mirrored back shell', () => {
const l = {id: 0, closed: [0.68, 0, 0], open: [0, 0.68, 0], hinge: {a: [0, 0, 0, Math.PI / 2], b: [0, 0, 0, 0], flap: 0.85}};
const mid = p.localPoint(l, 0.5);
assert.ok(near(mid[0], 0.68 / Math.SQRT2, 1e-8));
assert.ok(near(mid[1], mid[0], 1e-8));
assert.ok(near(Math.hypot(...mid), 0.68, 1e-8));
});

// ---- Rolling ----
test('rolling turns the ball by exactly the distance travelled over its radius', () => {
const q = p.rollBy([0, 0, 0, 1], 0.68, 0);
assert.ok(near(q[2], -Math.sin(0.5)));
assert.ok(near(Math.hypot(...q), 1));
});
test('closed balls stay on the surface with no vertical bounce', () => {
const sim = p.create();
p.launch(sim, [{speed: 4, phase: 3}, {speed: 4, phase: 3}]);
for (let i = 0; i < 120; i++) {
p.step(sim);
for (const b of sim.bodies) if (!b.target) assert.ok(near(b.y, 0.68 + (b.onCard ? p.CARD_TOP : p.TABLE_TOP)));
}
});
test('dry rolling resistance keeps direction and reaches exact rest', () => {
const b = {vx: 0.3, vz: 0.4};
p.resistance(b, 0.1, 1);
assert.ok(near(Math.hypot(b.vx, b.vz), 0.4));
p.resistance(b, 1, 1);
assert.equal(b.vx, 0); assert.equal(b.vz, 0);
});
test('aim steers a launch off the centre line', () => {
const sim = p.create();
p.launch(sim, [{aim: 0.25}, {aim: -0.25}]);
for (let i = 0; i < 30; i++) p.step(sim);
assert.ok(sim.bodies[0].z > 0.1 && sim.bodies[1].z < -0.1);
});

// ---- Shared Gate Card ----
test('the default arena has one shared card both launches roll toward', () => {
const sim = p.create();
assert.equal(sim.layout.cards.length, 1);
const c = sim.layout.cards[0];
assert.ok(near(c.x, 0) && near(c.z, 0));
const [a, b] = sim.bodies;
assert.ok(a.x < c.x - c.hx && b.x > c.x + c.hx);
p.launch(sim);
assert.ok(a.vx > 0 && b.vx < 0);
assert.equal(p.create([], {layout: 'split'}).layout.cards.length, 2);
});
test('straight launches meet in the middle and collide before either reaches a magnet', () => {
const sim = p.create();
// Bases start facing up: they come down once off the card and next only after the balls have met.
p.launch(sim, [{speed: 6, phase: 3.1}, {speed: 6, phase: 3.1}]);
let firstHit = null;
for (let i = 0; i < 600 && !firstHit; i++) { p.step(sim); if (sim.hits) firstHit = sim.bodies.map((b) => b.target); }
assert.ok(firstHit, 'they touched');
assert.deepEqual(firstHit, [0, 0]);
assert.ok(sim.bodies[0].vx < 0 || sim.bodies[1].vx > 0, 'they rebound');
});
test('a closed ball rolling into an opened, held one strikes its armor', () => {
const sim = p.create([flapProfile(), null]);
const [a, b] = sim.bodies;
a.x = -0.4; a.z = 0; a.quat = [0, 0, 0, 1]; settleOpen(a); a.yaw = 0;
b.x = 2.2; b.vx = -3; b.quat = [0, 0, Math.sin(1.2), Math.cos(1.2)];
sim.running = true;
let armor = false;
for (let i = 0; i < 240; i++) { p.step(sim); if (a.contact && a.lastPanel >= 0) armor = true; }
assert.ok(armor);
assert.ok(b.vx > -3);
});

// ---- Magnetic activation ----
test('the base touching the card latches, stops the ball dead and opens it', () => {
const sim = p.create();
const [a] = sim.bodies;
a.x = -0.3; a.vx = 2; a.quat = [0, 0, 0, 1];
sim.running = true;
p.step(sim);
assert.ok(a.anchored && a.landed && a.target === 1);
assert.equal(a.vx, 0); assert.equal(a.vz, 0);
const at = [a.x, a.z];
run(sim, 60);
assert.deepEqual([a.x, a.z], at);
assert.equal(a.open, 1);
});
test('a base facing sideways does not activate, and nothing activates off the card', () => {
const [a] = p.create().bodies;
a.quat = [0, 0, Math.sin(Math.PI / 4), Math.cos(Math.PI / 4)];
assert.equal(p.baseContact(a), false);
a.quat = [0, 0, 0, 1];
assert.equal(p.baseContact(a), true);
const sim = p.create();
const [b] = sim.bodies;
b.x = -6; b.z = 0; b.quat = [0, 0, 0, 1];
sim.running = true;
p.step(sim);
assert.equal(b.anchored, false);
assert.equal(b.target, 0);
});
test('a base tilted well away from down rolls over the card without activating', () => {
const sim = p.create();
const [a, b] = sim.bodies;
// Tilted 60° about the direction of travel: the roll never brings the base under the ball.
a.x = -1.6; a.vx = 3; a.quat = [Math.sin(0.5), 0, 0, Math.cos(0.5)]; b.x = 7;
sim.running = true;
let over = 0;
for (let i = 0; i < 60; i++) { p.step(sim); if (a.onCard) over++; assert.equal(a.anchored, false); }
assert.ok(over > 30);
});
test('a latched Bakugan stands up at its own heading and is not turned toward its opponent', () => {
const sim = p.create();
const [a] = sim.bodies;
const turn = 0.9, q = [0, Math.sin(turn / 2), 0, Math.cos(turn / 2)];
a.x = 0.5; a.quat = q; sim.running = true;
p.step(sim);
assert.ok(a.anchored);
assert.ok(near(a.yaw, turn, 1e-9));
run(sim, 40);
const m = p.orientation(a), base = p.transform(m, [0, -0.68, 0]);
assert.ok(Math.abs(base[0]) + Math.abs(base[2]) < 1e-6, 'base straight down');
assert.ok(near(Math.atan2(m[6], m[8]), turn, 1e-6), 'heading kept');
});
test('the heavy base rocks a slow ball until the base faces down', () => {
const sim = p.create();
const [a, b] = sim.bodies;
a.x = -6; a.quat = [0, 0, Math.sin(0.4), Math.cos(0.4)]; b.x = 6; b.quat = [0, 0, 0, 1];
sim.running = true;
run(sim, 2400);
assert.ok(p.magnetDir(a.quat)[1] < -0.97, 'base settled downward');
});

// ---- Anchoring and detachment ----
test('a weak contact cannot move a held Bakugan', () => {
const [a, b] = p.create().bodies;
a.x = -0.5; b.x = 0.5; p.latch(a); b.vx = -1.5;
assert.ok(p.collide(a, b));
assert.equal(a.x, -0.5); assert.equal(a.vx, 0); assert.equal(a.anchored, true);
});
test('a strong impact knocks a held Bakugan off, and the blow gives it speed', () => {
const [a, b] = p.create().bodies;
a.x = -0.5; b.x = 0.5; p.latch(a); b.vx = -9;
assert.ok(p.collide(a, b));
assert.equal(a.anchored, false); assert.equal(a.detached, true);
assert.ok(a.vx < 0);
});
test('a higher contact levers the base off sooner than one at base height', () => {
const hit = (height) => {
const [a, b] = p.create().bodies;
a.x = -0.5; b.x = 0.5; p.latch(a); a.y = b.y = height; b.vx = -4.2;
p.collide(a, b, undefined, undefined, 0.038);
return a.detached;
};
assert.equal(hit(0.04), false);
assert.equal(hit(0.9), true);
});
test('a held Bakugan keeps its anchor height through opening', () => {
const sim = p.create();
const [a] = sim.bodies;
a.x = 0.4; a.quat = [0, 0, 0, 1]; sim.bodies[1].x = 7; sim.running = true;
for (let i = 0; i < 300; i++) {
p.step(sim);
if (a.anchored) { assert.equal(a.y, a.anchorY); assert.equal(a.tipX, 0); assert.equal(a.tipZ, 0); }
}
});

// ---- Opening collisions ----
test('panels opening into each other deflect without pumping energy into either fighter', () => {
const sim = p.create([flapProfile(), flapProfile()]);
const [a, b] = sim.bodies;
a.x = -0.85; b.x = 0.85; a.quat = b.quat = [0, 0, 0, 1];
sim.running = true;
p.step(sim);
assert.ok(a.anchored && b.anchored);
a.yaw = 0; b.yaw = Math.PI;
let touched = false, peak = 0;
for (let i = 0; i < 600; i++) {
p.step(sim);
if (a.contact) touched = true;
for (const q of [a, b]) for (const h of Object.values(q.panels)) peak = Math.max(peak, Math.abs(h.v));
}
assert.ok(touched);
assert.ok(a.anchored && b.anchored);
assert.ok(peak <= 22);
for (const q of [a, b]) for (const h of Object.values(q.panels)) { assert.ok(Number.isFinite(h.q)); assert.ok(Math.abs(h.v) < 0.5); }
assert.equal(sim.running, false, 'they settle');
});
test('panel springs have their own inertia and stay within their travel', () => {
const [a] = p.create([flapProfile()]).bodies;
a.target = 1;
for (let i = 0; i < 10; i++) p.advancePanels(a, p.DT);
assert.notEqual(a.panels[7].q, a.panels[8].q);
for (let i = 0; i < 300; i++) p.advancePanels(a, p.DT);
assert.equal(a.panels[7].q, 1); assert.equal(a.panels[8].q, 1);
});
test('an impact deflects only the panel it hits, which springs back', () => {
const [a] = p.create([flapProfile()]).bodies;
a.yaw = 0; a.open = a.target = 1;
for (const h of Object.values(a.panels)) h.q = 1;
p.kickPanel(a, 7, -3, 0);
assert.ok(a.panels[7].v < 0); assert.equal(a.panels[8].v, 0);
for (let i = 0; i < 300; i++) p.advancePanels(a, p.DT);
assert.equal(a.panels[7].q, 1);
});
test('internal constraint reduces excess overlap only on independently deflected panels', () => {
const profile = {hinges: [{id: 0, movable: true, inertia: 0.1}, {id: 1, movable: true, inertia: 0.1}],
lobes: [{id: 0, closed: [0, 0, 0], open: [1, 0, 0], r: 0.2}, {id: 1, closed: [1, 0, 0], open: [2, 0, 0], r: 0.2}]};
const [a] = p.create([profile]).bodies;
a.open = a.target = 1; a.panels[0].q = 1; a.panels[1].q = 0.1;
assert.ok(p.constrainPanels(a) > 0);
assert.ok(a.panels[0].q < 1 && a.panels[1].q > 0.1);
a.panels[0].q = a.panels[1].q = 1;
assert.equal(p.constrainPanels(a), 0);
});

// ---- Outcomes ----
const finished = (setup) => { const sim = p.create(); setup(sim); sim.running = false; return p.outcome(sim); };
test('one Bakugan open and held on the card wins', () => {
const o = finished((sim) => { const [a] = sim.bodies; a.x = 0.3; a.onCard = true; settleOpen(a); });
assert.deepEqual(o, {kind: 'win', winner: 0, reason: 'closed'});
});
test('knocking the other off the card wins', () => {
const o = finished((sim) => { const [a, b] = sim.bodies; b.onCard = true; settleOpen(b); a.target = 1; a.detached = true; a.onCard = true; });
assert.deepEqual(o, {kind: 'win', winner: 1, reason: 'dislodged'});
});
test('both open and held is a draw, and neither is no contest', () => {
assert.equal(finished((sim) => sim.bodies.forEach((b) => { b.onCard = true; settleOpen(b); })).kind, 'draw');
assert.equal(finished(() => {}).kind, 'none');
// Open on the table but not held to a card does not count.
assert.equal(finished((sim) => { const [a] = sim.bodies; a.target = 1; a.open = 1; a.onCard = false; }).kind, 'none');
});
test('full battles end in each outcome for some launches, with no invented winner', () => {
const kinds = new Set();
let seed = 3;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
for (let i = 0; i < 120 && kinds.size < 3; i++) {
const shot = () => ({speed: 4.6 + rnd() * 2, aim: (rnd() - 0.5) * 0.15, phase: rnd() * 6.28, tilt: (rnd() - 0.5) * 0.7});
const sim = p.create();
p.launch(sim, [shot(), shot()]);
run(sim);
assert.equal(sim.running, false);
const o = p.outcome(sim), held = sim.bodies.filter((b) => b.anchored && b.onCard).length;
assert.equal(o.kind, held === 2 ? 'draw' : held === 1 ? 'win' : 'none');
kinds.add(o.kind);
}
assert.deepEqual([...kinds].sort(), ['draw', 'none', 'win']);
});

// ---- Determinism and replay ----
test('the same launch always plays out the same way', () => {
const go = () => { const sim = p.create([flapProfile(), flapProfile()]); p.launch(sim, [{speed: 5.9, phase: 2.2, tilt: 0.1}, {speed: 5.1, phase: 4, aim: 0.05}]); return run(sim); };
const a = go(), b = go();
assert.equal(a.time, b.time);
assert.deepEqual(a.bodies.map((q) => [q.x, q.z, q.yaw, q.anchored]), b.bodies.map((q) => [q.x, q.z, q.yaw, q.anchored]));
assert.deepEqual(a.events, b.events);
assert.deepEqual(p.outcome(a), p.outcome(b));
});
test('a recorded replay reproduces every step and is not changed by later steps', () => {
const sim = p.create([flapProfile(), null]);
p.launch(sim, [{speed: 6, phase: 1}, {speed: 5, phase: 5}]);
const rec = p.recorder(sim), seen = [];
while (sim.running) { p.step(sim); rec.push(); seen.push([sim.bodies[0].x, sim.bodies[1].z, sim.bodies[0].open]); }
assert.equal(rec.length, seen.length + 1);
const f = rec.frame(0);
assert.ok(near(f.bodies[0].x, -p.LAYOUTS.shared.start, 1e-5));
seen.forEach((s, i) => {
const v = rec.frame(i + 1).bodies;
assert.ok(near(v[0].x, s[0], 1e-4) && near(v[1].z, s[1], 1e-4) && near(v[0].open, s[2], 1e-6));
});
assert.ok(near(rec.frame(rec.length - 1).bodies[0].x, sim.bodies[0].x, 1e-4));
});
test('the launch preview is deterministic and follows the aim', () => {
const a = p.trajectory([], [{speed: 6}, {speed: 6}]), b = p.trajectory([], [{speed: 6, aim: 0.25}, {speed: 6}]);
assert.deepEqual(a, p.trajectory([], [{speed: 6}, {speed: 6}]));
assert.ok(b[0].some((pt) => pt[1] > 0.1));
});
test('repeated battles on one simulation set-up give identical results', () => {
const shots = [{speed: 5.4, phase: 1.9}, {speed: 5.8, phase: 0.7, tilt: 0.2}];
const results = Array.from({length: 3}, () => { const sim = p.create(); p.launch(sim, shots); run(sim); return JSON.stringify([p.outcome(sim), sim.hits, sim.time]); });
assert.equal(new Set(results).size, 1);
});
