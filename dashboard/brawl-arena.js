// Brawl arena renderer: the tabletop, the Gate Card and two procedural Bakugan in one WebGL canvas.
// Models come from the card view's pieces, textures and shaders (window.bk3dKit), so a Bakugan looks and opens
// here exactly as it does on its card. Collision shapes are sampled from the same panel transforms.
(function () {
const K = window.bk3dKit, P = window.bkBrawlPhysics;
if (!K || !P) return;
const {VS, FS, MAXP, LAB, FLAP, onBall, sphere, shellOf, innerOf, wallsOf, piecesOf, artOf, seamless, sized, load,
raster, finishOf, opticsOf, rgb, glowOf, persp, mul} = K;
const R = P.R;

// ---- Collision shape of a mold -------------------------------------------------------------------------------
// Surface points are sampled from the seam map on a coarse grid and carried along each panel's hinge path to
// fully open. They give the opened reach in every direction, a few spheres per panel for contacts, and relative
// (estimated, not measured) mass and inertia.
const hingeOf = (pcs, k) => ({a: Array.from(pcs.A.slice(k * 4, k * 4 + 4)), b: Array.from(pcs.B.slice(k * 4, k * 4 + 4)), flap: FLAP});
const openPoint = (pcs, k, p, sign) => {
const o = k * 4, A = pcs.A, B = pcs.B, fl = Math.hypot(B[o], B[o + 1]);
let X = p[0] - A[o], Y = p[1] - A[o + 1], Z = p[2] - A[o + 2];
if (fl > 1e-4) {
const ax = B[o] / fl, ay = B[o + 1] / fl, t = -FLAP * fl, c = Math.cos(t), s = Math.sin(t), d = ax * X + ay * Y;
const nx = X * c + ay * Z * s + ax * d * (1 - c), ny = Y * c - ax * Z * s + ay * d * (1 - c);
Z = Z * c + (ax * Y - ay * X) * s; X = nx; Y = ny;
}
const c = Math.cos(A[o + 3]), s = Math.sin(A[o + 3]), rx = X * c - Y * s, ry = Y * c + X * s;
return [(rx + A[o] + B[o + 2]) * R, (ry + A[o + 1] + B[o + 3]) * R, (Z + A[o + 2]) * sign * R];
};
const profileOf = (pcs, r) => {
const points = [], panels = new Map(), seen = new Set();
for (let y = 4; y < LAB; y += 9) {
for (let x = 4; x < LAB; x += 9) {
const sx = (x + 0.5) * 102 / LAB - 1, sy = (y + 0.5) * 102 / LAB - 1;
if (Math.hypot(sx - 50, sy - 50) > 47) continue;
const k = pcs.lab[y * LAB + x], p = onBall(sx, sy);
for (const sign of [-1, 1]) {
const o = openPoint(pcs, k, p, sign);
const key = [k, sign, ...o.map((v) => Math.round(v * 28))].join(',');
if (seen.has(key)) continue;
seen.add(key);
points.push(o);
const id = k * 2 + (sign < 0 ? 1 : 0);
if (!panels.has(id)) panels.set(id, []);
panels.get(id).push({closed: [p[0] * R, p[1] * R, p[2] * sign * R], open: o});
}
}
}
// Farthest reach in 64 directions around the vertical, for molds drawn without per-panel samples.
const radial = Array.from({length: 64}, (_, i) => {
const c = Math.cos(i * Math.PI / 32), s = Math.sin(i * Math.PI / 32);
let best = [0.6 * c, 0.6 * s], reach = 0.6;
for (const [x, , z] of points) { const h = x * c + z * s; if (h > reach) { reach = h; best = [x, z]; } }
return best;
});
// Up to six well-spread spheres per panel, sized to cover the panel's samples.
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const lobes = [];
for (const [id, samples] of panels) {
const chosen = [samples[Math.floor(samples.length / 2)]];
while (chosen.length < Math.min(6, samples.length)) {
let far = null, gap = 0;
for (const s of samples) { const d = Math.min(...chosen.map((c) => dist(s.open, c.open))); if (d > gap) { gap = d; far = s; } }
if (!far || gap < 0.16) break;
chosen.push(far);
}
const cover = Math.max(...samples.map((s) => Math.min(...chosen.map((c) => dist(s.open, c.open)))));
for (const p of chosen) lobes.push({id, closed: p.closed, open: p.open, r: Math.max(0.105, Math.min(0.19, cover)), hinge: hingeOf(pcs, Math.floor(id / 2))});
}
const hinges = Array.from(panels, ([id, samples]) => {
const k = Math.floor(id / 2) * 4;
const travel = Math.max(Math.abs(pcs.A[k + 3]), FLAP * Math.hypot(pcs.B[k], pcs.B[k + 1]), Math.hypot(pcs.B[k + 2], pcs.B[k + 3]));
return {id, movable: travel > 0.02, inertia: 0.035 + samples.length * 0.00018, travel};
});
// Relative estimates only: no weights have been measured. Molds whose pieces spread wider carry more plastic.
const spread = points.reduce((sum, p) => sum + Math.hypot(...p), 0) / Math.max(1, points.length);
const mass = Math.max(0.85, Math.min(1.2, 0.92 + spread * 0.12));
const yawInertia = Math.max(0.14, Math.min(0.48, mass * points.reduce((sum, p) => sum + p[0] * p[0] + p[2] * p[2], 0) / Math.max(1, points.length) * 0.65));
return {radial, lobes, hinges, mass, yawInertia, ground: Math.max(0.68, ...points.map((p) => -p[1]))};
};

// ---- Shaders --------------------------------------------------------------------------------------------------
// The card view opens every panel together; here each panel pair has its own progress, front and back.
const BALL_VS = VS
.replace('varying vec3 vO,vW,vR0,vR1,vR2;varying float vK;', 'uniform vec2 uPanel[' + MAXP + '];\nvarying vec3 vO,vW,vR0,vR1,vR2;varying float vK;')
.replaceAll('int i=int(k+.5);vec4 A=uA[i],B=uB[i];', 'int i=int(k+.5);vec4 A=uA[i],B=uB[i];float op=sg>0.?uPanel[i].x:uPanel[i].y;')
.replaceAll('uFlap*uOpen*fl', 'uFlap*op*fl').replaceAll('A.w*uOpen', 'A.w*op').replaceAll('B.zw*uOpen', 'B.zw*op');
// Table, card, shadows and guides: positions with a colour each.
const FLAT_VS = 'attribute vec3 a;attribute vec4 c;uniform mat4 vp;varying vec4 vc;void main(){vc=c;gl_Position=vp*vec4(a,1.);}';
const FLAT_FS = 'precision mediump float;varying vec4 vc;void main(){gl_FragColor=vc;}';
const BALL_UNIFORMS = ['uPanel[0]', 'uPos', 'uVP', 'uM', 'uOpen', 'uFlap', 'uCore', 'uA', 'uB', 'uArt', 'uH', 'uL', 'uCam', 'uIn', 'uSpec',
'uShin', 'uMetal', 'uClear', 'uLab', 'uCoreA', 'uGlow', 'uZoom', 'uThru', 'uAbsorb', 'uHaze'];

// ---- Camera ---------------------------------------------------------------------------------------------------
const FOV = 0.72, ELEVATION = 0.92;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const crossV = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const basisOf = (eye, target) => {
const z = unit(sub(eye, target)), x = unit(crossV([0, 1, 0], z)), y = crossV(z, x);
return {x, y, z};
};
const viewOf = (eye, {x, y, z}) => {
const d = (v) => v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2];
return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x), -d(y), -d(z), 1]);
};
const eyeOf = (target, distance, orbit) => [
target[0] + Math.sin(orbit) * Math.cos(ELEVATION) * distance,
target[1] + Math.sin(ELEVATION) * distance,
target[2] + Math.cos(orbit) * Math.cos(ELEVATION) * distance
];
// Closest distance at which the whole box (a patch of table and the height of a standing Bakugan) fits the view.
const fit = (box, aspect, orbit) => {
const target = [(box.x0 + box.x1) / 2, 0.35, (box.z0 + box.z1) / 2], t = Math.tan(FOV / 2);
const corners = [];
for (const x of [box.x0, box.x1]) for (const z of [box.z0, box.z1]) for (const y of [0, 1.5]) corners.push([x, y, z]);
const fits = (distance) => {
const eye = eyeOf(target, distance, orbit), B = basisOf(eye, target);
return corners.every((c) => {
const v = sub(c, eye), depth = -(v[0] * B.z[0] + v[1] * B.z[1] + v[2] * B.z[2]);
if (depth < 0.5) return false;
const px = (v[0] * B.x[0] + v[1] * B.x[1] + v[2] * B.x[2]) / (depth * t * aspect);
const py = (v[0] * B.y[0] + v[1] * B.y[1] + v[2] * B.y[2]) / (depth * t);
return Math.abs(px) <= 0.96 && Math.abs(py) <= 0.94;
});
};
let lo = 2, hi = 80;
for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
return {target, distance: hi};
};

