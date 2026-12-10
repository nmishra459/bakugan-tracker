// Brawl contacts: the shapes of closed and opened Bakugan, and how two of them touch.
// Pure functions over plain body objects, so they run in Node tests as well as in the page.
// Lengths are table units. A closed ball has radius R = 0.68 units (17 mm, so one unit is 25 mm).
(function (root) {
const R = 0.68;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Rolling without slipping: a displacement (dx, dz) turns the ball by |d| / R about the horizontal axis
// perpendicular to it. Quaternions are [x, y, z, w].
const rollBy = (q, dx, dz) => {
const len = Math.hypot(dx, dz);
if (len < 1e-9) return q;
const half = len / R / 2, s = Math.sin(half);
const x = dz / len * s, z = -dx / len * s, w = Math.cos(half);
const [i, j, k, l] = q;
return [w * i + x * l - z * j, w * j + z * i - x * k, w * k + z * l + x * j, w * l - x * i - z * k];
};

// The magnet sits at the local south pole (local -Y). Its world direction, as a unit vector.
const magnetDir = (q) => {
const [x, y, z, w] = q;
return [-(2 * (x * y - z * w)), -(1 - 2 * (x * x + z * z)), -(2 * (y * z + x * w))];
};

// Heading of a ball about the vertical axis (the twist part of its rotation). A latched Bakugan stands up
// keeping this heading, so opening never turns it toward the opponent.
const headingOf = (q) => 2 * Math.atan2(q[1], q[3]);

// World-from-local rotation as a column-major 3×3 matrix. While rolling this is the rolling orientation.
// Once the magnet latches the ball rights itself onto its base at its own heading, over the first moments of
// opening, and from then on follows its heading (spin) and any tipping from impacts.
const orientation = (b, out = new Array(9)) => {
const half = b.yaw / 2, a = b.tipX / 2, d = b.tipZ / 2;
const cy = Math.cos(half), sy = Math.sin(half), cx = Math.cos(a), sx = Math.sin(a), cz = Math.cos(d), sz = Math.sin(d);
const t0 = cy * sx * cz + sy * cx * sz, t1 = sy * cx * cz - cy * sx * sz, t2 = cy * cx * sz - sy * sx * cz;
const t3 = cy * cx * cz + sy * sx * sz;
const q = b.quat || [0, 0, 0, 1];
const f = b.target ? Math.min(1, b.open * 1.6) : 0;
const sign = q[0] * t0 + q[1] * t1 + q[2] * t2 + q[3] * t3 < 0 ? -1 : 1;
let x = q[0] * (1 - f) + t0 * sign * f, y = q[1] * (1 - f) + t1 * sign * f;
let z = q[2] * (1 - f) + t2 * sign * f, w = q[3] * (1 - f) + t3 * sign * f;
const len = Math.hypot(x, y, z, w) || 1;
x /= len; y /= len; z /= len; w /= len;
out[0] = 1 - 2 * (y * y + z * z); out[1] = 2 * (x * y + z * w); out[2] = 2 * (x * z - y * w);
out[3] = 2 * (x * y - z * w); out[4] = 1 - 2 * (x * x + z * z); out[5] = 2 * (y * z + x * w);
out[6] = 2 * (x * z + y * w); out[7] = 2 * (y * z - x * w); out[8] = 1 - 2 * (x * x + y * y);
return out;
};

const transform = (m, p, out = new Array(3)) => {
const x = p[0], y = p[1], z = p[2];
out[0] = m[0] * x + m[3] * y + m[6] * z;
out[1] = m[1] * x + m[4] * y + m[7] * z;
out[2] = m[2] * x + m[5] * y + m[8] * z;
return out;
};

// A point sampled on a shell panel, at opening progress q, in the ball's local frame. It follows the same
// hinge path as the renderer's shader: a flap about the hinge axis, then a swing and a push in the panel plane.
// Odd panel ids are the mirrored back half of the shell.
const localPoint = (p, q, out = new Array(3)) => {
if (!p.hinge) {
for (let i = 0; i < 3; i++) out[i] = p.closed[i] * (1 - q) + p.open[i] * q;
return out;
}
const A = p.hinge.a, B = p.hinge.b, sg = p.id % 2 ? -1 : 1;
let x = p.closed[0] / R - A[0], y = p.closed[1] / R - A[1], z = p.closed[2] / R * sg - A[2];
const f = Math.hypot(B[0], B[1]);
if (f > 1e-4) {
const ax = B[0] / f, ay = B[1] / f, t = -p.hinge.flap * q * f, c = Math.cos(t), s = Math.sin(t), d = ax * x + ay * y;
const nx = x * c + ay * z * s + ax * d * (1 - c), ny = y * c - ax * z * s + ay * d * (1 - c);
z = z * c + (ax * y - ay * x) * s; x = nx; y = ny;
}
const c = Math.cos(A[3] * q), s = Math.sin(A[3] * q);
out[0] = (x * c - y * s + A[0] + B[2] * q) * R;
out[1] = (x * s + y * c + A[1] + B[3] * q) * R;
out[2] = (z + A[2]) * R * sg;
return out;
};

const panelAmount = (b, id) => {
const h = b.panels && b.panels[id];
return h ? h.q : b.open;
};

// A body's collision shape: a core sphere plus, once it opens, a few surface spheres per panel.
// The result is written into a buffer kept on the body, so the 120 Hz loop allocates nothing.
const lp = new Array(3), wp = new Array(3);
const spheres = (b) => {
const lobes = b.profile && b.profile.lobes, n = 1 + (lobes ? lobes.length : 0);
let s = b._sph;
if (!s || s.cap < n) {
s = b._sph = {cap: n, n: 0, x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n),
r: new Float64Array(n), id: new Int32Array(n), bound: 0, m: new Array(9)};
}
s.x[0] = b.x; s.y[0] = b.y; s.z[0] = b.z; s.r[0] = b.open > 0.05 ? 0.6 : R; s.id[0] = -1; s.n = 1;
s.bound = s.r[0];
if (!lobes || b.open < 0.08) return s;
const m = orientation(b, s.m);
for (const p of lobes) {
const q = panelAmount(b, p.id);
transform(m, localPoint(p, q, lp), wp);
const k = s.n++, r = p.r * clamp(q, 0, 1);
s.x[k] = b.x + wp[0]; s.y[k] = b.y + wp[1]; s.z[k] = b.z + wp[2]; s.r[k] = r; s.id[k] = p.id;
s.bound = Math.max(s.bound, Math.hypot(wp[0], wp[1], wp[2]) + r);
}
return s;
};

// Closed or partly opened outline in the table plane, from the mold's radial reach (used when a mold has
// no per-panel samples).
const radius = (b) => R * (1 + 0.23 * b.open);
const support = (b, nx, nz) => {
if (!b.profile || !b.profile.radial || b.open <= 0) return [nx * radius(b), nz * radius(b)];
const c = Math.cos(b.yaw), s = Math.sin(b.yaw), lx = c * nx - s * nz, lz = s * nx + c * nz;
const k = ((Math.round(Math.atan2(lz, lx) * 32 / Math.PI) % 64) + 64) % 64;
const p = b.profile.radial[k] || [lx * R, lz * R];
const x = lx * R * (1 - b.open) + p[0] * b.open, z = lz * R * (1 - b.open) + p[1] * b.open;
return [c * x + s * z, -s * x + c * z];
};

// Deepest overlap between two compound shapes, resolved in the table plane. Bounding spheres reject distant
// pairs before any sphere-by-sphere test.
const panelContact = (a, b, sa = spheres(a), sb = spheres(b)) => {
const cx = b.x - a.x, cy = b.y - a.y, cz = b.z - a.z;
if (cx * cx + cy * cy + cz * cz >= (sa.bound + sb.bound) ** 2) return null;
let best = null;
for (let i = 0; i < sa.n; i++) {
const ax = sa.x[i], ay = sa.y[i], az = sa.z[i], ar = sa.r[i];
if (ar < 1e-4) continue;
const ex = b.x - ax, ey = b.y - ay, ez = b.z - az;
if (ex * ex + ey * ey + ez * ez >= (ar + sb.bound) ** 2) continue;
for (let j = 0; j < sb.n; j++) {
const br = sb.r[j];
if (br < 1e-4) continue;
const dx = sb.x[j] - ax, dy = sb.y[j] - ay, dz = sb.z[j] - az, r = ar + br, d2 = dx * dx + dy * dy + dz * dz;
if (d2 >= r * r) continue;
const d = Math.sqrt(d2), h = Math.hypot(dx, dz);
if (h < 1e-6) continue;
const pen = (r - d) * h / Math.max(d, 1e-6);
if (best && best.pen >= pen) continue;
const nx = dx / h, nz = dz / h;
best = {nx, nz, pen, pa: [ax - a.x + nx * ar, az - a.z + nz * ar], pb: [sb.x[j] - b.x - nx * br, sb.z[j] - b.z - nz * br],
height: (ay + sb.y[j]) / 2, ids: [sa.id[i], sb.id[j]]};
}
}
return best;
};

// An impact on an open panel pushes it along its own hinge path: negative pushes it closed, positive further open.
const kickPanel = (b, id, fx, fz) => {
const h = b.panels && b.panels[id];
if (!h || !b.profile || !b.profile.lobes) return;
const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
let dx = 0, dz = 0, n = 0;
for (const p of b.profile.lobes) {
if (p.id !== id) continue;
const lo = localPoint(p, h.q - 0.005, [0, 0, 0]), hi = localPoint(p, h.q + 0.005, [0, 0, 0]);
const x = (hi[0] - lo[0]) * 100, z = (hi[2] - lo[2]) * 100;
dx += c * x + s * z; dz += -s * x + c * z; n++;
}
if (!n) return;
const impulse = (fx * dx + fz * dz) / n / Math.max(0.035, h.inertia);
h.v = clamp(h.v + impulse, -22, 22);
};

// A panel pressing into something it cannot move stops, and gives back the extra overlap (a panel tip moves about
// R per unit of opening).
const blockPanel = (b, id, growth) => {
const h = b.panels && b.panels[id];
if (!h) return;
if (h.v > 0) h.v = 0;
h.q = Math.max(0, h.q - growth / 2 / R);
};

// Spring-loaded panels: each swings to fully open (or closed) on its own spring, critically damped-ish, with
// hard stops at its hinge limits.
const OPEN_LIMIT = 1.12;
const advancePanels = (b, dt) => {
const target = b.target ? 1 : 0;
for (const id in b.panels) {
const h = b.panels[id];
const k = clamp(15 / h.inertia, 95, 340), damping = 2 * Math.sqrt(k) * 0.66;
h.v += (k * (target - h.q) - damping * h.v) * dt;
h.q += h.v * dt;
if (h.q < 0) { h.q = 0; h.v = Math.max(0, h.v) * 0.25; }
if (h.q > OPEN_LIMIT) { h.q = OPEN_LIMIT; h.v = Math.min(0, h.v) * 0.25; }
if (Math.abs(target - h.q) < 0.001 && Math.abs(h.v) < 0.015) { h.q = target; h.v = 0; }
}
};

// Panels of one Bakugan must not pass through each other when impacts deflect them by different amounts.
// Only overlap beyond what the fully opened design already has is corrected (the sample spheres are an
// approximation, so designed overlap is allowed). Pairs that can never matter are dropped once per mold.
const pairsOf = (profile) => {
if (profile._pairs) return profile._pairs;
const lobes = profile.lobes, pairs = [], refs = [], a = [0, 0, 0], c = [0, 0, 0];
for (let i = 0; i < lobes.length; i++) {
for (let j = i + 1; j < lobes.length; j++) {
if (lobes[i].id === lobes[j].id) continue;
localPoint(lobes[i], 1, a); localPoint(lobes[j], 1, c);
const ref = Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), r = lobes[i].r + lobes[j].r;
if (Math.min(r, ref) - 0.025 <= 0) continue;
pairs.push(i, j); refs.push(ref);
}
}
profile._refs = Float64Array.from(refs);
return (profile._pairs = Int32Array.from(pairs));
};
const constrainPanels = (b) => {
if (!b.target || !b.profile || !b.profile.lobes || Object.keys(b.panels).length < 2) return 0;
const lobes = b.profile.lobes, pairs = pairsOf(b.profile);
const at = b._lp && b._lp.length === lobes.length * 3 ? b._lp : (b._lp = new Float64Array(lobes.length * 3));
// Positions are taken from the start of this pass, as each correction is small.
const fresh = b._fresh && b._fresh.length === lobes.length ? b._fresh.fill(0) : (b._fresh = new Uint8Array(lobes.length));
const point = (i) => {
if (!fresh[i]) { localPoint(lobes[i], panelAmount(b, lobes[i].id), lp); at[i * 3] = lp[0]; at[i * 3 + 1] = lp[1]; at[i * 3 + 2] = lp[2]; fresh[i] = 1; }
return i * 3;
};
let count = 0;
for (let k = 0; k < pairs.length; k += 2) {
const i = pairs[k], j = pairs[k + 1], ha = b.panels[lobes[i].id], hb = b.panels[lobes[j].id];
if (!ha || !hb || Math.abs(ha.q - hb.q) < 0.025) continue;
const pi = point(i), pj = point(j);
const dist = Math.hypot(at[pi] - at[pj], at[pi + 1] - at[pj + 1], at[pi + 2] - at[pj + 2]);
let ref = b.profile._refs[k / 2];
if (b.open < 1) { localPoint(lobes[i], b.open, lp); localPoint(lobes[j], b.open, wp); ref = Math.hypot(lp[0] - wp[0], lp[1] - wp[1], lp[2] - wp[2]); }
const excess = Math.min(lobes[i].r + lobes[j].r, ref) - dist - 0.025;
if (excess <= 0) continue;
const wa = 1 / ha.inertia, wb = 1 / hb.inertia, delta = clamp((hb.q - ha.q) * 0.18, -0.045, 0.045);
ha.q = clamp(ha.q + delta * wa / (wa + wb), 0, OPEN_LIMIT);
hb.q = clamp(hb.q - delta * wb / (wa + wb), 0, OPEN_LIMIT);
const rel = hb.v - ha.v;
ha.v += rel * 0.2 * wa / (wa + wb); hb.v -= rel * 0.2 * wb / (wa + wb);
count++;
}
return count;
};

