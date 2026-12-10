// Mold kit: geometry and mechanics for Bakugan modelled part by part, rather than inferred from artwork.
// A mold is a set of rigid parts on a joint hierarchy. Shell panels are cut from one sphere along smooth seams;
// interior parts (heads, horns, feet...) are lofted solids. The same meshes are used closed and open: opening only
// rotates each part about its hinge, so no part ever changes shape, size or appears from nowhere.
// Units: the closed ball has radius 1. x is to the Bakugan's right, y up, z forward (toward the viewer).
// Pure functions; they run in Node tests as well as in the page.
(function (root) {
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mulS = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// ---- 4×4 matrices, column-major ----
const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const mmul = (a, b) => {
const o = new Array(16);
for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
return o;
};
// Rotation by angle about an axis through a pivot.
const hinge = (pivot, axis, angle) => {
const [x, y, z] = norm(axis), c = Math.cos(angle), s = Math.sin(angle), C = 1 - c;
const R = [c + x * x * C, y * x * C + z * s, z * x * C - y * s, 0, x * y * C - z * s, c + y * y * C, z * y * C + x * s, 0,
x * z * C + y * s, y * z * C - x * s, c + z * z * C, 0, 0, 0, 0, 1];
const T = (p) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
return mmul(T(pivot), mmul(R, T(mulS(pivot, -1))));
};
const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const applyDir = (m, d) => [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2], m[2] * d[0] + m[6] * d[1] + m[10] * d[2]];
// Inverse of a rigid transform (rotation + translation).
const rigidInverse = (m) => {
const r = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, 0, 0, 0, 1];
const t = applyDir(r, [m[12], m[13], m[14]]);
r[12] = -t[0]; r[13] = -t[1]; r[14] = -t[2];
return r;
};

// ---- Meshes: flat arrays of triangles with per-vertex normals ----
const mesh = () => ({pos: [], nrm: []});
const tri = (m, a, b, c, na, nb, nc) => {
if (!na) { const n = norm(cross(sub(b, a), sub(c, a))); na = nb = nc = n; }
m.pos.push(...a, ...b, ...c); m.nrm.push(...na, ...(nb || na), ...(nc || na));
};
const merge = (...ms) => { const o = mesh(); for (const m of ms) { o.pos.push(...m.pos); o.nrm.push(...m.nrm); } return o; };
const mapMesh = (m, f, g) => {
const o = mesh();
for (let i = 0; i < m.pos.length; i += 3) { o.pos.push(...f([m.pos[i], m.pos[i + 1], m.pos[i + 2]])); o.nrm.push(...g([m.nrm[i], m.nrm[i + 1], m.nrm[i + 2]])); }
return o;
};
const transformMesh = (m, mat) => mapMesh(m, (p) => apply(mat, p), (n) => norm(applyDir(mat, n)));

// Smooth normals across edges that meet at less than the crease angle; sharper edges stay crisp, like molded plastic.
const smooth = (m, creaseDeg = 38) => {
const cos = Math.cos(creaseDeg * Math.PI / 180), n = m.pos.length / 9, faces = [];
for (let f = 0; f < n; f++) {
const p = (k) => [m.pos[f * 9 + k * 3], m.pos[f * 9 + k * 3 + 1], m.pos[f * 9 + k * 3 + 2]];
const c = cross(sub(p(1), p(0)), sub(p(2), p(0))), l = len(c);
faces.push(l > 1e-12 ? mulS(c, 1 / l) : [0, 1, 0]);
}
const key = (i) => Math.round(m.pos[i] * 1e4) + ',' + Math.round(m.pos[i + 1] * 1e4) + ',' + Math.round(m.pos[i + 2] * 1e4);
const groups = new Map();
for (let v = 0; v < n * 3; v++) { const k = key(v * 3); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(v); }
const out = m.nrm.slice();
for (const list of groups.values()) {
for (const v of list) {
const fn = faces[Math.floor(v / 3)];
let s = [0, 0, 0];
for (const w of list) { const g = faces[Math.floor(w / 3)]; if (dot(fn, g) >= cos) s = add(s, g); }
s = norm(s);
out[v * 3] = s[0]; out[v * 3 + 1] = s[1]; out[v * 3 + 2] = s[2];
}
}
return {pos: m.pos, nrm: out};
};