const GL_TYPES = ['Shader', 'Program', 'Buffer', 'Texture'];

window.bkBrawlArena = {fit, profileOf, create(canvas) {
const ctx = canvas.getContext('webgl', {alpha: false, antialias: true});
if (!ctx) throw Error('WebGL unavailable');
const owned = new Set();
const track = (type, obj) => { owned.add(obj); obj.__type = type; return obj; };
const free = (obj) => { if (obj && owned.delete(obj)) ctx['delete' + obj.__type](obj); };
const stats = {builds: 0, get live() { return owned.size; }};
let disposed = false;

const shader = (type, src) => {
const s = track('Shader', ctx.createShader(type));
ctx.shaderSource(s, src); ctx.compileShader(s);
if (!ctx.getShaderParameter(s, ctx.COMPILE_STATUS)) throw Error(ctx.getShaderInfoLog(s));
return s;
};
const program = (v, f) => {
const p = track('Program', ctx.createProgram());
ctx.attachShader(p, shader(ctx.VERTEX_SHADER, v)); ctx.attachShader(p, shader(ctx.FRAGMENT_SHADER, f)); ctx.linkProgram(p);
if (!ctx.getProgramParameter(p, ctx.LINK_STATUS)) throw Error(ctx.getProgramInfoLog(p));
return p;
};
let ball;
try { ball = program(BALL_VS, FS); } catch (_) { ball = program(VS, FS); }
const u = {};
for (const k of BALL_UNIFORMS) u[k] = ctx.getUniformLocation(ball, k);
const aP = ctx.getAttribLocation(ball, 'aP');
const flat = program(FLAT_VS, FLAT_FS);
const fa = ctx.getAttribLocation(flat, 'a'), fc = ctx.getAttribLocation(flat, 'c'), fvp = ctx.getUniformLocation(flat, 'vp');

const staticBuffer = (data, stride) => {
const b = track('Buffer', ctx.createBuffer());
ctx.bindBuffer(ctx.ARRAY_BUFFER, b); ctx.bufferData(ctx.ARRAY_BUFFER, data, ctx.STATIC_DRAW);
return {b, n: data.length / stride};
};
const texture = (src, fmt, mip) => {
const t = track('Texture', ctx.createTexture());
ctx.bindTexture(ctx.TEXTURE_2D, t); ctx.pixelStorei(ctx.UNPACK_ALIGNMENT, 1);
if (src.data) ctx.texImage2D(ctx.TEXTURE_2D, 0, fmt, src.n, src.n, 0, fmt, ctx.UNSIGNED_BYTE, src.data);
else ctx.texImage2D(ctx.TEXTURE_2D, 0, fmt, fmt, ctx.UNSIGNED_BYTE, src);
if (mip) ctx.generateMipmap(ctx.TEXTURE_2D);
ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, mip ? ctx.LINEAR_MIPMAP_LINEAR : ctx.NEAREST);
ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, mip ? ctx.LINEAR : ctx.NEAREST);
ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, ctx.CLAMP_TO_EDGE); ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, ctx.CLAMP_TO_EDGE);
return t;
};
const core = staticBuffer(sphere(32, 64, () => [0]), 4);

