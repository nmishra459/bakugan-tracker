// The piece card's 3D view: the ball's own art wrapped onto a real sphere, lit, and turning slowly on its
// upright axis. One WebGL canvas is shared by every card; the sphere is ray-traced per pixel, so its outline
// stays perfectly round and sharp at any size. The art's panel seams become grooves in the surface.
{
const KEY = 'bk-card-view';
const SPIN = Math.PI * 2 / 16; // one turn every 16 seconds
const TEX = 2048, HTEX = 1024;
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;

const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
// The art is a front view of the ball. It wraps the front half from the middle out to the rim, and the back
// half the same way, so the rim of the drawing (its dark outline) becomes the seam around the ball.
const FS = `precision highp float;
uniform vec2 uRes;uniform float uAng,uElev,uSpec,uShin,uMetal,uClear;uniform sampler2D uArt,uH;
const float D=7.,F=.152,K=1.,R=.4608,E=.0045;
vec2 uvOf(vec3 o){float l=length(o.xy);float th=atan(l,abs(o.z));float rho=mix(l,th/1.5707963,K);vec2 d=l>1e-6?o.xy/l:vec2(0.);return vec2(.5)+rho*R*vec2(d.x,-d.y);}
vec3 toObj(vec3 v,float c,float s){return vec3(c*v.x-s*v.z,v.y,s*v.x+c*v.z);}
vec3 toWorld(vec3 v,float c,float s){return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
float H(vec3 o){return texture2D(uH,uvOf(normalize(o))).r;}
vec3 bumped(vec3 o){vec3 a=abs(o.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.);vec3 t1=normalize(cross(o,a)),t2=cross(o,t1);
float h0=H(o),h1=H(o+E*t1),h2=H(o+E*t2);return normalize(o-.014*((h1-h0)*t1+(h2-h0)*t2)/E);}
vec3 shade(vec3 alb,vec3 n,vec3 v,float inside){
vec3 L1=normalize(vec3(-.55,.7,.65)),L2=normalize(vec3(.8,-.15,.35));
float d1=max(dot(n,L1),0.),d2=max(dot(n,L2),0.);
float wrap=.5+.5*dot(n,L1);
vec3 col=alb*(.26+.62*d1+.18*d2+.14*wrap)*mix(1.,.55,inside);
vec3 hv=normalize(L1+v);float sp=pow(max(dot(n,hv),0.),uShin)*uSpec*(1.-inside);
float sp2=pow(max(dot(n,normalize(L2+v)),0.),uShin*.6)*uSpec*.35*(1.-inside);
vec3 sc=mix(vec3(1.),alb*1.4+.1,uMetal);
float rim=pow(1.-max(dot(n,v),0.),3.)*.22*(1.-inside);
return col+(sp+sp2)*sc+rim*mix(vec3(.75,.82,1.),alb,.4);}
void main(){
vec2 p=(gl_FragCoord.xy*2.-uRes)/uRes.y;
float ce=cos(uElev),se=sin(uElev);vec3 ro=vec3(0.,D*se,D*ce);
vec3 fw=-normalize(ro),rt=normalize(cross(fw,vec3(0.,1.,0.))),up=cross(rt,fw);
vec3 rd=normalize(fw+F*(p.x*rt+p.y*up));
float b=dot(ro,rd),h=b*b-dot(ro,ro)+1.;
float dist=sqrt(max(1.-h,0.)),px=2.*F*D/uRes.y;
float cover=clamp((1.-dist)/px+.5,0.,1.);
if(cover<=0.){gl_FragColor=vec4(0.);return;}
float sh=sqrt(max(h,0.)),c=cos(uAng),s=sin(uAng);
vec3 P=ro+rd*(-b-sh),N=normalize(P),O=toObj(N,c,s),v=-rd;
vec4 a=texture2D(uArt,uvOf(O));
vec3 n=toWorld(bumped(O),c,s);
vec3 col=shade(a.rgb,n,v,0.);
float al=a.a;
if(uClear>.5&&al<.995){
vec3 P2=ro+rd*(-b+sh),N2=normalize(P2),O2=toObj(N2,c,s);
vec4 a2=texture2D(uArt,uvOf(O2));
vec3 back=shade(a2.rgb,-toWorld(bumped(O2),c,s),v,1.);
col=col*al+back*a2.a*(1.-al);al=al+a2.a*(1.-al);col/=max(al,1e-4);}
gl_FragColor=vec4(col*al*cover,al*cover);}`;

let gl = null, cv = null, prog = null, loc = null, tArt = null, tH = null, broken = false, aniso = null, maxTex = 0;
const init = () => {
if (gl || broken) return !!gl;
try {
cv = document.createElement('canvas'); cv.className = 'bk-3d';
cv.setAttribute('role', 'img');
gl = cv.getContext('webgl', {antialias: false, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true});
if (!gl) throw 0;
const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
const ap = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
loc = {}; ['uRes', 'uAng', 'uElev', 'uSpec', 'uShin', 'uMetal', 'uClear', 'uArt', 'uH'].forEach((k) => { loc[k] = gl.getUniformLocation(prog, k); });
gl.uniform1i(loc.uArt, 0); gl.uniform1i(loc.uH, 1);
aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
tArt = gl.createTexture(); tH = gl.createTexture();
cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); broken = true; gl = null; document.querySelectorAll('.bk-tc-stage.is3d').forEach((s) => s.classList.remove('is3d')); document.querySelectorAll('.bk-tc-view').forEach((v) => v.remove()); });
return true;
} catch (e) { broken = true; gl = null; return false; }
};