// ---- Lofted solids ----
// A loft runs a cross-section along a path. Each station gives a centre, a size and optionally its own profile; the
// section's frame follows the path, with `up` steering which way the profile's v axis points.
const loft = (stations, profile, opts = {}) => {
const up = opts.up || [0, 1, 0], m = mesh(), rings = [];
stations.forEach((s, i) => {
const a = stations[Math.max(0, i - 1)].c, b = stations[Math.min(stations.length - 1, i + 1)].c;
const t = norm(sub(b, a));
let x = cross(s.up || up, t);
if (len(x) < 1e-6) x = cross([1, 0, 0], t);
x = norm(x);
const y = cross(t, x), prof = s.profile || profile;
rings.push(prof.map(([u, v]) => add(s.c, add(mulS(x, u * s.w), mulS(y, v * s.h)))));
});
const k = rings[0].length;
// Each face is wound to point away from the inside: from its section's centre, or along the path at the ends.
const facing = (a, b, c, away) => { if (dot(cross(sub(b, a), sub(c, a)), away) < 0) tri(m, a, c, b); else tri(m, a, b, c); };
for (let i = 0; i + 1 < rings.length; i++) {
const mid = lerp(stations[i].c, stations[i + 1].c, 0.5);
for (let j = 0; j < k; j++) {
const a = rings[i][j], b = rings[i][(j + 1) % k], c = rings[i + 1][(j + 1) % k], d = rings[i + 1][j];
const out = sub(lerp(lerp(a, b, 0.5), lerp(c, d, 0.5), 0.5), mid);
facing(a, d, c, out); facing(a, c, b, out);
}
}
// End caps close the solid.
const cap = (ring, away) => {
const c = ring.reduce((s, p) => add(s, mulS(p, 1 / ring.length)), [0, 0, 0]);
for (let j = 0; j < k; j++) facing(c, ring[j], ring[(j + 1) % k], away);
};
const n = stations.length;
cap(rings[0], sub(stations[0].c, stations[1].c)); cap(rings[n - 1], sub(stations[n - 1].c, stations[n - 2].c));
return smooth(m, opts.crease);
};
const circle = (n) => Array.from({length: n}, (_, i) => [Math.cos(i * 2 * Math.PI / n), Math.sin(i * 2 * Math.PI / n)]);
// A tapering tube along a path of points (horns, claws, rods).
const tube = (points, radii, opts = {}) => {
const prof = opts.profile || circle(opts.sides || 12);
const flat = opts.flat || 1;
return loft(points.map((c, i) => ({c, w: radii[i], h: radii[i] * flat, up: opts.ups ? opts.ups[i] : undefined})), prof, {up: opts.up, crease: opts.crease == null ? 60 : opts.crease});
};
// Points along a smooth curve through control points (Catmull-Rom).
const curve = (ctrl, n) => {
const out = [];
for (let i = 0; i < n; i++) {
const t = i / (n - 1) * (ctrl.length - 1), k = Math.min(ctrl.length - 2, Math.floor(t)), u = t - k;
const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[Math.min(ctrl.length - 1, k + 2)];
out.push([0, 1, 2].map((d) => 0.5 * (2 * p1[d] + (-p0[d] + p2[d]) * u + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * u * u + (-p0[d] + 3 * p1[d] - 3 * p2[d] + p3[d]) * u * u * u)));
}
return out;
};