const cross = (x, z, nx, nz) => x * nz - z * nx;
const yawInertia = (b) => 0.4 * b.mass * R * R * (1 - b.open) + (b.profile && b.profile.yawInertia || 0.64 * b.mass * R * R) * b.open;

// The magnet's hold, as the impulse it resists at base height. Higher contacts lever the base off sooner.
const HOLD = 9, RESTITUTION = 0.42, FRICTION = 0.28;

// Resolve one contact between two bodies. Returns true when they touch with a fresh impact (or overlap while
// both are held), and records the impact on each body for the simulation's diagnostics.
const collide = (a, b, sa, sb, cardTop = 0.038) => {
const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
const reach = (sa ? sa.bound : R * 1.9) + (sb ? sb.bound : R * 1.9);
if (d > Math.max(3.2, reach)) { a.contact = b.contact = false; a._pen = b._pen = 0; return false; }
let nx = d > 1e-8 ? dx / d : 1, nz = d > 1e-8 ? dz / d : 0;
let pa = support(a, nx, nz), pb = support(b, -nx, -nz);
let pen = (pa[0] - pb[0]) * nx + (pa[1] - pb[1]) * nz - d, height = (a.y + b.y) / 2, ids = [-1, -1];
const lobed = (a.open > 0.08 && a.profile && a.profile.lobes) || (b.open > 0.08 && b.profile && b.profile.lobes);
if (lobed) {
const hit = panelContact(a, b, sa || spheres(a), sb || spheres(b));
if (!hit) { a.contact = b.contact = false; a._pen = b._pen = 0; return false; }
({nx, nz, pa, pb, pen, height} = hit);
ids = hit.ids;
a.lastPanel = ids[0]; b.lastPanel = ids[1];
}
if (pen <= 0) { a.contact = b.contact = false; a._pen = b._pen = 0; return false; }
const touching = a.contact && b.contact;
const approach = Math.max(0, -((b.vx - a.vx) * nx + (b.vz - a.vz) * nz));
// Would this impact pull a latched magnet off the card? The impulse against a held body is that of the free
// one bouncing off it; contact height above the card adds leverage about the base.
const incoming = a.anchored ? b.mass : b.anchored ? a.mass : Math.min(a.mass, b.mass);
const load = (1 + RESTITUTION) * approach * incoming * (1 + Math.max(0, height - cardTop) / R);
a.impact = b.impact = load;
for (const q of [a, b]) if (q.anchored && !(a.anchored && b.anchored) && load > HOLD) { q.anchored = false; q.detached = true; }
const ia = a.anchored ? 0 : 1 / a.mass, ib = b.anchored ? 0 : 1 / b.mass, sum = ia + ib;
const ra = cross(pa[0], pa[1], nx, nz), rb = cross(pb[0], pb[1], nx, nz);
const Ia = yawInertia(a), Ib = yawInertia(b), aa = a.anchored ? 0 : 1 / Ia, ab = b.anchored ? 0 : 1 / Ib;
if (sum === 0) {
// Both held: opening armor meets armor. The first touch knocks the panels back; after that a panel pressing on
// the other Bakugan simply stops, so a resting contact cannot keep pumping energy into the springs.
const growth = pen - (a._pen || 0);
a._pen = b._pen = pen;
a.contact = b.contact = true;
if (!touching) { kickPanel(a, ids[0], -nx * pen * 2, -nz * pen * 2); kickPanel(b, ids[1], nx * pen * 2, nz * pen * 2); }
else if (growth > 1e-4) { blockPanel(a, ids[0], growth); blockPanel(b, ids[1], growth); }
return !touching;
}
// Separate the overlap in proportion to how freely each body moves (a little slop avoids jitter).
const fix = Math.max(0, pen - 0.002) * 0.9;
a.x -= nx * fix * ia / sum; a.z -= nz * fix * ia / sum;
b.x += nx * fix * ib / sum; b.z += nz * fix * ib / sum;
a._pen = b._pen = pen;
a.contact = b.contact = true;
const v = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz - b.omega * rb + a.omega * ra;
if (v >= 0) return false;
const j = -(1 + RESTITUTION) * v / (sum + ra * ra * aa + rb * rb * ab);
a.vx -= j * nx * ia; a.vz -= j * nz * ia; b.vx += j * nx * ib; b.vz += j * nz * ib;
if (!a.anchored) a.omega += j * ra / Ia;
if (!b.anchored) b.omega -= j * rb / Ib;
// Coulomb-limited friction along the contact, with the same lever arms.
const tx = -nz, tz = nx, ta = cross(pa[0], pa[1], tx, tz), tb = cross(pb[0], pb[1], tx, tz);
const slip = (b.vx - a.vx) * tx + (b.vz - a.vz) * tz - b.omega * tb + a.omega * ta;
const jt = clamp(-slip / (sum + ta * ta * aa + tb * tb * ab), -FRICTION * j, FRICTION * j);
a.vx -= jt * tx * ia; a.vz -= jt * tz * ia; b.vx += jt * tx * ib; b.vz += jt * tz * ib;
if (!a.anchored) a.omega += jt * ta / Ia;
if (!b.anchored) b.omega -= jt * tb / Ib;
kickPanel(a, ids[0], -j * nx - jt * tx, -j * nz - jt * tz);
kickPanel(b, ids[1], j * nx + jt * tx, j * nz + jt * tz);
// A blow above the centre of an opened, free Bakugan tips it over.
for (const [q, dir] of [[a, -1], [b, 1]]) {
if (q.open > 0.15 && !q.anchored) {
const lever = clamp(height - q.y + 0.25, 0.05, 0.8), kick = dir * j * lever / yawInertia(q) * 0.65;
q.tipVX += nz * kick; q.tipVZ -= nx * kick;
}
}
return true;
};

const api = {R, HOLD, OPEN_LIMIT, rollBy, magnetDir, headingOf, orientation, transform, localPoint, spheres, radius, support,
panelContact, kickPanel, blockPanel, advancePanels, constrainPanels, collide, yawInertia};
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.bkBrawlContact = api;
})(typeof window === 'undefined' ? globalThis : window);
