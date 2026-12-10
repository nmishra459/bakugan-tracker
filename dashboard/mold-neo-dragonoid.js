// Neo Dragonoid (Generation 1, New Vestroia), modelled from photographs of the opened toy: the lower ball stays a
// red sphere with orange chevrons; a black, angular head on a black neck rises from the top and faces forward, with
// three orange horns sweeping back; two red wings swing up and back from the upper shell; two black feet with pale
// claws fold down and forward from the bottom. Proportions and hinge places are read from photos, not measured.
// Closed, every part sits inside the ball; opening only turns parts about their hinges.
(function (root) {
const K = typeof module !== 'undefined' && module.exports ? require('./mold-kit.js') : root.bkMoldKit;
const {plane, all, any, loft, tube, curve, folded, mesh, merge, norm} = K;

// Hinges. Angles are the turn from closed to open; from/to set when in the opening each one moves.
const JOINTS = [
// The two halves of the upper shell are the wings. Each hinges low at the back of the ball and flips up, out and
// back, clearing the top for the head.
{id: 'wingL', pivot: [-0.259, 0.02, -0.966], axis: [-0.909, -0.342, 0.237], angle: 0.9, from: 0, to: 0.4},
{id: 'wingR', pivot: [0.259, 0.02, -0.966], axis: [-0.909, 0.342, -0.237], angle: 0.9, from: 0, to: 0.4},
// The neck swings up from inside the ball, between the wings; the head unfolds forward from the end of it.
{id: 'neck', pivot: [0, 0.2, -0.32], axis: [1, 0, 0], angle: -0.7, from: 0.2, to: 0.55},
{id: 'head', parent: 'neck', pivot: [0, 1.08, 0.16], axis: [1, 0, 0], angle: -1.5, from: 0.55, to: 0.88},
// The horns lie along the skull when folded and spring up last.
{id: 'horns', parent: 'head', pivot: [0, 1.48, 0.0], axis: [1, 0, 0], angle: -0.4, from: 0.78, to: 1},
// The feet hinge at the front of the waist and fold down and forward.
{id: 'footL', pivot: [-0.34, -0.5, 0.84], axis: [1, 0, 0.12], angle: -1.95, from: 0, to: 0.45},
{id: 'footR', pivot: [0.34, -0.5, 0.84], axis: [1, 0, -0.12], angle: -1.95, from: 0, to: 0.45}
];

// ---- Shell panels (closed pose, on the unit sphere) ----
const phi = (p) => Math.atan2(p[0], -p[2]);
// The wings' lower edge is scalloped into three points, like the trailing edge of the toy's wings.
const scallop = (p) => p[1] + 0.06 - 0.09 * Math.abs(Math.cos(3.2 * phi(p))) - 0.08 * Math.max(0, p[2]);
const FIELDS = {
body: () => 0,
wingL: all(plane([-1, 0, 0], 0), scallop),
wingR: all(plane([1, 0, 0], 0), scallop),
footL: all(plane([-1, 0, 0], 0.08), plane([0, -1, 0], 0.55), plane([0, 0, 1], 0.25)),
footR: all(plane([1, 0, 0], 0.08), plane([0, -1, 0], 0.55), plane([0, 0, 1], 0.25))
};
const PANEL_JOINT = {body: null, wingL: 'wingL', wingR: 'wingR', footL: 'footL', footR: 'footR'};

// ---- Paint on the closed shell: grooves and painted trim, as directions on the sphere ----
// Returns {paint: 'shell' | 'accent' | 'ink', groove: 0..1}. Grooves are molded lines (shaded in relief).
const near = (x, w) => Math.max(0, 1 - Math.abs(x) / w);
const paintAt = (p) => {
const [x, y, z] = p, ax = Math.abs(x);
let paint = 'shell', groove = 0;
// Orange chevrons on each flank, just below the waist, pointing forward.
const f = phi(p) * Math.sign(x || 1);
if (y < 0.12 && y > -0.42 && ax > 0.55) {
const u = f - 1.5, v = y + 0.12;
const chevron = (o) => Math.abs(v) < 0.2 && Math.abs((u - o) + Math.abs(v) * 1.15) < 0.06;
if (chevron(0.05) || chevron(0.3)) paint = 'accent';
}
// An orange trim line runs either side of the spine seam over the front of the crown.
if (y > 0.5 && z > 0.15 && Math.abs(ax - 0.11) < 0.045) paint = 'accent';
// Wings: a molded rib along each, and a dark edge band near the scallops.
if (scallop(p) > 0) {
groove = Math.max(groove, near(y - 0.55 + 0.2 * ax, 0.02));
if (scallop(p) < 0.07 && scallop(p) > 0.0) paint = 'ink';
}
// A molded belt around the waist of the body, broken at the feet.
if (Math.abs(y + 0.02) < 0.02 && !(z > 0.12 && y < -0.3)) groove = Math.max(groove, near(y + 0.02, 0.02));
return {paint, groove};
};

// ---- Interior parts, authored where they sit when open (from the photos) ----
const SQUARISH = [[-0.72, 1], [0.72, 1], [1, 0.38], [0.92, -0.5], [0.46, -1], [-0.46, -1], [-0.92, -0.5], [-1, 0.38]];
const ROUNDISH = K.circle(10);
const build = () => {
const parts = [];
// The head group is drawn at photo proportions: about as long as the ball's radius, overhanging the front.
const HEAD_SCALE = 1.5, HEAD_AT = [0, 1.08, 0.16];
const big = (m) => K.mapMesh ? K.mapMesh(m, (p) => [HEAD_AT[0] + (p[0] - HEAD_AT[0]) * HEAD_SCALE, HEAD_AT[1] + (p[1] - 0.8) * HEAD_SCALE - 0.0, HEAD_AT[2] + (p[2] - HEAD_AT[2]) * HEAD_SCALE], (n) => n) : m;
const put = (id, joint, material, m, authoredOpen = true) => { if (joint === 'head' || joint === 'horns') m = big(m); parts.push({id, joint, material, authoredOpen: authoredOpen && !!joint, authored: m,
mesh: authoredOpen && joint ? folded(m, JOINTS, joint) : m}); };
// Shell panels: outer face (painted), inner skin and cut walls.
const shell = K.cutShell(FIELDS, {level: 4});
for (const [id, s] of Object.entries(shell)) {
put(id, PANEL_JOINT[id], 'shell', s.outer, false);
put(id + ' inside', PANEL_JOINT[id], 'inside', merge(s.inner, s.walls), false);
}
// A dark chassis fills the middle of the ball, so the opened ball shows mechanism rather than an empty shell.
put('chassis', null, 'chassis', loft(curve([[0, -0.78, -0.16], [0, -0.66, -0.2], [0, -0.54, -0.24], [0, -0.46, -0.27]], 8).map((c, i, a) => ({c, w: 0.34 - 0.07 * Math.abs(i / (a.length - 1) - 0.4), h: 0.24})), ROUNDISH, {up: [0, 0, 1], crease: 70}), false);
// Neck: a black column, square in section, rising up and forward, with a silver joint where it meets the body.
const neckPath = curve([[0, 0.12, -0.27], [0, 0.52, -0.2], [0, 0.9, -0.03], [0, 1.08, 0.16]], 10);
put('neck', 'neck', 'black', loft(neckPath.map((c, i) => ({c, w: 0.17 - 0.03 * i / 9, h: 0.15 - 0.02 * i / 9})), SQUARISH, {up: [0, 0, -1], crease: 50}));
put('neck joint', 'neck', 'metal', tube([[-0.17, 0.08, -0.3], [0.17, 0.08, -0.3]], [0.075, 0.075], {sides: 14}));
// Head: an angular wedge from the back of the skull to the snout, highest at the brow.
const head = [[0, 0.96, -0.02, 0.15, 0.12], [0, 0.99, 0.09, 0.22, 0.19], [0, 0.98, 0.22, 0.21, 0.18], [0, 0.95, 0.36, 0.17, 0.14],
[0, 0.92, 0.5, 0.13, 0.115], [0, 0.89, 0.63, 0.095, 0.09], [0, 0.86, 0.74, 0.045, 0.05]];
put('head', 'head', 'black', loft(head.map(([x, y, z, w, h]) => ({c: [x, y, z], w, h})), SQUARISH, {crease: 34}));
// Lower jaw, slightly open below the muzzle.
const jaw = [[0, 0.79, 0.14, 0.15, 0.05], [0, 0.765, 0.32, 0.12, 0.045], [0, 0.76, 0.5, 0.085, 0.04], [0, 0.775, 0.64, 0.04, 0.03]];
put('jaw', 'head', 'black', loft(jaw.map(([x, y, z, w, h]) => ({c: [x, y, z], w, h})), SQUARISH, {crease: 40}));
// Eyes: pale blue lenses set into the sides of the head.
for (const s of [-1, 1]) {
put('eye ' + s, 'head', 'eye', loft(curve([[s * 0.17, 1.0, 0.18], [s * 0.19, 1.0, 0.27], [s * 0.17, 0.985, 0.35]], 5).map((c, i) => ({c, w: 0.03 * Math.sin(Math.PI * (i + 0.5) / 5) + 0.006, h: 0.022 * Math.sin(Math.PI * (i + 0.5) / 5) + 0.004})), ROUNDISH, {up: [s, 0.4, 0]}));
}
// Horns: two long ones sweeping back from the brow, and a short one on the muzzle.
const hornRadii = (n, r0) => Array.from({length: n}, (_, i) => r0 * (1 - i / (n - 1)) + 0.004);
for (const s of [-1, 1]) {
const path = curve([[s * 0.12, 1.07, 0.08], [s * 0.18, 1.22, -0.02], [s * 0.23, 1.36, -0.18], [s * 0.23, 1.45, -0.38], [s * 0.2, 1.48, -0.52]], 16);
put('horn ' + s, 'horns', 'horn', tube(path, hornRadii(16, 0.06), {flat: 0.7, sides: 10, up: [s, 0, 0]}));
}
put('horn mid', 'horns', 'horn', tube(curve([[0, 1.0, 0.42], [0, 1.1, 0.39], [0, 1.19, 0.31]], 8), hornRadii(8, 0.04), {flat: 0.8, sides: 10, up: [1, 0, 0]}));
// Feet: a black foot under each leg panel with three pale claws pointing forward.
for (const [s, joint] of [[-1, 'footL'], [1, 'footR']]) {
const x = s * 0.4;
put('foot ' + s, joint, 'black', loft([[x, -0.9, 0.66, 0.14, 0.1], [x, -0.97, 0.86, 0.19, 0.1], [x, -1.0, 1.06, 0.21, 0.08]].map(([a, b, c, w, h]) => ({c: [a, b, c], w, h})), SQUARISH, {crease: 40}));
for (const t of [-1, 0, 1]) {
const base = [x + t * 0.12, -1.0, 1.04];
put('claw ' + s + t, joint, 'claw', tube(curve([base, [base[0] + t * 0.04, -1.01, 1.18], [base[0] + t * 0.07, -1.07, 1.3]], 7), hornRadii(7, 0.045), {flat: 0.75, sides: 8, up: [0, 1, 0]}));
}
}
return parts;
};

const def = {id: 'neo dragonoid', name: 'Neo Dragonoid', joints: JOINTS, fields: FIELDS, panelJoint: PANEL_JOINT, paintAt, build};
if (typeof module !== 'undefined' && module.exports) module.exports = def;
root.bkMolds = root.bkMolds || {};
root.bkMolds[def.id] = def;
})(typeof window === 'undefined' ? globalThis : window);