// ---- Models: built once per Bakugan and kept for the next battle (the six most recent) ----
const models = new Map(), building = new Map(), KEEP = 6;
const drop = (m) => { for (const o of [m.shell.b, m.inner.b, m.walls.b, ...m.tex]) free(o); };
const build = (r) => {
if (models.has(r.id)) { const m = models.get(r.id); models.delete(r.id); models.set(r.id, m); return Promise.resolve(m); }
if (building.has(r.id)) return building.get(r.id);
const job = (async () => {
const parts = window.bkArmorParts(r, 'bk3'), n = 1024, hn = 512;
const [art, lines, pcs] = await Promise.all([load(sized(artOf(r), n)), load(sized(seamless(parts.lines), hn)), piecesOf(r, parts)]);
if (disposed) return null;
const mesh = shellOf(pcs.lab);
const m = {r, pcs, profile: profileOf(pcs, r), shell: staticBuffer(mesh, 4), inner: staticBuffer(innerOf(mesh), 4),
walls: staticBuffer(wallsOf(pcs.lab), 4),
tex: [texture(raster(art, n), ctx.RGBA, true), texture(raster(lines, hn, hn / 340), ctx.LUMINANCE, true), texture({n: LAB, data: pcs.lab}, ctx.LUMINANCE, false)],
fin: finishOf(r), opt: opticsOf(r), clear: window.bkBallArt.clear(r), inside: rgb(parts.inside), glow: rgb(glowOf(r))};
stats.builds++;
models.set(r.id, m);
return m;
})().finally(() => building.delete(r.id));
building.set(r.id, job);
return job;
};
let fighters = [];
const setFighters = async (rows) => {
const built = await Promise.all(rows.map(build));
if (disposed || built.some((m) => !m)) return null;
fighters = built;
// Keep the fighters and the most recently used others; release the rest from the GPU.
for (const [id, m] of models) {
if (models.size <= KEEP) break;
if (!fighters.includes(m)) { drop(m); models.delete(id); }
}
return fighters.map((m) => m.profile);
};

