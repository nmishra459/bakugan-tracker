// Mold for the Neo Dragonoid cards. The closed ball follows a custom ball design by an independent artist (used with
// permission): a raised plate down the front centre with a slot, tapered trim either side of it, curved trim on the upper
// sides, a waist band and two leg panels low at the front. The creature inside is an original design: the front plate
// is the crown of a round, beaked head that swings up out of the ball on a single arm; the upper shell splits into two
// wings that fold up and back; the leg panels swing forward to set down clawed feet.
// Closed, every part sits inside the ball; opening only turns parts about their hinges.
(function (root) {
const K = typeof module !== 'undefined' && module.exports ? require('./mold-kit.js') : root.bkMoldKit;
const {plane, all, any, loft, tube, curve, folded, merge} = K;

// Hinges. Angles are the turn from closed to open; from/to set when in the opening each one moves.
const JOINTS = [
// The upper shell halves are the wings: each hinges low at the back and flips up, out and back, clearing the top.
{id: 'wingL', pivot: [-0.259, 0.02, -0.966], axis: [-0.909, -0.342, 0.237], angle: 0.9, from: 0, to: 0.4},
{id: 'wingR', pivot: [0.259, 0.02, -0.966], axis: [-0.909, 0.342, -0.237], angle: 0.9, from: 0, to: 0.4},
// The front plate and the head behind it turn up together about the middle of the ball: the plate becomes the crown.
{id: 'head', pivot: [0, 0.43, -0.03], axis: [1, 0, 0], angle: -Math.PI / 2, from: 0.3, to: 0.85},
// The leg panels swing forward from their top edges and the feet beneath them come down.
{id: 'footL', pivot: [-0.75, -0.5, 0.7], axis: [1, 0, 0.3], angle: -2.4, from: 0.05, to: 0.5},
{id: 'footR', pivot: [0.75, -0.5, 0.7], axis: [1, 0, -0.3], angle: -2.4, from: 0.05, to: 0.5}
];

// ---- Shell panels (closed pose, on the unit sphere) ----
const ax = (p) => Math.abs(p[0]);
// The front plate: a column down the centre, taller in the middle where the slot rises, with a shallow V at the chin.
const PLATE = all((p) => 0.36 - ax(p), (p) => p[1] + 0.43 - 0.3 * ax(p), plane([0, 0, 1], 0.2),
any((p) => 0.42 - p[1], all((p) => 0.12 - ax(p), (p) => 0.58 - p[1])));
// The wings' lower edge runs from the plate's shoulders to just above the equator at the sides.
const wingEdge = (p) => p[1] - 0.02 - 0.07 * Math.min(1, Math.max(0, (ax(p) - 0.36) / 0.62));
const footLine = (p) => -0.55 + 0.15 * (ax(p) - 0.45) - p[1];
const FIELDS = {
body: () => 0,
head: PLATE,
wingL: all(plane([-1, 0, 0], 0), wingEdge, (p) => -PLATE(p)),
wingR: all(plane([1, 0, 0], 0), wingEdge, (p) => -PLATE(p)),
footL: all(plane([-1, 0, 0], 0.42), footLine, plane([0, 0, 1], 0.15)),
footR: all(plane([1, 0, 0], 0.42), footLine, plane([0, 0, 1], 0.15))
};
const PANEL_JOINT = {body: null, head: 'head', wingL: 'wingL', wingR: 'wingR', footL: 'footL', footR: 'footR'};

// ---- Paint on the closed shell, from the design's front view ----
// Each trim shape is a signed distance in the front view (negative inside); trim is outlined in ink.
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy); };
const poly = (x, y, pts) => {
let d = Infinity, inside = false;
for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
const a = pts[j], b = pts[i];
d = Math.min(d, seg(x, y, a, b));
if ((b[1] > y) !== (a[1] > y) && x < (a[0] - b[0]) * (y - b[1]) / (a[1] - b[1]) + b[0]) inside = !inside;
}
return inside ? -d : d;
};
const box = (x, y, cx, cy, hw, hh, r) => { const qx = Math.abs(x - cx) - hw + r, qy = Math.abs(y - cy) - hh + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
const SWOOSH = curve([[0.68, 0.66], [0.75, 0.44], [0.69, 0.2], [0.53, 0.03]], 14);
const swoosh = (x, y) => { let best = Infinity; for (let i = 1; i < SWOOSH.length; i++) { const t = i / (SWOOSH.length - 1), w = 0.028 + 0.045 * Math.sin(Math.PI * Math.min(1, t * 1.15)); best = Math.min(best, seg(x, y, SWOOSH[i - 1], SWOOSH[i]) - w); } return best; };
const HORN = [[0.36, 0.47], [0.22, 0.51], [0.235, 1.0], [0.36, 1.0]];
const INK = 0.009;
const paintAt = (p) => {
const [sx, y, z] = p, x = Math.abs(sx);
let paint = 'shell', groove = 0;
const trim = (d) => { if (d < -INK) paint = 'accent'; else if (d < INK) paint = 'ink'; };
if (z > 0) {
// The slot down the plate, set in a darker recess.
const slot = box(x, y, 0, 0.12, 0.075, 0.43, 0.07);
if (slot < 0.028) paint = 'dark';
trim(slot);
trim(Math.abs(x) + Math.abs(y - 0.86) - 0.065);
trim(poly(x, y, HORN));
trim(swoosh(x, y));
// Trim along each flank, at the edge of the front view.
if (z < 0.5) trim(Math.max(0.905 + 0.08 * Math.max(0, -y - 0.1) - x, y - 0.06, -0.42 - y));
// A molded lip just inside the plate's lower edge, and a fine line across the waist band.
if (PLATE(p) > 0) groove = Math.max(groove, Math.max(0, 1 - Math.abs(p[1] + 0.43 - 0.3 * x - 0.03) / 0.012));
else if (y < 0.02 && y > -0.5) groove = Math.max(groove, Math.max(0, 1 - Math.abs(y + 0.24 + 0.1 * (1 - x)) / 0.01));
// The top of each leg panel is a shadowed recess.
const f = footLine(p);
if (x > 0.42 && f > 0 && f < 0.065 - 0.03 * (x - 0.45) / 0.4 && z > 0.15) paint = 'dark';
}
return {paint, groove};
};

// ---- Interior parts ----
const ROUNDISH = K.circle(12);
const SQUARISH = [[-0.72, 1], [0.72, 1], [1, 0.38], [0.92, -0.5], [0.46, -1], [-0.46, -1], [-0.92, -0.5], [-1, 0.38]];
const radii = (n, r0, r1 = 0.006) => Array.from({length: n}, (_, i) => r0 + (r1 - r0) * i / (n - 1));
const st = (rows) => rows.map(([x, y, z, w, h]) => ({c: [x, y, z], w, h}));
const build = () => {
const parts = [];
// Parts are authored closed (where they sit inside the ball) unless marked open; open ones are folded in.
const put = (id, joint, material, m, open = false) => parts.push({id, joint, material, authoredOpen: open && !!joint, authored: m, mesh: open ? folded(m, JOINTS, joint) : m});
const shell = K.cutShell(FIELDS, {level: 4});
for (const [id, s] of Object.entries(shell)) {
put(id, PANEL_JOINT[id], 'shell', s.outer);
put(id + ' inside', PANEL_JOINT[id], 'inside', merge(s.inner, s.walls));
}
// A dark chassis in the lower half, so the opened ball shows mechanism rather than an empty shell.
put('chassis', null, 'chassis', loft(st([[0, -0.8, -0.1, 0.3, 0.2], [0, -0.62, -0.14, 0.42, 0.28], [0, -0.42, -0.18, 0.36, 0.26], [0, -0.3, -0.2, 0.22, 0.18]]), ROUNDISH, {up: [0, 0, 1], crease: 70}));
// Head, behind the plate. Opened, closed +z is up and closed -y is forward, so it is lofted along -y.
const UP = {up: [0, 0, 1]};
put('skull', 'head', 'chassis', loft(st([[0, 0.36, 0.6, 0.11, 0.11], [0, 0.24, 0.65, 0.21, 0.19], [0, 0.07, 0.67, 0.25, 0.22],
[0, -0.1, 0.65, 0.22, 0.19], [0, -0.22, 0.6, 0.15, 0.14]]), ROUNDISH, {...UP, crease: 60}));
// A short hooked beak.
put('beak', 'head', 'claw', loft(st([[0, -0.2, 0.64, 0.1, 0.09], [0, -0.31, 0.62, 0.07, 0.07], [0, -0.38, 0.56, 0.045, 0.05], [0, -0.41, 0.48, 0.02, 0.03]]), SQUARISH, {...UP, crease: 40}));
put('jaw', 'head', 'chassis', loft(st([[0, 0.12, 0.47, 0.15, 0.05], [0, -0.05, 0.46, 0.13, 0.045], [0, -0.2, 0.49, 0.07, 0.035]]), SQUARISH, {...UP, crease: 40}));
for (const s of [-1, 1]) {
// Round eyes on the sides of the skull.
put('eye ' + s, 'head', 'eye', loft(curve([[s * 0.2, 0.12, 0.74], [s * 0.235, 0.05, 0.74], [s * 0.2, -0.02, 0.74]], 6).map((c, i) => ({c, w: 0.05 * Math.sin(Math.PI * (i + 0.5) / 6) + 0.006, h: 0.05 * Math.sin(Math.PI * (i + 0.5) / 6) + 0.006})), ROUNDISH, {up: [0, 0, 1]}));
// A pair of swept fins behind the eyes.
put('fin ' + s, 'head', 'horn', tube(curve([[s * 0.17, 0.22, 0.72], [s * 0.24, 0.3, 0.75], [s * 0.3, 0.4, 0.74]], 8), radii(8, 0.045), {flat: 0.45, sides: 10, up: [0, 0, 1]}));
}
// The arm: from the hinge in the middle of the ball to the back of the head.
put('arm', 'head', 'black', loft(st([[0, 0.43, -0.03, 0.12, 0.1], [0, 0.42, 0.2, 0.12, 0.1], [0, 0.38, 0.45, 0.1, 0.09]]), SQUARISH, {up: [0, 1, 0], crease: 50}));
put('arm joint', 'head', 'metal', tube([[-0.16, 0.43, -0.03], [0.16, 0.43, -0.03]], [0.08, 0.08], {sides: 14}));
// Feet, authored where they stand when open: a block under each leg panel with three pale claws pointing forward.
for (const [s, joint] of [[-1, 'footL'], [1, 'footR']]) {
const x = s * 0.6;
put('foot ' + s, joint, 'black', loft(st([[x, -0.88, 0.62, 0.13, 0.09], [x, -0.95, 0.8, 0.17, 0.09], [x, -0.99, 0.98, 0.18, 0.07]]), SQUARISH, {crease: 40}), true);
for (const t of [-1, 0, 1]) {
const base = [x + t * 0.1, -0.99, 0.96];
put('claw ' + s + t, joint, 'claw', tube(curve([base, [base[0] + t * 0.03, -1.0, 1.08], [base[0] + t * 0.05, -1.05, 1.18]], 7), radii(7, 0.04), {flat: 0.75, sides: 8, up: [0, 1, 0]}), true);
}
}
return parts;
};

const def = {id: 'neo dragonoid', name: 'Neo Dragonoid', joints: JOINTS, fields: FIELDS, panelJoint: PANEL_JOINT, paintAt, build};
if (typeof module !== 'undefined' && module.exports) module.exports = def;
root.bkMolds = root.bkMolds || {};
root.bkMolds[def.id] = def;
})(typeof window === 'undefined' ? globalThis : window);