// ---- Shell panels cut from the sphere ----
// Each panel has a field over directions on the sphere, positive inside it; where fields compete the larger wins.
// Seams fall where two panels' fields are equal, so boundaries are smooth curves, not grid steps. Each panel gets an
// outer face, an inner skin THICK further in, and a solid wall along its cut edge.
const icosphere = (level) => {
const t = (1 + Math.sqrt(5)) / 2;
let verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
[3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
for (let l = 0; l < level; l++) {
const mid = new Map(), next = [];
const m = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!mid.has(k)) { mid.set(k, verts.length); verts.push(norm(lerp(verts[a], verts[b], 0.5))); } return mid.get(k); };
for (const [a, b, c] of faces) { const ab = m(a, b), bc = m(b, c), ca = m(c, a); next.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
faces = next;
}
return {verts, faces};
};
const THICK = 0.055;
// fields: {id: (dir) => number}. Returns {id: {outer, inner, walls}} meshes in the closed pose.
const cutShell = (fields, opts = {}) => {
const ids = Object.keys(fields), gap = opts.gap == null ? 0.009 : opts.gap, sphere = icosphere(opts.level || 5);
const val = sphere.verts.map((v) => ids.map((id) => fields[id](v)));
const out = Object.fromEntries(ids.map((id) => [id, {outer: mesh(), inner: mesh(), walls: mesh()}]));
ids.forEach((id, k) => {
// How far a direction is inside this panel: its field less the strongest rival's.
const margin = (vals) => { let best = -Infinity; vals.forEach((x, j) => { if (j !== k && x > best) best = x; }); return vals[k] - best - gap; };
const mv = val.map(margin);
const o = out[id];
for (const f of sphere.faces) {
const s = f.map((i) => mv[i]);
if (s[0] < 0 && s[1] < 0 && s[2] < 0) continue;
// Clip the triangle to margin ≥ 0, interpolating where an edge crosses the seam.
const poly = [], cut = [];
for (let i = 0; i < 3; i++) {
const a = sphere.verts[f[i]], b = sphere.verts[f[(i + 1) % 3]], sa = s[i], sb = s[(i + 1) % 3];
if (sa >= 0) poly.push(a);
if ((sa >= 0) !== (sb >= 0)) {
// Refine the crossing on the true field, so the seam follows the curve rather than the chord.
let lo = 0, hi = 1, inA = sa >= 0;
for (let r = 0; r < 12; r++) { const mdl = (lo + hi) / 2, p = norm(lerp(a, b, mdl)), mm = margin(ids.map((jd) => fields[jd](p))); if ((mm >= 0) === inA) lo = mdl; else hi = mdl; }
const p = norm(lerp(a, b, (lo + hi) / 2));
poly.push(p); cut.push(p);
}
}
for (let i = 1; i + 1 < poly.length; i++) {
const a = poly[0], b = poly[i], c = poly[i + 1];
tri(o.outer, a, b, c, a, b, c);
const r = 1 - THICK, ai = mulS(a, r), bi = mulS(b, r), ci = mulS(c, r);
tri(o.inner, ai, ci, bi, mulS(a, -1), mulS(c, -1), mulS(b, -1));
}
if (cut.length === 2) {
// The wall faces out of the panel, across the seam.
const [p, q] = cut, centre = poly.reduce((acc, x) => add(acc, mulS(x, 1 / poly.length)), [0, 0, 0]);
const mid = norm(lerp(p, q, 0.5));
let n = sub(mid, centre);
n = norm(sub(n, mulS(mid, dot(n, mid))));
const r = 1 - THICK;
tri(o.walls, p, q, mulS(q, r), n, n, n); tri(o.walls, p, mulS(q, r), mulS(p, r), n, n, n);
}
}
});
return out;
};
// Field helpers: half-spaces on the sphere, combined by min (intersection) and max (union).
const plane = (n, d = 0) => { const u = norm(n); return (p) => dot(u, p) - d; };
const all = (...fs) => (p) => Math.min(...fs.map((f) => f(p)));
const any = (...fs) => (p) => Math.max(...fs.map((f) => f(p)));

// ---- Rigs ----
// joints: [{id, parent, pivot, axis, angle, from, to}] — the joint turns by angle over the part [from, to] of the opening.
// A spring release: a fast start that settles without overshoot.
const ease = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const poseRig = (joints, t) => {
const byId = new Map(joints.map((j) => [j.id, j])), mats = new Map();
const of = (id) => {
if (!id) return ident();
if (mats.has(id)) return mats.get(id);
const j = byId.get(id), e = ease((t - (j.from || 0)) / ((j.to == null ? 1 : j.to) - (j.from || 0)));
const m = mmul(of(j.parent), hinge(j.pivot, j.axis, j.angle * e));
mats.set(id, m);
return m;
};
for (const j of joints) of(j.id);
return mats;
};
// Author a part where it sits when open (from reference photos), and fold it into its closed place.
const folded = (m, joints, joint) => transformMesh(m, rigidInverse(poseRig(joints, 1).get(joint)));

const api = {add, sub, mulS, dot, cross, len, norm, lerp, ident, mmul, hinge, apply, applyDir, rigidInverse, mesh, tri, merge,
mapMesh, transformMesh, smooth, loft, circle, tube, curve, icosphere, cutShell, plane, all, any, ease, poseRig, folded, THICK};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.bkMoldKit = api;
})(typeof window === 'undefined' ? globalThis : window);
