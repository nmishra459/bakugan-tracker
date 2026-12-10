// Draws molds built with the mold kit in the piece card's 3D view. Geometry is uploaded once per mold; each frame
// only sends one matrix per hinge. Lighting, finishes and see-through plastic come from the card view's own shader
// functions (shade and plastic), so a modelled mold looks like every other ball in the same light.
(function () {
const K = window.bkMoldKit;
if (!K) return;
// Material slots: the painted shell, its inside, and the solid parts' plastics.
const MATS = ['shell', 'inside', 'black', 'horn', 'claw', 'eye', 'metal', 'chassis'];
const MAXJ = 10;

const VS = `attribute vec3 aP,aN;attribute vec2 aK;
uniform mat4 uVP,uJ[${MAXJ}];uniform mat3 uM;uniform vec3 uPos,uMat[${MATS.length}];uniform float uZoom;
varying vec3 vO,vN,vW,vC,vR0,vR1,vR2;varying float vMat;
void main(){
mat4 J=uJ[int(aK.x+.5)];mat3 R=uM*mat3(J);
vec3 p=(J*vec4(aP,1.)).xyz;vec3 w=uM*p*uZoom+uPos;
vO=aP;vN=aN;vW=w;vR0=R[0];vR1=R[1];vR2=R[2];vMat=aK.y;vC=uMat[int(aK.y+.5)];
gl_Position=uVP*vec4(w,1.);}`;

const fragment = (lighting) => `precision highp float;
uniform sampler2D uArt,uHt;uniform vec3 uCam,uIn;uniform float uSpec,uShin,uMetal,uClear,uAbsorb,uHaze,uPass,uOpen;
varying vec3 vO,vN,vW,vC,vR0,vR1,vR2;varying float vMat;
${lighting}
// The shell's paint: the front half of the ball on the left of the texture, the back half on the right.
vec2 atlas(vec3 o){float l=length(o.xy);float rho=atan(l,abs(o.z))/1.5707963;vec2 d=l>1e-6?o.xy/l:vec2(0.);
float f=o.z>=0.?1.:-1.;return vec2((f>0.?.25:.75)+rho*.24*d.x*f,.5-rho*.48*d.y);}
float Ht(vec3 o){return texture2D(uHt,atlas(normalize(o))).r;}
vec3 bumped(vec3 o){vec3 a=abs(o.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.);vec3 t1=normalize(cross(o,a)),t2=cross(o,t1);
const float E=.004;float h0=Ht(o),h1=Ht(o+E*t1),h2=Ht(o+E*t2);return normalize(o-.012*((h1-h0)*t1+(h2-h0)*t2)/E);}
void main(){
float m=floor(vMat+.5);
bool shellLike=m<1.5;
// See-through pieces draw their solid parts first, then the plastic shell over them.
if(uClear>.5&&((uPass<.5&&shellLike)||(uPass>.5&&!shellLike)))discard;
mat3 R=mat3(vR0,vR1,vR2);vec3 v=normalize(uCam-vW);
if(m<.5){
vec3 o=normalize(vO);vec4 a=texture2D(uArt,atlas(o));
vec3 n=normalize(R*bumped(o));
vec3 c=shade(a.rgb,n,v,0.);
if(uClear>.5&&a.a<.995){gl_FragColor=plastic(a.rgb,c,a.a,n,v,uOpen>.015?.72:1.);return;}
gl_FragColor=vec4(c,1.);return;}
vec3 n=normalize(R*vN);
if(!gl_FrontFacing)n=-n;
if(m<1.5){
// Inside the shell, and the cut walls along its seams.
vec4 a=texture2D(uArt,atlas(normalize(vO)),3.);
vec3 base=uClear>.5?a.rgb:mix(max(uIn*.75,vec3(.07)),a.rgb,.25);
vec3 c=shade(base,n,v,.8);
if(uClear>.5&&a.a<.995){gl_FragColor=plastic(a.rgb,c,a.a,n,v,.35);return;}
gl_FragColor=vec4(c,1.);return;}
vec3 c=shade(vC,n,v,0.);
// The eyes catch a little light of their own.
if(m>4.5&&m<5.5)c+=vC*.35;
gl_FragColor=vec4(c,1.);}`;

window.bkMoldRender = {create(gl, lib) {
let prog = null, loc = null;
const meshes = new Map(), textures = new Map();
const compile = () => {
const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
prog = gl.createProgram();
gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fragment(lib.lighting)));
gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
loc = {aP: gl.getAttribLocation(prog, 'aP'), aN: gl.getAttribLocation(prog, 'aN'), aK: gl.getAttribLocation(prog, 'aK')};
for (const k of ['uVP', 'uJ[0]', 'uM', 'uPos', 'uMat[0]', 'uZoom', 'uArt', 'uHt', 'uCam', 'uIn', 'uSpec', 'uShin', 'uMetal', 'uClear', 'uAbsorb', 'uHaze', 'uPass', 'uOpen']) loc[k] = gl.getUniformLocation(prog, k);
};
// Geometry: every part in one buffer, tagged with its hinge and material.
const prepare = (def) => {
if (meshes.has(def.id)) return meshes.get(def.id);
const parts = def.build(), slots = [null, ...def.joints.map((j) => j.id)];
let n = 0;
for (const p of parts) n += p.mesh.pos.length / 3;
const data = new Float32Array(n * 8);
let k = 0;
for (const p of parts) {
const slot = Math.max(0, slots.indexOf(p.joint)), mat = MATS.indexOf(p.material);
for (let i = 0; i < p.mesh.pos.length; i += 3) {
data[k++] = p.mesh.pos[i]; data[k++] = p.mesh.pos[i + 1]; data[k++] = p.mesh.pos[i + 2];
data[k++] = p.mesh.nrm[i]; data[k++] = p.mesh.nrm[i + 1]; data[k++] = p.mesh.nrm[i + 2];
data[k++] = slot; data[k++] = mat;
}
}
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
// How far the opened model reaches, so it can be framed as it opens.
const M = K.poseRig(def.joints, 1), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (const p of parts) {
const m = p.joint ? M.get(p.joint) : K.ident();
for (let i = 0; i < p.mesh.pos.length; i += 9) {
const q = K.apply(m, [p.mesh.pos[i], p.mesh.pos[i + 1], p.mesh.pos[i + 2]]);
for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], q[d]); hi[d] = Math.max(hi[d], q[d]); }
}
}
const centre = [0, (lo[1] + hi[1]) / 2, 0];
let reach = 0;
for (const x of [lo[0], hi[0]]) for (const z of [lo[2], hi[2]]) reach = Math.max(reach, Math.hypot(x, z));
reach = Math.max(reach, (hi[1] - lo[1]) / 2);
const g = {buf, count: n, slots, centre, reach, parts: parts.length};
meshes.set(def.id, g);
return g;
};
// Paint: the mold's own trim and grooves, in the piece's colours.
const paintTexture = (def, look) => {
const key = def.id + '|' + look.key;
if (textures.has(key)) return textures.get(key);
const W = 1024, H = 512, hw = 512, hh = 256;
const art = new Uint8Array(W * H * 4), ht = new Uint8Array(hw * hh);
const dirAt = (u, v) => {
const front = u < 0.5, dx = (u - (front ? 0.25 : 0.75)) / 0.24 * (front ? 1 : -1), dy = -(v - 0.5) / 0.48;
let rho = Math.hypot(dx, dy);
const a = Math.min(rho, 1.08) * Math.PI / 2, s = rho > 1e-6 ? Math.sin(a) / rho : 0;
return [dx * s, dy * s, Math.cos(a) * (front ? 1 : -1)];
};
const rgba = (hex, alpha) => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255, Math.round(alpha * 255)]; };
const shellRgb = rgba(look.shell, look.alpha);
const cols = {shell: shellRgb, dark: [...shellRgb.slice(0, 3).map((v) => Math.round(v * 0.68)), shellRgb[3]], accent: rgba(look.accent, 1), ink: rgba(look.ink, 1)};
for (let y = 0; y < H; y++) {
for (let x = 0; x < W; x++) {
const p = def.paintAt(dirAt((x + 0.5) / W, (y + 0.5) / H)), c = cols[p.paint] || cols.shell, i = (y * W + x) * 4;
art[i] = c[0]; art[i + 1] = c[1]; art[i + 2] = c[2]; art[i + 3] = c[3];
}
}
for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) ht[y * hw + x] = Math.round(255 * (1 - def.paintAt(dirAt((x + 0.5) / hw, (y + 0.5) / hh)).groove * 0.8));
const tex = (data, w, h, fmt) => {
const t = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, fmt, gl.UNSIGNED_BYTE, data);
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
return t;
};
const t = {art: tex(art, W, H, gl.RGBA), ht: tex(ht, hw, hh, gl.LUMINANCE)};
textures.set(key, t);
return t;
};
const jm = new Float32Array(MAXJ * 16), mats = new Float32Array(MATS.length * 3);
// state: {def, look, open, turn (mat3), VP, cam, finish {spec, shin, metal}, clear, optics, inside}
const draw = (s) => {
if (!prog) compile();
const g = prepare(s.def), tx = paintTexture(s.def, s.look), pose = K.poseRig(s.def.joints, s.open);
jm.fill(0);
g.slots.forEach((id, i) => { const m = id ? pose.get(id) : K.ident(); for (let k = 0; k < 16; k++) jm[i * 16 + k] = m[k]; });
MATS.forEach((m, i) => { const c = s.look.colors[m] || [1, 0, 1]; mats[i * 3] = c[0]; mats[i * 3 + 1] = c[1]; mats[i * 3 + 2] = c[2]; });
// Ease out as it opens so the spread-out model stays in frame, and centre it.
// The wings move first, so the framing eases out over the first half of the opening.
const e = K.ease(Math.min(1, s.open * 2)), zoom = 1 + (Math.min(1, s.fit / g.reach) - 1) * e;
const t = s.turn, c = g.centre, pos = [-(t[0] * c[0] + t[3] * c[1] + t[6] * c[2]) * zoom * e, -(t[1] * c[0] + t[4] * c[1] + t[7] * c[2]) * zoom * e, -(t[2] * c[0] + t[5] * c[1] + t[8] * c[2]) * zoom * e];
gl.useProgram(prog);
gl.uniformMatrix4fv(loc.uVP, false, s.VP); gl.uniformMatrix4fv(loc['uJ[0]'], false, jm); gl.uniformMatrix3fv(loc.uM, false, t);
gl.uniform3fv(loc.uPos, pos); gl.uniform1f(loc.uZoom, zoom); gl.uniform3fv(loc['uMat[0]'], mats);
gl.uniform3fv(loc.uCam, s.cam); gl.uniform3fv(loc.uIn, s.inside);
gl.uniform1f(loc.uSpec, s.finish.spec); gl.uniform1f(loc.uShin, s.finish.shin); gl.uniform1f(loc.uMetal, s.finish.metal);
gl.uniform1f(loc.uClear, s.clear ? 1 : 0); gl.uniform1f(loc.uAbsorb, s.optics.absorb); gl.uniform1f(loc.uHaze, s.optics.haze); gl.uniform1f(loc.uOpen, s.open);
gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tx.art); gl.uniform1i(loc.uArt, 0);
gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tx.ht); gl.uniform1i(loc.uHt, 1);
gl.bindBuffer(gl.ARRAY_BUFFER, g.buf);
gl.enableVertexAttribArray(loc.aP); gl.enableVertexAttribArray(loc.aN); gl.enableVertexAttribArray(loc.aK);
gl.vertexAttribPointer(loc.aP, 3, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(loc.aN, 3, gl.FLOAT, false, 32, 12); gl.vertexAttribPointer(loc.aK, 2, gl.FLOAT, false, 32, 24);
gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE);
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gl.depthMask(true); gl.uniform1f(loc.uPass, 0); gl.drawArrays(gl.TRIANGLES, 0, g.count);
if (s.clear) {
gl.depthMask(false); gl.enable(gl.CULL_FACE); gl.uniform1f(loc.uPass, 1);
gl.cullFace(gl.FRONT); gl.drawArrays(gl.TRIANGLES, 0, g.count);
gl.cullFace(gl.BACK); gl.drawArrays(gl.TRIANGLES, 0, g.count);
gl.disable(gl.CULL_FACE); gl.depthMask(true);
}
gl.disableVertexAttribArray(loc.aN); gl.disableVertexAttribArray(loc.aK);
};
return {draw, prepare, MATS};
}};
})();