// The 2D ball's art without its painted-on highlight and shadow; the light comes from the scene instead.
const artOf = (r) => {
const m = /url\("data:image\/svg\+xml,(.*)"\)/.exec(window.bk.ballBg(r)); if (!m) return null;
const svg = decodeURIComponent(m[1]).replace(/<circle cx="50" cy="50" r="48" fill="url\(#ushade\)"\/>/g, '')
.replace(/(<circle cx="50" cy="50" r="47" fill="none" stroke="[^"]+" stroke-width=")3"/g, (m, a) => a + '1.6"');
return svg;
};
const sized = (svg, n) => svg.replace('<svg ', `<svg width="${n}" height="${n}" `);
const load = (svg) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); });
const raster = (img, n, blur) => {
const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
if (blur && 'filter' in g) g.filter = `blur(${blur}px)`;
g.drawImage(img, 0, 0, n, n); return c;
};
const upload = (tex, unit, src, fmt) => {
gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src);
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
};
// How each finish catches the light: metals are glossy and tint their highlights, matte barely shines.
const finishOf = (r) => {
const k = window.bkBallArt ? window.bkBallArt.kind(r) : '';
if (/^(metalgold|gold|bronze|bronzeattack|steel|bluecast|chrome)$/.test(k)) return {spec: 1.05, shin: 46, metal: .85};
if (k === 'matte' || k === 'granite' || k === 'camo') return {spec: .12, shin: 10, metal: 0};
if (k === 'pearl' || k === 'frost') return {spec: .55, shin: 30, metal: .2};
return {spec: .42, shin: 38, metal: 0};
};

let loaded = '', pending = null, cur = null, raf = 0, ang = 0, vel = 0, lastT = 0, held = false, size = 0;
const prepare = (r) => {
const svg = artOf(r), parts = window.bkArmorParts ? window.bkArmorParts(r, 'bk3') : null;
if (!svg) return Promise.reject(new Error('no art'));
const key = svg + '|' + (parts ? parts.lines : '');
if (key === loaded) return Promise.resolve();
if (pending && pending.key === key) return pending.job;
const n = Math.min(TEX, maxTex), hn = Math.min(HTEX, maxTex);
const job = Promise.all([load(sized(svg, n)), parts ? load(sized(parts.lines, hn)) : null]).then(([ai, li]) => {
if (!gl) throw new Error('lost');
upload(tArt, 0, raster(ai, n), gl.RGBA);
const hc = li ? raster(li, hn, hn / 340) : (() => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 4, 4); return c; })();
upload(tH, 1, hc, gl.LUMINANCE);
loaded = key;
});
pending = {key, job}; job.finally(() => { if (pending && pending.job === job) pending = null; });
return job;
};
const draw = () => {
if (!gl || !cur) return;
const dpr = Math.min(window.devicePixelRatio || 1, 3), w = Math.round(size * dpr);
if (cv.width !== w) { cv.width = cv.height = w; }
gl.viewport(0, 0, w, w);
gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
const f = cur.fin;
gl.uniform2f(loc.uRes, w, w); gl.uniform1f(loc.uAng, ang); gl.uniform1f(loc.uElev, 0.17);
gl.uniform1f(loc.uSpec, f.spec); gl.uniform1f(loc.uShin, f.shin); gl.uniform1f(loc.uMetal, f.metal); gl.uniform1f(loc.uClear, cur.clear ? 1 : 0);
gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
};
const frame = (t) => {
raf = 0;
if (!cur || !cv.isConnected || !cur.stage.classList.contains('is3d')) { lastT = 0; return; }
const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
if (!held) {
const base = motion ? SPIN : 0;
vel += (base - vel) * Math.min(1, dt * 1.6);
ang += vel * dt;
}
draw();
if (held || motion || Math.abs(vel) > 0.002) raf = requestAnimationFrame(frame);
};
const run = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } };

// Drag sideways to turn it; let go and it eases back into its slow turn.
const grab = () => {
let x0 = 0, last = 0, lastX = 0, id = null;
cv.addEventListener('pointerdown', (e) => {
if (e.button > 0) return; e.stopPropagation(); e.preventDefault();
held = true; id = e.pointerId; x0 = lastX = e.clientX; last = performance.now(); vel = 0;
try { cv.setPointerCapture(id); } catch (_) {}
cv.classList.add('held'); run();
});
cv.addEventListener('pointermove', (e) => {
if (!held || e.pointerId !== id) return;
const now = performance.now(), dx = e.clientX - lastX, dt = Math.max(1, now - last) / 1000;
const turn = dx / Math.max(60, size) * Math.PI;
ang += turn; vel = vel * .4 + (turn / dt) * .6; lastX = e.clientX; last = now; draw();
});
const up = () => { if (!held) return; held = false; cv.classList.remove('held'); if (performance.now() - last > 90) vel = 0; vel = Math.max(-12, Math.min(12, vel)); run(); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
cv.addEventListener('click', (e) => e.stopPropagation());
};

const want = () => { try { return localStorage.getItem(KEY) === '3d'; } catch (_) { return false; } };
const keep = (on) => { try { localStorage.setItem(KEY, on ? '3d' : '2d'); } catch (_) {} };

// Add the 2D / 3D tabs to a card and put the canvas in its stage.
window.bk3d = {
mount(top, stage, r, px) {
if (broken) return;
const tabs = document.createElement('div'); tabs.className = 'bk-tc-view'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Ball view');
const b2 = document.createElement('button'), b3 = document.createElement('button');
b2.type = b3.type = 'button'; b2.textContent = '2D'; b3.textContent = '3D';
tabs.append(b2, b3);
top.append(tabs);
const set = (on, save, first) => {
if (broken) on = false;
b2.setAttribute('aria-pressed', String(!on)); b3.setAttribute('aria-pressed', String(on));
if (save) keep(on);
if (!on) { stage.classList.remove('is3d', 'p3d'); return; }
if (!init()) { tabs.remove(); stage.classList.remove('is3d', 'p3d'); return; }
// A card that opens straight into 3D keeps the flat ball out of sight while the model loads.
if (first) stage.classList.add('p3d');
if (!cv.dataset.grab) { grab(); cv.dataset.grab = '1'; }
size = px; cv.style.width = cv.style.height = px + 'px';
cur = {stage, r, fin: finishOf(r), clear: window.bkBallArt ? window.bkBallArt.clear(r) : false};
cv.setAttribute('aria-label', '3D model of ' + (r.bakugan || 'the ball') + ', drag to turn');
if (cv.parentNode !== stage) { stage.append(cv); ang = 0; vel = motion ? SPIN : 0; }
const mine = cur;
prepare(r).then(() => { if (cur !== mine || !stage.isConnected) return; draw(); stage.classList.add('is3d'); stage.classList.remove('p3d'); run(); })
.catch(() => { stage.classList.remove('p3d'); if (cur === mine) set(false, false); });
};
b2.addEventListener('click', (e) => { e.stopPropagation(); set(false, true); });
b3.addEventListener('click', (e) => { e.stopPropagation(); set(true, true); });
set(want(), false, true);
}
};
}
