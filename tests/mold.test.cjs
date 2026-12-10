// Modelled molds: closed containment, rigid parts, attached hinges and no parts passing through each other.
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../dashboard/mold-kit.js');
const D = require('../dashboard/mold-neo-dragonoid.js');

const parts = D.build();
const STEPS = [0, 0.1, 0.25, 0.5, 0.75, 1];
const at = (t) => K.poseRig(D.joints, t);
const mat = (M, p) => (p.joint ? M.get(p.joint) : K.ident());
const sample = (m, every = 7) => { const out = []; for (let i = 0; i < m.pos.length; i += 3 * every) out.push([m.pos[i], m.pos[i + 1], m.pos[i + 2]]); return out; };
const SHELL = new Set(['shell', 'inside']);
const solids = parts.filter((p) => !SHELL.has(p.material));
const panels = parts.filter((p) => p.material === 'shell');

test('the mold is registered under its normalized name', () => {
assert.equal(D.id, 'neo dragonoid');
assert.ok(parts.length > 20);
assert.ok(new Set(parts.map((p) => p.id)).size === parts.length, 'part names are unique');
});

test('closed, every shell panel lies on the ball and every interior part fits inside the shell', () => {
const M = at(0);
for (const p of panels) for (const q of sample(p.mesh, 3)) assert.ok(Math.abs(K.len(K.apply(mat(M, p), q)) - 1) < 1e-6, p.id + ' on the sphere');
for (const p of solids) {
const worst = Math.max(...sample(p.mesh, 1).map((q) => K.len(K.apply(mat(M, p), q))));
assert.ok(worst < 1 - K.THICK - 0.005, `${p.id} reaches ${worst.toFixed(3)}`);
}
});

test('parts are rigid: their shape never changes while opening', () => {
for (const p of parts) {
const pts = sample(p.mesh, 31).slice(0, 12);
const dist = (t) => { const m = mat(at(t), p), w = pts.map((q) => K.apply(m, q)); return w.flatMap((a, i) => w.slice(i + 1).map((b) => K.len(K.sub(a, b)))); };
const ref = dist(0);
for (const t of STEPS) dist(t).forEach((d, i) => assert.ok(Math.abs(d - ref[i]) < 1e-9, p.id + ' kept its shape'));
}
});

test('child parts stay attached to their parents at every hinge', () => {
for (const j of D.joints.filter((x) => x.parent)) {
for (const t of STEPS) {
const M = at(t), a = K.apply(M.get(j.parent), j.pivot), b = K.apply(M.get(j.id), j.pivot);
assert.ok(K.len(K.sub(a, b)) < 1e-9, `${j.id} hinge stays on ${j.parent}`);
}
}
});

test('closed is the rest pose, and opening runs the same path backward when closing', () => {
for (const m of at(0).values()) m.forEach((v, i) => assert.ok(Math.abs(v - K.ident()[i]) < 1e-12));
const forward = STEPS.map((t) => JSON.stringify([...at(t).values()].map((m) => m.map((v) => +v.toFixed(12)))));
const backward = [...STEPS].reverse().map((t) => JSON.stringify([...at(t).values()].map((m) => m.map((v) => +v.toFixed(12))))).reverse();
assert.deepEqual(forward, backward);
});

// ---- Collisions ----
// Inside a closed mesh: a ray crosses its surface an odd number of times.
const inside = (m, p) => {
const d = [0.5773, 0.5774, 0.5772];
let hits = 0;
for (let i = 0; i < m.length; i += 9) {
const a = [m[i], m[i + 1], m[i + 2]], e1 = K.sub([m[i + 3], m[i + 4], m[i + 5]], a), e2 = K.sub([m[i + 6], m[i + 7], m[i + 8]], a);
const h = K.cross(d, e2), det = K.dot(e1, h);
if (Math.abs(det) < 1e-12) continue;
const s = K.sub(p, a), u = K.dot(s, h) / det;
if (u < 0 || u > 1) continue;
const q = K.cross(s, e1), v = K.dot(d, q) / det;
if (v < 0 || u + v > 1) continue;
if (K.dot(e2, q) / det > 1e-9) hits++;
}
return hits % 2 === 1;
};
const posed = (p, M) => { const m = mat(M, p), o = []; for (let i = 0; i < p.mesh.pos.length; i += 3) o.push(...K.apply(m, [p.mesh.pos[i], p.mesh.pos[i + 1], p.mesh.pos[i + 2]])); return o; };
// Parts on one hinge form one rigid assembly (eyes set into the head, claws into the foot) and may meet by design.
const assembly = (p) => p.joint || 'body';
const linked = (a, b) => { const j = new Map(D.joints.map((x) => [x.id, x])); const up = (id) => { const s = new Set(); for (let x = id; x; x = j.get(x) && j.get(x).parent) s.add(x); return s; };
return up(assembly(a)).has(assembly(b)) && j.get(assembly(a)) && j.get(assembly(a)).parent === assembly(b) || up(assembly(b)).has(assembly(a)) && j.get(assembly(b)) && j.get(assembly(b)).parent === assembly(a); };

test('solid parts on different hinges never pass through each other while opening', () => {
for (const t of STEPS) {
const M = at(t);
const meshes = new Map(solids.map((p) => [p, posed(p, M)]));
for (const a of solids) {
for (const b of solids) {
if (a === b || assembly(a) === assembly(b) || linked(a, b)) continue;
const pts = sample({pos: meshes.get(a)}, 5);
const hits = pts.filter((q) => inside(meshes.get(b), q)).length;
assert.equal(hits, 0, `${a.id} inside ${b.id} at ${t}`);
}
}
}
});

test('no solid part passes through a shell panel while opening', () => {
const labels = Object.keys(D.fields);
// The panel a direction lies on, or none inside a seam gap (where no panel has any material).
const labelOf = (dir) => {
const vals = labels.map((id) => D.fields[id](dir)), order = vals.map((v, i) => i).sort((a, b) => vals[b] - vals[a]);
return vals[order[0]] - vals[order[1]] >= 0.009 ? labels[order[0]] : null;
};
for (const t of STEPS) {
const M = at(t);
for (const s of solids) {
const pts = sample({pos: posed(s, M)}, 3);
for (const panel of panels) {
// Joints attach a part to the inside of its own panel (feet under their leg panels).
if (s.joint && s.joint === panel.joint) continue;
const inv = K.rigidInverse(mat(M, panel));
for (const q of pts) {
const local = K.apply(inv, q), r = K.len(local);
if (r > 1 - K.THICK && r < 1 && labelOf(K.norm(local)) === panel.id) assert.fail(`${s.id} passes through ${panel.id} at ${t}`);
}
}
}
}
});

test('other molds are untouched: only modelled molds are in the registry', () => {
const registry = globalThis.bkMolds;
assert.deepEqual(Object.keys(registry), ['neo dragonoid']);
});