// ---- Static scene: built once per layout and theme into one buffer ----
let scene = null, sceneKey = '';
const colours = () => {
const cs = getComputedStyle(canvas), get = (k, d) => rgb((cs.getPropertyValue(k) || d).trim() || d);
return {table: get('--bw-table', '#20262d'), line: get('--bw-line', '#2b323b'), rim: get('--bw-rim', '#151a1f'),
card: get('--bw-card', '#c8b88a'), face: get('--bw-card-face', '#1b2129'), ink: get('--bw-card-ink', '#c8b88a'), clear: get('--bw-clear', '#151a1f')};
};
let palette = colours();
const quad = (out, x, z, w, h, y, col) => {
const x0 = x - w / 2, x1 = x + w / 2, z0 = z - h / 2, z1 = z + h / 2, c = [col[0], col[1], col[2], col[3] == null ? 1 : col[3]];
for (const [px, pz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]]) out.push(px, y, pz, ...c);
};
const ring = (out, x, z, r0, r1, y, col, seg = 48) => {
for (let j = 0; j < seg; j++) {
const a = j * 2 * Math.PI / seg, b = (j + 1) * 2 * Math.PI / seg, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
for (const [c, s, r] of [[ca, sa, r1], [cb, sb, r1], [cb, sb, r0], [ca, sa, r1], [cb, sb, r0], [ca, sa, r0]]) out.push(x + c * r, y, z + s * r, ...col, 1);
}
};
// A Gate Card: a printed frame and a hexagonal emblem on a dark face, lying slightly proud of the table.
const card = (out, c) => {
const top = P.CARD_TOP, w = c.hx * 2, h = c.hz * 2, pal = palette;
const frame = (inset, t, col) => {
const fw = w - inset * 2, fh = h - inset * 2;
quad(out, c.x, c.z - fh / 2 + t / 2, fw, t, top, col); quad(out, c.x, c.z + fh / 2 - t / 2, fw, t, top, col);
quad(out, c.x - fw / 2 + t / 2, c.z, t, fh - t * 2, top, col); quad(out, c.x + fw / 2 - t / 2, c.z, t, fh - t * 2, top, col);
};
quad(out, c.x, c.z, w - 0.16, h - 0.16, top - 0.001, pal.face);
frame(0, 0.08, pal.card);
frame(0.17, 0.02, pal.ink);
const r = Math.min(c.hx, c.hz) * 0.5;
ring(out, c.x, c.z, r * 0.9, r, top, pal.ink, 6);
ring(out, c.x, c.z, r * 0.42, r * 0.5, top, pal.ink, 6);
};
const buildScene = (layout) => {
const key = layout.cards.map((c) => [c.x, c.z, c.hx, c.hz].join()).join('|') + JSON.stringify(palette);
if (scene && key === sceneKey) return;
if (scene) free(scene.b);
// The table fills the view; a play mat with a faint 25 mm grid marks the arena on it.
// The clear colour is the table itself, so each pixel is filled about once (software renderers pay per pixel).
const v = [], T = P.MAT, pal = palette, y = P.TABLE_TOP, e = 0.06;
quad(v, 0, 0, T.x * 2, T.z * 2, y, pal.table);
quad(v, 0, -T.z - e / 2, T.x * 2 + e * 2, e, y, pal.rim); quad(v, 0, T.z + e / 2, T.x * 2 + e * 2, e, y, pal.rim);
quad(v, -T.x - e / 2, 0, e, T.z * 2, y, pal.rim); quad(v, T.x + e / 2, 0, e, T.z * 2, y, pal.rim);
// A faint grid of 25 mm squares gives the miniature its scale.
for (let x = -T.x + 1; x < T.x; x++) quad(v, x, 0, 0.012, T.z * 2, y + 0.0005, pal.line);
for (let z = -T.z + 1.2; z < T.z; z++) quad(v, 0, z, T.x * 2, 0.012, y + 0.0005, pal.line);
for (const c of layout.cards) card(v, c);
scene = staticBuffer(new Float32Array(v), 7);
sceneKey = key;
};
const dynamic = track('Buffer', ctx.createBuffer());
let scratch = new Float32Array(4096);
// Upload the shared scratch array (filled by the caller) and draw it.
const drawFlat = (count, mode) => {
ctx.bindBuffer(ctx.ARRAY_BUFFER, dynamic);
ctx.bufferData(ctx.ARRAY_BUFFER, scratch.subarray(0, count * 7), ctx.STREAM_DRAW);
ctx.vertexAttribPointer(fa, 3, ctx.FLOAT, false, 28, 0); ctx.vertexAttribPointer(fc, 4, ctx.FLOAT, false, 28, 12);
ctx.drawArrays(mode, 0, count);
};
const reserve = (floats) => { if (scratch.length < floats) scratch = new Float32Array(floats * 2); return scratch; };

