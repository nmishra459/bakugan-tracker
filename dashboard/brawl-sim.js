// Brawl simulation: two Bakugan rolled across a tabletop toward a Gate Card, stepped at a fixed 120 Hz.
// Nothing here reads collection value or rarity. What happens comes from launch speed, aim and starting
// orientation, mold shape, and the magnet that latches a Bakugan to the card and springs it open.
// Pure and deterministic: the same launch always plays out the same way, in Node tests and in the page.
(function (root) {
const C = typeof module !== 'undefined' && module.exports ? require('./brawl-contact.js') : root.bkBrawlContact;
const {R, rollBy, magnetDir, headingOf, spheres, collide, advancePanels, constrainPanels} = C;
const DT = 1 / 120;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Table units are 25 mm, so gravity is 9.81 m/s² ÷ 0.025 m.
const G = 9.81 / 0.025;
const TABLE_TOP = -0.025, CARD_TOP = 0.038;
// The play mat drawn around the card, and the table's edge well beyond it, where a ball is returned with loss.
const MAT = {x: 9, z: 5.2}, TABLE = {x: 14, z: 9};
// A Gate Card is about 63 × 88 mm. The shared card lies lengthwise between the launch points.
const LAYOUTS = {
shared: {start: 4.9, cards: [{x: 0, z: 0, hx: 1.76, hz: 1.26}]},
split: {start: 4.9, cards: [{x: -1.45, z: 0, hx: 1.26, hz: 1.76}, {x: 1.45, z: 0, hx: 1.26, hz: 1.76}]}
};

// Rolling plastic on a tabletop loses speed at a steady rate (dry rolling resistance). An opened Bakugan
// no longer rolls, so it slides to rest much sooner.
const ROLLING = 1.5, SLIDING = 5;
// The magnet in the base is the heaviest part, so the centre of mass sits below the middle when the base is
// down. Gravity on that offset rolls the ball toward its heavy side: it rocks and settles base-down. This is
// weight, not magnetic attraction; magnets act only on contact with a card.
const OFFSET_PULL = 5.5;
// The base touches the card when it points within about 23° of straight down.
const BASE_CONTACT = 0.92;

const quatMul = (a, b) => [
a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
];

const body = (side, profile, layout) => ({
side, profile: profile || null, mass: profile && profile.mass || 1,
panels: Object.fromEntries((profile && profile.hinges || []).filter((h) => h.movable).map((h) => [h.id, {q: 0, v: 0, inertia: h.inertia, travel: h.travel}])),
x: side * layout.start, y: R + TABLE_TOP, z: 0, vx: 0, vy: 0, vz: 0, quat: [0, 0, 0, 1], roll: 0,
yaw: side < 0 ? Math.PI / 2 : -Math.PI / 2, omega: 0, tipX: 0, tipZ: 0, tipVX: 0, tipVZ: 0,
open: 0, target: 0, landed: false, anchored: false, detached: false, anchorX: 0, anchorY: 0, anchorZ: 0,
onCard: false, tipped: false, contact: false, impact: 0
});

const create = (profiles = [], opts = {}) => {
const layout = LAYOUTS[opts.layout] || LAYOUTS.shared;
return {layout, bodies: [body(-1, profiles[0], layout), body(1, profiles[1], layout)], time: 0, hits: 0, peak: 0,
events: [], running: false};
};

const cardUnder = (sim, x, z) => sim.layout.cards.find((c) => Math.abs(x - c.x) <= c.hx && Math.abs(z - c.z) <= c.hz) || null;

// A launch: speed (units/s), aim (radians off the line to the centre), and the starting orientation:
// phase is how far the ball must roll before its base faces down, tilt swings the base out of the rolling plane.
// A tilted base may never touch down while rolling; the ball can still settle onto it as it slows.
const DEFAULT_SHOT = {speed: 5.6, aim: 0, phase: 1.4, tilt: 0, offset: 0};
const launch = (sim, shots = []) => {
sim.bodies.forEach((b, i) => {
const s = Object.assign({}, DEFAULT_SHOT, shots[i]);
const speed = clamp(s.speed, 1, 10), aim = clamp(s.aim, -0.6, 0.6);
const ux = -b.side * Math.cos(aim), uz = Math.sin(aim);
b.vx = ux * speed; b.vz = uz * speed; b.z = -b.side * (s.offset || 0);
b.yaw = Math.atan2(b.vx, b.vz);
// Roll backwards by phase so that rolling forward by phase brings the base down; then tip about the travel line.
const rolled = rollBy([0, 0, 0, 1], -ux * s.phase * R, -uz * s.phase * R);
const t = s.tilt / 2;
b.quat = quatMul([ux * Math.sin(t), 0, uz * Math.sin(t), Math.cos(t)], rolled);
});
sim.running = true;
};

const baseContact = (b) => -magnetDir(b.quat)[1] >= BASE_CONTACT;

// The magnet meets the card: the Bakugan stops where it touched down, rights itself onto its base at its own
// heading and springs open.
const latch = (b, cardTop = CARD_TOP) => {
b.target = 1; b.landed = true; b.anchored = true;
b.yaw = headingOf(b.quat);
b.anchorX = b.x; b.anchorZ = b.z; b.anchorY = cardTop + R;
b.tipX = b.tipZ = b.tipVX = b.tipVZ = 0;
b.vx = b.vz = b.vy = b.omega = 0;
};

// Dry resistance: removes a fixed amount of speed per second, in the direction of travel, down to rest.
const resistance = (b, dt, rate) => {
const speed = Math.hypot(b.vx, b.vz);
if (speed < 1e-9) return;
const f = Math.max(0, 1 - rate * dt / speed);
b.vx *= f; b.vz *= f;
};

const note = (sim, type, i) => sim.events.push({t: +sim.time.toFixed(3), type, body: i});

const advance = (sim, b, i, dt) => {
const oldX = b.x, oldZ = b.z;
if (b.anchored) {
b.x = b.anchorX; b.z = b.anchorZ; b.vx = b.vz = b.omega = 0;
} else {
if (!b.target) {
const m = magnetDir(b.quat);
b.vx += m[0] * OFFSET_PULL * dt; b.vz += m[2] * OFFSET_PULL * dt;
}
resistance(b, dt, b.target ? SLIDING : ROLLING);
b.x += b.vx * dt; b.z += b.vz * dt;
}
const card = cardUnder(sim, b.x, b.z);
b.onCard = !!card;
if (!b.target) {
b.quat = rollBy(b.quat, b.x - oldX, b.z - oldZ);
if (card && baseContact(b)) { latch(b); note(sim, 'latch', i); }
}
b.roll += Math.hypot(b.x - oldX, b.z - oldZ) / R;
b.yaw += b.omega * dt;
b.omega *= Math.exp(-(b.target ? 2.2 : 0.6) * dt);
b.open = Math.min(1, b.open + (b.target ? dt * 12 : 0));
advancePanels(b, dt);
constrainPanels(b);
// Damped tipping with a restoring torque; a hard enough knock lays a free, opened Bakugan on its side.
const tilt = Math.hypot(b.tipX, b.tipZ), stiffness = card ? 65 : 35, restore = tilt > 1.15 ? 0.18 : 1;
b.tipVX += (-stiffness * restore * Math.sin(b.tipX) - 9 * b.tipVX) * dt;
b.tipVZ += (-stiffness * restore * Math.sin(b.tipZ) - 9 * b.tipVZ) * dt;
b.tipX = clamp(b.tipX + b.tipVX * dt, -1.55, 1.55);
b.tipZ = clamp(b.tipZ + b.tipVZ * dt, -1.55, 1.55);
b.tipped = Math.hypot(b.tipX, b.tipZ) > 0.85;
// Gravity, resting on whichever surface is underneath: the lowest point of the shape touches it.
const floor = card ? CARD_TOP : TABLE_TOP, shape = spheres(b);
let ground = floor + R * (1 - b.open) + (b.profile && b.profile.ground || R + 0.12) * b.open;
if (b.profile && b.profile.lobes && b.open > 0.08) {
let low = Infinity;
for (let k = 0; k < shape.n; k++) low = Math.min(low, shape.y[k] - shape.r[k]);
ground = floor - (low - b.y);
}
b.vy -= G * dt; b.y += b.vy * dt;
if (b.anchored) { b.y = b.anchorY; b.vy = 0; } else if (b.y < ground) { b.y = ground; b.vy = 0; }
// The table's edge returns a ball with some loss.
for (const [p, v, lim] of [['x', 'vx', TABLE.x - R], ['z', 'vz', TABLE.z - R]]) {
if (Math.abs(b[p]) > lim) { b[p] = Math.sign(b[p]) * lim; b[v] *= -0.45; }
}
};

// Still, with every panel either home or resting against the other Bakugan.
const atRest = (b) => Math.hypot(b.vx, b.vz) < 0.09 && Math.abs(b.omega) < 0.1 && Math.hypot(b.tipVX, b.tipVZ) < 0.1 &&
Object.values(b.panels).every((h) => Math.abs(h.v) < 0.08 && (Math.abs(h.q - b.target) < 0.01 || b.contact));

const MAX_TIME = 12;
const step = (sim, dt = DT) => {
if (!sim.running) return;
sim.time += dt;
sim.bodies.forEach((b, i) => advance(sim, b, i, dt));
const [a, b] = sim.bodies, held = [a.anchored, b.anchored];
const card = cardUnder(sim, (a.x + b.x) / 2, (a.z + b.z) / 2);
if (collide(a, b, spheres(a), spheres(b), card ? CARD_TOP : TABLE_TOP)) {
sim.hits++; sim.peak = Math.max(sim.peak, a.impact);
note(sim, 'contact', -1);
}
sim.bodies.forEach((q, i) => { if (held[i] && !q.anchored) note(sim, 'detach', i); });
if (sim.time > MAX_TIME || (sim.time > 1.5 && sim.bodies.every(atRest))) sim.running = false;
};

// Simulator rules (not an official ruleset): a Bakugan that is open and still held to a card when everything
// settles has stood. One standing wins; both standing is a draw; neither is no contest.
const standing = (b) => b.anchored && b.target === 1 && b.onCard;
const outcome = (sim) => {
const up = sim.bodies.map(standing);
if (up[0] && up[1]) return {kind: 'draw'};
if (up[0] || up[1]) {
const winner = up[0] ? 0 : 1, other = sim.bodies[1 - winner];
return {kind: 'win', winner, reason: other.detached ? 'dislodged' : other.target ? 'off-card' : 'closed'};
}
return {kind: 'none'};
};

// Launch preview: where each ball would roll, sampled every few steps.
const trajectory = (profiles, shots, opts) => {
const sim = create(profiles, opts);
launch(sim, shots);
const paths = [[], []];
for (let i = 0; i < 360 && sim.running; i++) {
if (i % 8 === 0) sim.bodies.forEach((b, j) => paths[j].push([b.x, b.z]));
step(sim);
}
return paths;
};

// Replay: each step is stored as one small typed array, enough to redraw it exactly.
const FIELDS = 13;
const recorder = (sim) => {
const ids = sim.bodies.map((b) => Object.keys(b.panels));
const size = 2 + ids.reduce((n, list) => n + FIELDS + list.length, 0);
const frames = [];
const push = () => {
const f = new Float32Array(size);
f[0] = sim.time; f[1] = sim.hits;
let k = 2;
sim.bodies.forEach((b, i) => {
f[k++] = b.x; f[k++] = b.y; f[k++] = b.z; f[k++] = b.open; f[k++] = b.target;
f[k++] = b.quat[0]; f[k++] = b.quat[1]; f[k++] = b.quat[2]; f[k++] = b.quat[3];
f[k++] = b.yaw; f[k++] = b.tipX; f[k++] = b.tipZ; f[k++] = b.anchored ? 1 : 0;
for (const id of ids[i]) f[k++] = b.panels[id].q;
});
frames.push(f);
};
// Views reused for every frame read, so scrubbing allocates nothing.
const views = sim.bodies.map((b, i) => ({profile: b.profile, quat: [0, 0, 0, 1],
panels: Object.fromEntries(ids[i].map((id) => [id, {q: 0}]))}));
const frame = (n) => {
const f = frames[clamp(Math.floor(n), 0, frames.length - 1)];
let k = 2;
views.forEach((v, i) => {
v.x = f[k++]; v.y = f[k++]; v.z = f[k++]; v.open = f[k++]; v.target = f[k++];
v.quat[0] = f[k++]; v.quat[1] = f[k++]; v.quat[2] = f[k++]; v.quat[3] = f[k++];
v.yaw = f[k++]; v.tipX = f[k++]; v.tipZ = f[k++]; v.anchored = f[k++] === 1;
for (const id of ids[i]) v.panels[id].q = f[k++];
});
return {time: f[0], hits: f[1], bodies: views};
};
push();
return {push, frame, get length() { return frames.length; }};
};

const api = {DT, G, R, MAT, TABLE, TABLE_TOP, CARD_TOP, LAYOUTS, DEFAULT_SHOT, HOLD: C.HOLD, create, launch, step, latch,
baseContact, resistance, outcome, trajectory, recorder, cardUnder, collide, spheres, rollBy, magnetDir, orientation: C.orientation,
transform: C.transform, localPoint: C.localPoint, panelContact: C.panelContact, kickPanel: C.kickPanel,
advancePanels, constrainPanels, radius: C.radius, support: C.support};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.bkBrawlPhysics = api;
})(typeof window === 'undefined' ? globalThis : window);