// Soft contact shadows: a dark centre fading to nothing, wider for an opened Bakugan and fainter as it lifts.
const SHADOW_SEG = 28;
const shadows = (bodies) => {
const out = reserve(bodies.length * SHADOW_SEG * 6 * 7);
let k = 0;
for (const b of bodies) {
const floor = P.cardUnder({layout: currentLayout}, b.x, b.z) ? P.CARD_TOP : P.TABLE_TOP;
const lift = Math.max(0, b.y - (floor + R)), reach = 0.62 + b.open * 0.42 + lift * 0.3, dark = 0.42 / (1 + lift * 2);
for (const [r0, r1, a0, a1] of [[0, reach * 0.62, dark, dark * 0.55], [reach * 0.62, reach, dark * 0.55, 0]]) {
for (let j = 0; j < SHADOW_SEG; j++) {
const a = j * 2 * Math.PI / SHADOW_SEG, c = (j + 1) * 2 * Math.PI / SHADOW_SEG;
for (const [ang, r, al] of [[a, r1, a1], [c, r1, a1], [c, r0, a0], [a, r1, a1], [c, r0, a0], [a, r0, a0]]) {
out[k++] = b.x + Math.cos(ang) * r; out[k++] = floor + 0.002; out[k++] = b.z + Math.sin(ang) * r;
out[k++] = 0; out[k++] = 0; out[k++] = 0; out[k++] = al;
}
}
}
}
return k / 7;
};
const dots = (paths) => {
let k = 0;
const out = reserve(paths.reduce((n, p) => n + p.length, 0) * 6 * 7);
paths.forEach((path, i) => {
const col = i ? [0.32, 0.62, 0.94, 1] : [0.94, 0.48, 0.31, 1];
for (const [x, z] of path) {
const s = 0.04;
for (const [px, pz] of [[x - s, z - s], [x + s, z - s], [x + s, z + s], [x - s, z - s], [x + s, z + s], [x - s, z + s]]) {
out[k++] = px; out[k++] = P.CARD_TOP + 0.006; out[k++] = pz; out[k++] = col[0]; out[k++] = col[1]; out[k++] = col[2]; out[k++] = col[3];
}
}
});
return k / 7;
};
const circles = (list, col) => {
const out = reserve(list.length * 3 * 40 * 7);
let k = 0;
for (const l of list) {
if (l.r < 0.015) continue;
for (let axis = 0; axis < 3; axis++) {
for (let j = 0; j < 20; j++) {
for (const a of [j * Math.PI / 10, (j + 1) * Math.PI / 10]) {
const p = [l.x, l.y, l.z];
p[(axis + 1) % 3] += Math.cos(a) * l.r; p[(axis + 2) % 3] += Math.sin(a) * l.r;
out[k++] = p[0]; out[k++] = p[1]; out[k++] = p[2]; out[k++] = col[0]; out[k++] = col[1]; out[k++] = col[2]; out[k++] = 1;
}
}
}
}
return k / 7;
};

// ---- Drawing ----
let currentLayout = P.LAYOUTS.shared, camera = null;
const m3 = new Float32Array(9), mat = new Array(9), amounts = new Float32Array(MAXP * 2), pos = new Float32Array(3);
const ballPass = (mesh, type, lab) => {
ctx.uniform1f(u.uCore, type); ctx.uniform1f(u.uLab, lab);
ctx.bindBuffer(ctx.ARRAY_BUFFER, mesh.b); ctx.vertexAttribPointer(aP, 4, ctx.FLOAT, false, 0, 0);
ctx.drawArrays(ctx.TRIANGLES, 0, mesh.n);
};
const size = () => {
const cw = canvas.clientWidth, ch = canvas.clientHeight;
const scale = Math.min(devicePixelRatio || 1, cw < 600 ? 1.5 : 2, Math.sqrt(900000 / Math.max(1, cw * ch)));
const w = Math.max(1, Math.round(cw * scale)), h = Math.max(1, Math.round(ch * scale));
if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
return [w, h];
};
// view: {target, distance, orbit}. extras: {paths, colliders}.
const draw = (bodies, view, extras = {}) => {
if (disposed || !fighters.length) return;
const [w, h] = size();
buildScene(currentLayout);
ctx.viewport(0, 0, w, h);
const bg = palette.clear;
ctx.clearColor(bg[0], bg[1], bg[2], 1);
ctx.clear(ctx.COLOR_BUFFER_BIT | ctx.DEPTH_BUFFER_BIT);
ctx.enable(ctx.DEPTH_TEST); ctx.disable(ctx.CULL_FACE); ctx.depthMask(true);
const eye = eyeOf(view.target, view.distance, view.orbit || 0), B = basisOf(eye, view.target);
const projection = persp(FOV, 0.1, 120);
projection[0] /= w / h;
const vp = mul(projection, viewOf(eye, B));
camera = {eye, B, aspect: w / h};
// Table and card, then shadows blended over them.
ctx.useProgram(flat);
ctx.enableVertexAttribArray(fa); ctx.enableVertexAttribArray(fc);
ctx.uniformMatrix4fv(fvp, false, vp);
ctx.disable(ctx.BLEND);
ctx.bindBuffer(ctx.ARRAY_BUFFER, scene.b);
ctx.vertexAttribPointer(fa, 3, ctx.FLOAT, false, 28, 0); ctx.vertexAttribPointer(fc, 4, ctx.FLOAT, false, 28, 12);
ctx.drawArrays(ctx.TRIANGLES, 0, scene.n);
ctx.enable(ctx.BLEND); ctx.blendFunc(ctx.SRC_ALPHA, ctx.ONE_MINUS_SRC_ALPHA); ctx.depthMask(false);
drawFlat(shadows(bodies), ctx.TRIANGLES);
if (extras.paths) drawFlat(dots(extras.paths), ctx.TRIANGLES);
ctx.depthMask(true); ctx.disable(ctx.BLEND);
ctx.disableVertexAttribArray(fa); ctx.disableVertexAttribArray(fc);
// The Bakugan.
ctx.useProgram(ball);
ctx.enableVertexAttribArray(aP);
ctx.uniformMatrix4fv(u.uVP, false, vp); ctx.uniform3fv(u.uCam, eye);
ctx.uniform1f(u.uFlap, FLAP); ctx.uniform1f(u.uZoom, R); ctx.uniform1f(u.uThru, 0);
ctx.enable(ctx.BLEND); ctx.blendFunc(ctx.ONE, ctx.ONE_MINUS_SRC_ALPHA);
fighters.forEach((o, i) => {
const b = bodies[i];
P.orientation(b, mat);
for (let k = 0; k < 9; k++) m3[k] = mat[k];
ctx.uniformMatrix3fv(u.uM, false, m3);
pos[0] = b.x; pos[1] = b.y; pos[2] = b.z;
ctx.uniform3fv(u.uPos, pos); ctx.uniform1f(u.uOpen, b.open);
amounts.fill(b.open);
for (const id in b.panels) if (+id < amounts.length) amounts[+id] = b.panels[id].q;
ctx.uniform2fv(u['uPanel[0]'], amounts);
ctx.uniform4fv(u.uA, o.pcs.A); ctx.uniform4fv(u.uB, o.pcs.B);
ctx.uniform3fv(u.uIn, o.inside); ctx.uniform3fv(u.uGlow, o.glow);
ctx.uniform1f(u.uSpec, o.fin.spec); ctx.uniform1f(u.uShin, o.fin.shin); ctx.uniform1f(u.uMetal, o.fin.metal);
ctx.uniform1f(u.uClear, +o.clear); ctx.uniform1f(u.uAbsorb, o.opt.absorb); ctx.uniform1f(u.uHaze, o.opt.haze);
['uArt', 'uH', 'uL'].forEach((k, j) => { ctx.activeTexture(ctx.TEXTURE0 + j); ctx.bindTexture(ctx.TEXTURE_2D, o.tex[j]); ctx.uniform1i(u[k], j); });
const coreAlpha = o.clear ? Math.min(1, b.open * 2) : 1, opened = b.open > 0.015;
ctx.uniform1f(u.uCoreA, coreAlpha);
if (o.clear) {
// See-through shells blend over what is inside them, so the inside goes first.
if (coreAlpha > 0.01) ballPass(core, 1, 0);
if (opened) { ballPass(o.inner, 3, 1); ballPass(o.walls, 4, 0); }
ctx.depthMask(false); ctx.enable(ctx.CULL_FACE);
ctx.cullFace(ctx.FRONT); ballPass(o.shell, 0, 1); ctx.cullFace(ctx.BACK); ballPass(o.shell, 0, 1);
ctx.disable(ctx.CULL_FACE); ctx.depthMask(true);
} else {
// An opaque shell goes first so the depth test skips whatever it hides; a closed one hides its core entirely.
ballPass(o.shell, 0, 1);
if (opened) { ballPass(core, 1, 0); ballPass(o.inner, 3, 1); ballPass(o.walls, 4, 0); }
}
});
ctx.disableVertexAttribArray(aP);
if (extras.colliders) {
ctx.useProgram(flat);
ctx.enableVertexAttribArray(fa); ctx.enableVertexAttribArray(fc);
ctx.uniformMatrix4fv(fvp, false, vp);
ctx.disable(ctx.DEPTH_TEST); ctx.disable(ctx.BLEND);
extras.colliders.forEach((list, i) => drawFlat(circles(list, i ? [0.32, 0.7, 1] : [1, 0.58, 0.34]), ctx.LINES));
ctx.enable(ctx.DEPTH_TEST);
ctx.disableVertexAttribArray(fa); ctx.disableVertexAttribArray(fc);
}
};
// Where a point on screen meets the table, for dragging a launch.
const pickGround = (clientX, clientY) => {
if (!camera) return null;
const rect = canvas.getBoundingClientRect(), t = Math.tan(FOV / 2);
const nx = ((clientX - rect.left) / rect.width * 2 - 1) * t * camera.aspect, ny = (1 - (clientY - rect.top) / rect.height * 2) * t;
const {x, y, z} = camera.B, e = camera.eye;
const dir = [x[0] * nx + y[0] * ny - z[0], x[1] * nx + y[1] * ny - z[1], x[2] * nx + y[2] * ny - z[2]];
if (dir[1] >= -1e-3) return null;
const s = (P.CARD_TOP - e[1]) / dir[1];
return [e[0] + dir[0] * s, e[2] + dir[2] * s];
};
// Where a world point lands in the last frame drawn, from -1 to 1 across and up the canvas.
const project = (pt) => {
if (!camera) return null;
const t = Math.tan(FOV / 2), v = sub(pt, camera.eye), {x, y, z} = camera.B;
const depth = -(v[0] * z[0] + v[1] * z[1] + v[2] * z[2]);
return [(v[0] * x[0] + v[1] * x[1] + v[2] * x[2]) / (depth * t * camera.aspect), (v[0] * y[0] + v[1] * y[1] + v[2] * y[2]) / (depth * t)];
};
const setLayout = (layout) => { currentLayout = layout; };
const refreshTheme = () => { palette = colours(); sceneKey = ''; };
const dispose = () => {
if (disposed) return;
disposed = true;
for (const o of [...owned]) free(o);
models.clear(); fighters = []; scene = null;
};
return {draw, setFighters, setLayout, refreshTheme, pickGround, project, dispose, stats, get profiles() { return fighters.map((m) => m.profile); }};
}};
})();
