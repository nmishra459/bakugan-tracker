// The piece card's 3D view: the ball's own art wrapped onto a real sphere, lit, and turning slowly on its
// upright axis. Tap it and it opens like the 2D ball: it turns to face you and splits along its own panel
// lines, each piece swinging out on the same path as in 2D while also lifting away from the ball.
// One WebGL canvas is shared by every card. The art's panel seams become grooves in the surface.
{
const KEY = 'bk-card-view';
const SPIN = Math.PI * 2 / 16; // one turn every 16 seconds
const TEX = 2048, HTEX = 1024, LAB = window.bkSeamResolution || 408;
const ROOM = 1.6; // the canvas is this much bigger than the ball, so opened pieces have room to swing out
// PUSH: how much of the 2D slide a piece keeps on top of its hinge swing. QFLAP: quarters swing less than side
// pieces (FLAP is about 49°), so they open outward rather than folding over the middle.
const PUSH = 0.6, QFLAP = 0.65;
const THICK = .055, WALL = 102; // radial shell depth; the outlines are traced on a grid twice this fine
const D = 7, ELEV = 0.17, FLAP = 0.85, R = 47 / 102, MAXP = 40;
const motion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;

// Each vertex sits on the unit sphere with the front of the ball at +z. Its piece number and which half of the
// ball it is on ride in w. A piece is moved in "front" space (the back half is mirrored into it and back out),
// so both halves open the same way, like the toy.
const VS = `attribute vec4 aP;
uniform mat4 uVP;uniform mat3 uM;uniform vec3 uPos;uniform float uOpen,uFlap,uCore,uZoom;uniform vec4 uA[${MAXP}],uB[${MAXP}];
varying vec3 vO,vW,vR0,vR1,vR2;varying float vK;
mat3 rotAx(vec3 a,float t){float c=cos(t),s=sin(t),C=1.-c;
return mat3(c+a.x*a.x*C,a.y*a.x*C+a.z*s,a.z*a.x*C-a.y*s,a.x*a.y*C-a.z*s,c+a.y*a.y*C,a.z*a.y*C+a.x*s,a.x*a.z*C+a.y*s,a.y*a.z*C-a.x*s,c+a.z*a.z*C);}
void main(){
vO=aP.xyz;vec3 p=aP.xyz;mat3 Rm=mat3(1.);
if(uCore>2.5){
// Inner skin and cut walls use the same piece transform as the outer shell.
float k=floor(aP.w*.5+.01),sg=aP.w-2.*k>.5?-1.:1.;vK=k;
int i=int(k+.5);vec4 A=uA[i],B=uB[i];vec3 piv=A.xyz;
vec3 q=vec3(p.xy,p.z*sg);
float fl=length(B.xy);mat3 F=fl>1e-4?rotAx(vec3(B.xy/fl,0.),-uFlap*uOpen*fl):mat3(1.);
float a=A.w*uOpen;mat3 Z=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.);
q=Z*F*(q-piv)+piv;q.xy+=B.zw*uOpen;p=vec3(q.xy,q.z*sg);
mat3 S=mat3(1.,0.,0.,0.,1.,0.,0.,0.,sg);Rm=S*Z*F*S;
}else if(uCore>.5){p*=.9;vK=-1.;}else{
float k=floor(aP.w*.5+.01),sg=aP.w-2.*k>.5?-1.:1.;vK=k;
int i=int(k+.5);vec4 A=uA[i],B=uB[i];
vec3 q=vec3(p.xy,p.z*sg),piv=A.xyz;
float fl=length(B.xy);mat3 F=fl>1e-4?rotAx(vec3(B.xy/fl,0.),-uFlap*uOpen*fl):mat3(1.);
float a=A.w*uOpen;mat3 Z=mat3(cos(a),sin(a),0.,-sin(a),cos(a),0.,0.,0.,1.);
q=Z*F*(q-piv)+piv;q.xy+=B.zw*uOpen;
p=vec3(q.xy,q.z*sg);
mat3 S=mat3(1.,0.,0.,0.,1.,0.,0.,0.,sg);Rm=S*Z*F*S;}
vec3 w=uM*p*uZoom+uPos;vW=w;vR0=Rm[0];vR1=Rm[1];vR2=Rm[2];
gl_Position=uVP*vec4(w,1.);}`;

// The art is a front view of the ball. It wraps the front half from the middle out to the rim, and the back
// half the same way, so the rim of the drawing (its dark outline) becomes the seam around the ball.
const FS = `precision highp float;
uniform sampler2D uArt,uH,uL;uniform mat3 uM;uniform vec3 uCam,uIn,uGlow;
uniform float uSpec,uShin,uMetal,uClear,uLab,uCoreA,uOpen,uThru,uCore,uAbsorb,uHaze;
varying vec3 vO,vW,vR0,vR1,vR2;varying float vK;
const float R=${R.toFixed(6)},E=.0045;
const vec3 L1=vec3(-.5459,.6948,.4682),L2=vec3(.9045,-.1696,.3919);
const vec3 L3=vec3(-.2182,-.4364,-.8729);
float line(float d,float w){return 1.-smoothstep(w,w+.012,abs(d));}
float stripe(float x,float count,float w){return line(fract(x*count)-.5,w);}
float part(vec2 uv){return texture2D(uL,uv).r*255.;}
float edge(vec2 uv,float k){
vec2 d=vec2(2./${LAB}.);
float e=step(.5,abs(part(uv+d*vec2(1.,0.))-k))+step(.5,abs(part(uv-d*vec2(1.,0.))-k));
e+=step(.5,abs(part(uv+d*vec2(0.,1.))-k))+step(.5,abs(part(uv-d*vec2(0.,1.))-k));
return clamp(e,0.,1.);}
vec2 uvOf(vec3 o){float l=length(o.xy);float rho=atan(l,abs(o.z))/1.5707963;vec2 d=l>1e-6?o.xy/l:vec2(0.);return vec2(.5)+rho*R*vec2(d.x,-d.y);}
float H(vec3 o){return texture2D(uH,uvOf(normalize(o))).r;}
vec3 bumped(vec3 o){vec3 a=abs(o.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.);vec3 t1=normalize(cross(o,a)),t2=cross(o,t1);
float h0=H(o),h1=H(o+E*t1),h2=H(o+E*t2);return normalize(o-.014*((h1-h0)*t1+(h2-h0)*t2)/E);}
vec3 shade(vec3 alb,vec3 n,vec3 v,float inside){
float d1=max(dot(n,L1),0.),d2=max(dot(n,L2),0.),wrap=.5+.5*dot(n,L1);
float d3=max(dot(n,L3),0.),nv=max(dot(n,v),0.);
vec3 col=alb*(.23+.64*d1+.16*d2+.13*wrap+.09*d3)*mix(1.,.72,inside);
// Broad studio reflection with a smaller clear-coat highlight, scaled by the finish.
float h=max(dot(n,normalize(L1+v)),0.),h2=max(dot(n,normalize(L2+v)),0.);
float sp=(pow(h,uShin*.42)*.27+pow(h,uShin)*.72+pow(h2,uShin*.7)*.24)*uSpec;
vec3 sc=mix(vec3(.96,.98,1.),alb*.88+.12,uMetal);
float fres=pow(1.-nv,4.);
return col+sp*sc*mix(1.,.45,inside)+fres*(.035+.12*uSpec)*mix(vec3(.72,.79,.89),alb,uMetal);}
// Approximate dielectric transmission using a bounded optical path and Schlick reflectance.
// The texture supplies the local pigment, so painted regions can stay opaque.
vec4 plastic(vec3 pigment,vec3 lit,float opacity,vec3 n,vec3 v,float thickness){
float nv=clamp(abs(dot(n,v)),0.,1.);
float path=thickness/max(.22,nv);
vec3 tint=clamp(pigment,vec3(.055),vec3(1.));
vec3 trans=exp(log(tint)*uAbsorb*path);
float transmission=dot(trans,vec3(.2126,.7152,.0722));
float fres=.04+.96*pow(1.-nv,5.);
float glass=1.-smoothstep(.88,.995,opacity);
float alpha=clamp(opacity+(1.-opacity)*(1.-transmission)*.52+fres*.48*glass+uHaze*.2*glass,0.,1.);
vec3 body=mix(lit,lit*mix(vec3(1.),trans,.48),glass);
vec3 reflection=vec3(.84,.9,1.)*fres*.52*glass;
return vec4(min(body*alpha+reflection*(1.-alpha*.5),vec3(alpha)),alpha);
}
void main(){
vec3 o=normalize(vO),v=normalize(uCam-vW);
if(vK<0.){
// Molded chassis: latitude rails, a dark centre band, screw heads and a glowing insert in the piece's attribute
// colour on the front and back (the sides that face you when it opens). The core glows as the ball opens.
vec3 n=normalize(uM*o);float th=acos(clamp(o.y,-1.,1.))/3.14159,ph=atan(o.x,o.z)/6.28318+.5;
float pole=1.-smoothstep(.3,.42,abs(th-.5));
float rail=stripe(th,8.,.045),rib=stripe(ph,12.,.075)*pole;
float band=1.-smoothstep(.09,.11,abs(th-.5));
vec2 q=vec2((fract(ph*2.+.5)-.5)*3.14159*sin(th*3.14159),(th-.5)*3.14159);
float dq=length(q),socket=1.-smoothstep(.27,.29,dq),ring=line(dq-.31,.018);
vec2 f=vec2((fract(ph*8.+.5)-.5)*.8,(fract(th*4.)-.5)*.55);
float screw=(1.-smoothstep(.055,.064,length(f)))*(1.-band)*pole*(1.-smoothstep(.3,.36,dq));
float slot=line(f.x,.008)*step(abs(f.y),.045)*screw;
vec3 base=mix(max(uIn*.62,vec3(.055)),vec3(.22,.24,.26),max(rail,rib)*.62);
base=mix(base,vec3(.105,.115,.125),band*.85*(1.-socket));
base=mix(base,vec3(.47,.49,.51),max(ring,screw)*.85);
base=mix(base,vec3(.075),slot);
base=mix(base,uGlow*.55+.05,socket);
float face=max(dot(n,v),0.);
vec3 glow=uGlow*uOpen*((.12+.75*pow(face,3.))*(1.-.6*max(rail,band))+socket*(.55+.9*(1.-dq/.29)));
// Where a piece hides the core, a softer share of its light shines through that piece.
if(uThru>.5){
// Coloured transmission proxy for the core's additive light, separate from its emission.
vec3 filter=mix(vec3(1.),exp(log(clamp(uIn,vec3(.10),vec3(1.)))*uAbsorb*.45),uClear);
gl_FragColor=vec4(uGlow*filter*uOpen*(.05+.55*pow(face,4.)+socket*.45*(1.-dq/.29)),0.);return;}
vec3 c=shade(base,n,v,.15)+glow;gl_FragColor=vec4(c*uCoreA,uCoreA);return;}
vec2 uv=uvOf(o);
if(uLab>.5&&abs(texture2D(uL,uv).r*255.-vK)>.5)discard;
mat3 Rm=mat3(vR0,vR1,vR2);vec4 a=texture2D(uArt,uv);vec3 col;float al;
if(uCore>3.5){
// Solid cut edge: its radial span is real geometry, with a restrained highlight.
float depth=clamp((length(vO)-(1.-${THICK}))/${THICK},0.,1.);
vec3 n=normalize(uM*(Rm*o));
// Coloured from the shell around the cut (a blurred read of the art), not the ink line it runs along, which made
// the edge flicker between ink and shell along its length.
vec4 edgeA=texture2D(uArt,uv,4.);vec3 edgeC=edgeA.rgb;
vec3 base=mix(max(uIn*.7,vec3(.07)),edgeC,.45+.35*depth);
vec3 c=shade(base,n,v,.65)+.09*depth;
// See-through edges too: their colour and clearness come from the same blurred read, not the ink at the cut.
float al=uClear>.5?max(.35,edgeA.a):1.;
if(uClear>.5&&edgeA.a<.995){gl_FragColor=plastic(edgeC,c,al,n,v,1.65);return;}
gl_FragColor=vec4(c*al,al);return;
}
float lip=edge(uv,vK)*smoothstep(.04,.45,uOpen);
vec3 nn=normalize(uM*(Rm*bumped(o)));
if(gl_FrontFacing&&uCore<2.5){
vec3 base=a.rgb*(1.-lip*.28);
col=shade(base,nn,v,0.);
col+=lip*max(dot(nn,L1),0.)*.11;
al=a.a;
}else{
// Inner faces: the inside colour with a contrasting rim on each shell segment.
vec3 n=-normalize(uM*(Rm*o));
// Plain inner faces: ribs drawn here read as a grid of bands, and as comb teeth on narrow pieces.
float ribs=0.;
vec3 base=mix(uClear>.5?a.rgb:max(uIn*.75,vec3(.07)),max(uIn,vec3(.19)),ribs*.52);
base=mix(base,a.rgb*.72,lip*.8);
col=shade(base,n,v,1.);al=uClear>.5?a.a:1.;
}
if(uClear>.5&&a.a<.995){
// Count the inner skin as a thinner optical layer, rather than a second full shell.
float thickness=uCore>2.5?.28:(uOpen>.015?.72:1.);
gl_FragColor=plastic(a.rgb,col,al,nn,v,thickness);return;}
gl_FragColor=vec4(col*al,al);}`;

// Small matrix helpers (column-major, as WebGL wants them).
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const persp = (fy, n, f) => { const t = 1 / Math.tan(fy / 2); return new Float32Array([t, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); };
const lookAt = (e) => { const len = Math.hypot(...e), z = e.map((v) => v / len), x = [z[2], 0, -z[0]], xl = Math.hypot(...x), X = x.map((v) => v / xl);
const Y = [z[1] * X[2] - z[2] * X[1], z[2] * X[0] - z[0] * X[2], z[0] * X[1] - z[1] * X[0]];
const dot = (a) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2];
return new Float32Array([X[0], Y[0], z[0], 0, X[1], Y[1], z[1], 0, X[2], Y[2], z[2], 0, -dot(X), -dot(Y), -dot(z), 1]); };
const CAM = [0, D * Math.sin(ELEV), D * Math.cos(ELEV)];
const VP = mul(persp(2 * Math.atan(Math.tan(Math.asin(1 / D)) * ROOM / 0.95), 1, 20), lookAt(CAM));

// Where a point on the ball falls in the art (the same wrap the shader uses).
const uvOf = (x, y, z) => { const l = Math.hypot(x, y), rho = Math.atan2(l, Math.abs(z)) / (Math.PI / 2), dx = l > 1e-9 ? x / l : 0, dy = l > 1e-9 ? y / l : 0; return [0.5 + rho * R * dx, 0.5 - rho * R * dy]; };
// And back: a point of the art (in its own 0–100 units) to the front of the ball.
const onBall = (sx, sy) => { const X = (sx - 50) / 47, Y = -(sy - 50) / 47, rho = Math.min(1, Math.hypot(X, Y)), th = rho * Math.PI / 2, l = Math.hypot(X, Y) || 1; return [Math.sin(th) * X / l, Math.sin(th) * Y / l, Math.cos(th)]; };

let gl = null, cv = null, grip = null, prog = null, loc = null, tArt = null, tH = null, tL = null, bShell = null, bCore = null, bInner = null, bWalls = null, nShell = 0, nCore = 0, nWalls = 0;
let broken = false, aniso = null, maxTex = 0;
const init = () => {
if (gl || broken) return !!gl;
try {
grip = document.createElement('div'); grip.className = 'bk-3d';
cv = document.createElement('canvas'); grip.append(cv);
gl = cv.getContext('webgl', {antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true});
if (!gl) throw 0;
const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
gl.useProgram(prog);
loc = {aP: gl.getAttribLocation(prog, 'aP')};
['uPos', 'uVP', 'uM', 'uOpen', 'uFlap', 'uCore', 'uA', 'uB', 'uArt', 'uH', 'uL', 'uCam', 'uIn', 'uSpec', 'uShin', 'uMetal', 'uClear', 'uLab', 'uCoreA', 'uGlow', 'uZoom', 'uThru', 'uAbsorb', 'uHaze'].forEach((k) => { loc[k] = gl.getUniformLocation(prog, k); });
gl.uniform1i(loc.uArt, 0); gl.uniform1i(loc.uH, 1); gl.uniform1i(loc.uL, 2);
gl.uniformMatrix4fv(loc.uVP, false, VP); gl.uniform3fv(loc.uCam, CAM); gl.uniform1f(loc.uFlap, FLAP);
gl.enableVertexAttribArray(loc.aP);
aniso = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
tArt = gl.createTexture(); tH = gl.createTexture(); tL = gl.createTexture();
bShell = gl.createBuffer(); bCore = gl.createBuffer(); bInner = gl.createBuffer(); bWalls = gl.createBuffer();
const core = sphere(48, 96, () => [0]); gl.bindBuffer(gl.ARRAY_BUFFER, bCore); gl.bufferData(gl.ARRAY_BUFFER, core, gl.STATIC_DRAW); nCore = core.length / 4;
cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); broken = true; gl = null; document.querySelectorAll('.bk-tc-stage.is3d,.bk-tc-stage.p3d').forEach((s) => s.classList.remove('is3d', 'p3d')); document.querySelectorAll('.bk-tc-view').forEach((v) => v.remove()); });
return true;
} catch (e) { broken = true; gl = null; return false; }
};

// A sphere of triangles, front pole at +z, with a ring exactly on the seam so no triangle crosses it.
// pick(triangle) says which pieces the triangle may show; it is drawn once for each.
const sphere = (rings, seg, pick) => {
const P = []; for (let i = 0; i <= rings; i++) { const th = Math.PI * i / rings; for (let j = 0; j <= seg; j++) { const ph = 2 * Math.PI * j / seg; P.push([Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)]); } }
const out = []; const at = (i, j) => P[i * (seg + 1) + j];
const tri = (a, b, c) => {
const n = [(b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])];
if (Math.hypot(...n) < 1e-12) return;
const m = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) [b, c] = [c, b];
const side = m[2] < 0 ? 1 : 0;
for (const k of pick([a, b, c])) for (const v of [a, b, c]) out.push(v[0], v[1], v[2], k * 2 + side);
};
for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { tri(at(i, j), at(i + 1, j), at(i + 1, j + 1)); tri(at(i, j), at(i + 1, j + 1), at(i, j + 1)); }
return new Float32Array(out);
};

// The 2D ball's art without its painted-on highlight and shadow (the light comes from the scene instead).
const artOf = (r) => {
const m = /url\("data:image\/svg\+xml,(.*)"\)/.exec(window.bk.ballBg(r)); if (!m) return null;
return decodeURIComponent(m[1]).replace(/<circle cx="50" cy="50" r="48" fill="url\(#ushade\)"\/>/g, '')
.replace(/<circle cx="50" cy="50" r="47" fill="none" stroke="[^"]+" stroke-width="3"\/>/g, '')
// No outline, and the shell runs a little past the rim, so the two halves meet without a seam line.
.replace(/(<clipPath id="uclip"><circle cx="50" cy="50" r=")47"/, (m, a) => a + '51"')
.replace(/cx="50" cy="50" r="48"/g, 'cx="50" cy="50" r="51"');
};
const seamless = (lines) => lines.replace('<circle cx="50" cy="50" r="47" fill="#fff"/>', '<circle cx="50" cy="50" r="51" fill="#fff"/>');
const sized = (svg, n) => svg.replace('<svg ', `<svg width="${n}" height="${n}" `);
const load = (svg) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml,' + encodeURIComponent(svg); });
const raster = (img, n, blur) => {
const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
if (blur && 'filter' in g) g.filter = `blur(${blur}px)`;
g.drawImage(img, 0, 0, n, n); return c;
};
const upload = (tex, unit, src, fmt, mip) => {
gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex);
gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, fmt, src.n, src.n, 0, fmt, gl.UNSIGNED_BYTE, src.data);
else gl.texImage2D(gl.TEXTURE_2D, 0, fmt, fmt, gl.UNSIGNED_BYTE, src);
if (mip) gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mip ? gl.LINEAR : gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
if (mip && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
};

// The pieces: the same split the 2D ball opens along (from the card's seam finder), as a map of which piece
// every point of the art belongs to, and how each piece rotates about its fixed inferred pivot. Without one, it opens in four quarters.
// Which points of the art are the centre plates (the part of the 2D ball that stays when it opens in quarters).
const centreOf = (parts, n) => {
if (!parts || !parts.center) return Promise.resolve(null);
return load(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 102 102" width="${n}" height="${n}"><defs>${parts.defs}</defs>${parts.center}</svg>`).then((img) => {
const d = raster(img, n).getContext('2d').getImageData(0, 0, n, n).data, m = new Uint8Array(n * n);
for (let y = 0; y < n; y++) for (let x = 0; x < n / 2; x++) { const a = d[(y * n + x) * 4 + 3] > 100 || d[(y * n + n - 1 - x) * 4 + 3] > 100; m[y * n + x] = m[y * n + n - 1 - x] = a ? 1 : 0; }
return m;
}).catch(() => null);
};
// x and y shift and turn (as in 2D), and how far each quarter swings out in 3D: wings fully, legs a little.
const QUART = [[-8, -4, -52, 1], [8, -4, 52, 1], [-12, 21, -10, .35], [12, 21, 10, .35]];
const piecesOf = (r, parts) => {
const find = window.bkSeamPieces && parts ? window.bkSeamPieces(r, parts, LAB, false).catch(() => null) : Promise.resolve(null);
return find.then((ps) => {
const N = LAB, lab = new Uint8Array(N * N), A = new Float32Array(MAXP * 4), B = new Float32Array(MAXP * 4);
if (ps && ps.labels && ps.length <= MAXP) {
const idx = new Map(ps.map((p, k) => [p.g, k])), fin = ps.labels.fin, M = ps.labels.N;
// Grow every piece outward until each point of the art has one, so the rim and the seams are covered too.
const own = new Int16Array(N * N).fill(-1), q = new Int32Array(N * N); let h = 0, t = 0;
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = fin[Math.min(M - 1, (y * M / N) | 0) * M + Math.min(M - 1, (x * M / N) | 0)], k = g >= 0 ? idx.get(g) : undefined; if (k !== undefined) { own[y * N + x] = k; q[t++] = y * N + x; } }
while (h < t) { const i = q[h++], x = i % N, y = (i / N) | 0; for (const j of [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1]) if (j >= 0 && own[j] < 0) { own[j] = own[i]; q[t++] = j; } }
// Settle the left half, then mirror it, so both sides open exactly alike.
const twin = ps.map((p) => { const m = idx.get(p.g >= 100000 ? p.g - 100000 : p.g + 100000); return m === undefined ? ps.indexOf(p) : m; });
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; lab[i] = x < N / 2 ? Math.max(0, own[i]) : twin[Math.max(0, own[y * N + N - 1 - x])]; }
ps.forEach((p, k) => {
if (p.stay || p.g >= 100000) return;
const self = twin[k] === k, ox = self ? 50 : +p.ox, P = onBall(ox, +p.oy), cx = self ? 0 : (p.cx - 50) / 47, cy = -(p.cy - 50) / 47, px = (ox - 50) / 47, py = -(+p.oy - 50) / 47;
let dx = cx - px, dy = cy - py; const dl = Math.hypot(dx, dy); if (dl > 0.02) { dx /= dl; dy /= dl; } else { dx = dy = 0; }
A.set([P[0], P[1], P[2], self ? 0 : -(+p.r) * Math.PI / 180], k * 4);
// Each piece swings on its hinge, then eases a little way out (60% of its 2D slide) so the gaps show the core.
B.set([-dy, dx, self ? 0 : PUSH * +p.tx / 47, -PUSH * +p.ty / 47], k * 4);
if (!self) { const m = twin[k] * 4; A.set([-A[k * 4], A[k * 4 + 1], A[k * 4 + 2], -A[k * 4 + 3]], m); B.set([B[k * 4], -B[k * 4 + 1], -B[k * 4 + 2], B[k * 4 + 3]], m); }
});
return {lab, A, B};
}
// No clean seam pieces: like the 2D ball, it opens in four quarters around its centre plates, which stay.
// In 3D the quarters also swing out from the middle, top ones up like wings and bottom ones down like legs.
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) lab[y * N + x] = (x >= N / 2 ? 1 : 0) + (y >= N / 2 ? 2 : 0);
QUART.forEach(([tx, ty, rr, fl], k) => { const sx = k % 2 ? 1 : -1, sy = k < 2 ? 1 : -1, d = Math.SQRT1_2 * fl; A.set([0, 0, 1, -rr * Math.PI / 180], k * 4); B.set([-sy * d * QFLAP, sx * d * QFLAP, PUSH * tx / 47, -PUSH * ty / 47], k * 4); });
return centreOf(parts, N).then((mask) => { if (mask) for (let i = 0; i < N * N; i++) if (mask[i]) lab[i] = 4; return {lab, A, B}; });
});
};
// The triangles each piece needs: every piece whose part of the art a triangle touches.
const shellOf = (lab) => {
const N = LAB, at = (u, v) => lab[Math.min(N - 1, Math.max(0, (v * N) | 0)) * N + Math.min(N - 1, Math.max(0, (u * N) | 0))];
return sphere(96, 192, (tri) => {
const uv = tri.map((p) => uvOf(p[0], p[1], p[2]));
const u0 = Math.min(...uv.map((p) => p[0])) * N - 1, u1 = Math.max(...uv.map((p) => p[0])) * N + 1, v0 = Math.min(...uv.map((p) => p[1])) * N - 1, v1 = Math.max(...uv.map((p) => p[1])) * N + 1;
const set = new Set();
for (let y = Math.floor(v0); y <= Math.ceil(v1); y++) for (let x = Math.floor(u0); x <= Math.ceil(u1); x++) set.add(at((x + .5) / N, (y + .5) / N));
return set;
});
};

// A second, inset skin and radial walls along each piece's outline give the cut panels depth.
// Each piece's outline is traced as a smooth line (its mask softened a little, then followed where it crosses
// halfway), so the walls run along the cut instead of stepping along a grid, which looked like fuzz at an angle.
const wallsOf = (lab) => {
const out = [], M = WALL * 2, at = (i, j) => lab[Math.min(LAB - 1, Math.floor((j + .5) * LAB / M)) * LAB + Math.min(LAB - 1, Math.floor((i + .5) * LAB / M))];
const art = (gx, gy) => [(gx + .5) * 102 / M - 1, (gy + .5) * 102 / M - 1];
const emit = (p, q, k, sg) => {
const id = k * 2 + (sg < 0 ? 1 : 0);
const v = (a, r) => out.push(a[0] * r, a[1] * r, a[2] * r * sg, id);
v(p, 1); v(q, 1); v(q, 1 - THICK); v(p, 1); v(q, 1 - THICK); v(p, 1 - THICK);
};
const ids = new Int16Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) ids[j * M + i] = at(i, j);
const blur = (f) => { const t = new Float32Array(M * M);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let s = 0, n = 0; for (let d = -1; d <= 1; d++) { const x = i + d; if (x >= 0 && x < M) { s += f[j * M + x]; n++; } } t[j * M + i] = s / n; }
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let s = 0, n = 0; for (let d = -1; d <= 1; d++) { const y = j + d; if (y >= 0 && y < M) { s += t[y * M + i]; n++; } } f[j * M + i] = s / n; } };
for (const k of new Set(ids)) {
const f = new Float32Array(M * M); for (let i = 0; i < M * M; i++) f[i] = ids[i] === k ? 1 : 0;
blur(f); blur(f);
for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) {
const a = f[j * M + i], b = f[j * M + i + 1], c = f[(j + 1) * M + i + 1], d = f[(j + 1) * M + i];
const code = (a > .5 ? 8 : 0) | (b > .5 ? 4 : 0) | (c > .5 ? 2 : 0) | (d > .5 ? 1 : 0);
if (code === 0 || code === 15) continue;
const lerp = (u, w) => (.5 - u) / (w - u);
const T = [i + lerp(a, b), j], Rr = [i + 1, j + lerp(b, c)], B = [i + lerp(d, c), j + 1], L = [i, j + lerp(a, d)];
const segs = {1: [[L, B]], 2: [[B, Rr]], 3: [[L, Rr]], 4: [[T, Rr]], 5: [[L, T], [B, Rr]], 6: [[T, B]], 7: [[L, T]], 8: [[L, T]], 9: [[T, B]], 10: [[T, Rr], [L, B]], 11: [[T, Rr]], 12: [[L, Rr]], 13: [[B, Rr]], 14: [[L, B]]}[code];
for (const [P, Q] of segs) {
const pa = art(P[0], P[1]), qa = art(Q[0], Q[1]);
if (Math.hypot((pa[0] + qa[0]) / 2 - 50, (pa[1] + qa[1]) / 2 - 50) > 46.8) continue;
const p = onBall(pa[0], pa[1]), q = onBall(qa[0], qa[1]);
emit(p, q, k, 1); emit(p, q, k, -1);
}
}
}
return new Float32Array(out);
};
const innerOf = (mesh) => {
const out = new Float32Array(mesh.length);
for(let i=0;i<mesh.length;i+=4){out[i]=mesh[i]*(1-THICK);out[i+1]=mesh[i+1]*(1-THICK);out[i+2]=mesh[i+2]*(1-THICK);out[i+3]=mesh[i+3];}
return out;
};

// How far the opened pieces reach, from any side it can be turned to, and so how much the ball shrinks as it opens to keep
// every piece within its own space: clear of the name below and the tabs above.
const fit = (mesh, A, B) => {
const ce = Math.cos(ELEV), se = Math.sin(ELEV);
let side = 1, up = 1, down = 1;
for (let i = 0; i < mesh.length; i += 4) {
const k = Math.floor(mesh[i + 3] / 2 + .01), sg = mesh[i + 3] - 2 * k > .5 ? -1 : 1, o = k * 4;
let x = mesh[i] - A[o], y = mesh[i + 1] - A[o + 1], z = mesh[i + 2] * sg - A[o + 2];
const fl = Math.hypot(B[o], B[o + 1]);
if (fl > 1e-4) { const ax = B[o] / fl, ay = B[o + 1] / fl, t = -FLAP * fl, c = Math.cos(t), s = Math.sin(t), d = ax * x + ay * y;
const cx = ay * z, cy = -ax * z, cz = ax * y - ay * x;
[x, y, z] = [x * c + cx * s + ax * d * (1 - c), y * c + cy * s + ay * d * (1 - c), z * c + cz * s]; }
const a = A[o + 3], c2 = Math.cos(a), s2 = Math.sin(a); [x, y] = [x * c2 - y * s2, x * s2 + y * c2];
x += A[o] + B[o + 2]; y += A[o + 1] + B[o + 3]; z = (z + A[o + 2]) * sg;
const f = D / (D - (z * ce + y * se)) * Math.sqrt(1 - 1 / (D * D)), sy = (y * ce - z * se) * f;
side = Math.max(side, Math.hypot(x, z) * f); up = Math.max(up, sy); down = Math.max(down, -sy);
}
return Math.min(1, 1.5 / side, 1.06 / up, 1.06 / down);
};
// How each finish catches the light: metals are glossy and tint their highlights, matte barely shines.
const finishOf = (r) => {
const k = window.bkBallArt ? window.bkBallArt.kind(r) : '';
if (/^(metalgold|gold|bronze|bronzeattack|steel|bluecast|chrome)$/.test(k)) return {spec: 1.05, shin: 58, metal: .85};
if (k === 'matte' || k === 'granite' || k === 'camo') return {spec: .07, shin: 12, metal: 0};
if (k === 'pearl' || k === 'frost') return {spec: .48, shin: 28, metal: .2};
return {spec: .48, shin: 48, metal: 0};
};
// Optical coefficients are deliberately modest and shared across molds; no inventory overrides.
const opticsOf = (r) => {
const f = String(r.finish || '').toLowerCase();
if (/frost|pearl/.test(f)) return {absorb:.24,haze:.62};
if (/translucent|neon|lyte/.test(f)) return {absorb:.62,haze:.08};
if (/clear/.test(f)) return {absorb:.16,haze:.015};
return {absorb:.45,haze:.05};
};
// The core glows in the piece's attribute colour, except Gundalian Invaders Darkus pieces, which glow green.
const glowOf = (r) => (r.group === 'Darkus' && r.season === 'Gundalian Invaders' ? '#2fd07a' : (window.bk.C || {})[r.group] || '#b4bcc9');
const rgb = (hex) => { const n = parseInt(String(hex || '#333').slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

let loaded = '', pending = null, cur = null, raf = 0, ang = 0, vel = 0, lastT = 0, held = false, size = 0, intro = 0;
let phase = 'closed', pt0 = 0, a0 = 0, a1 = 0, openV = 0, oFrom = 0, rig = null;
const prepare = (r) => {
const svg = artOf(r), parts = window.bkArmorParts ? window.bkArmorParts(r, 'bk3') : null;
if (!svg) return Promise.reject(new Error('no art'));
const key = svg + '|' + (parts ? parts.lines : '');
if (key === loaded) return Promise.resolve(rig);
if (pending && pending.key === key) return pending.job;
const n = Math.min(TEX, maxTex), hn = Math.min(HTEX, maxTex);
const job = Promise.all([load(sized(svg, n)), parts ? load(sized(seamless(parts.lines), hn)) : null, piecesOf(r, parts)]).then(([ai, li, pcs]) => {
if (!gl) throw new Error('lost');
upload(tArt, 0, raster(ai, n), gl.RGBA, true);
const hc = li ? raster(li, hn, hn / 340) : {n: 1, data: new Uint8Array([255])};
upload(tH, 1, hc, gl.LUMINANCE, true);
upload(tL, 2, {n: LAB, data: pcs.lab}, gl.LUMINANCE, false);
const mesh = shellOf(pcs.lab); gl.bindBuffer(gl.ARRAY_BUFFER, bShell); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW); nShell = mesh.length / 4;
const inner = innerOf(mesh), walls = wallsOf(pcs.lab);
gl.bindBuffer(gl.ARRAY_BUFFER, bInner); gl.bufferData(gl.ARRAY_BUFFER, inner, gl.STATIC_DRAW);
gl.bindBuffer(gl.ARRAY_BUFFER, bWalls); gl.bufferData(gl.ARRAY_BUFFER, walls, gl.STATIC_DRAW); nWalls = walls.length / 4;
rig = {A: pcs.A, B: pcs.B, zoom: fit(mesh, pcs.A, pcs.B), inside: parts ? rgb(parts.inside) : [.2, .2, .25]};
loaded = key; return rig;
});
pending = {key, job}; job.finally(() => { if (pending && pending.job === job) pending = null; });
return job;
};
// The core's light added on top: with GREATER only where a piece is in front of it, with LEQUAL where it shows.
const glowThrough = (test) => {
if (openV <= 0.01) return;
gl.depthMask(false); gl.depthFunc(test); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.blendFunc(gl.ONE, gl.ONE);
gl.uniform1f(loc.uCore, 1); gl.uniform1f(loc.uLab, 0); gl.uniform1f(loc.uThru, 1);
gl.bindBuffer(gl.ARRAY_BUFFER, bCore); gl.vertexAttribPointer(loc.aP, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, nCore);
gl.uniform1f(loc.uThru, 0); gl.uniform1f(loc.uCore, 0); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
gl.bindBuffer(gl.ARRAY_BUFFER, bShell); gl.vertexAttribPointer(loc.aP, 4, gl.FLOAT, false, 0, 0);
};
const draw = () => {
if (!gl || !cur || !rig) return;
const dpr = Math.min(window.devicePixelRatio || 1, 3), w = Math.round(size * ROOM * dpr);
if (cv.width !== w) { cv.width = cv.height = w; }
gl.viewport(0, 0, w, w);
gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
const f = cur.fin, a = ang + intro, c = Math.cos(a), s = Math.sin(a);
gl.uniformMatrix3fv(loc.uM, false, new Float32Array([c, 0, -s, 0, 1, 0, s, 0, c]));
gl.uniform1f(loc.uOpen, openV); gl.uniform1f(loc.uZoom, 1 + (rig.zoom - 1) * Math.min(1, openV)); gl.uniform4fv(loc.uA, rig.A); gl.uniform4fv(loc.uB, rig.B); gl.uniform3fv(loc.uIn, rig.inside); gl.uniform3fv(loc.uGlow, cur.glow);
gl.uniform1f(loc.uSpec, f.spec); gl.uniform1f(loc.uShin, f.shin); gl.uniform1f(loc.uMetal, f.metal); gl.uniform1f(loc.uClear, cur.clear ? 1 : 0); gl.uniform1f(loc.uAbsorb, cur.optics.absorb); gl.uniform1f(loc.uHaze, cur.optics.haze);
gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
// The inside of the ball shows through the gaps while it is open.
const coreA = cur.clear ? Math.min(1, openV * 2) : 1;
if (coreA > 0.01) { gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.uniform1f(loc.uCore, 1); gl.uniform1f(loc.uCoreA, coreA); gl.uniform1f(loc.uLab, 0);
gl.bindBuffer(gl.ARRAY_BUFFER, bCore); gl.vertexAttribPointer(loc.aP, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, nCore); }
// Keep the closed silhouette unchanged; reveal the inner skin and contour walls only during opening.
if(openV>.015){
gl.depthMask(!cur.clear); gl.disable(gl.CULL_FACE);
gl.uniform1f(loc.uCore,3); gl.uniform1f(loc.uLab,1);
gl.bindBuffer(gl.ARRAY_BUFFER,bInner);gl.vertexAttribPointer(loc.aP,4,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,nShell);
gl.uniform1f(loc.uCore,4);gl.uniform1f(loc.uLab,0);
gl.bindBuffer(gl.ARRAY_BUFFER,bWalls);gl.vertexAttribPointer(loc.aP,4,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,nWalls);
gl.depthMask(true);
}
gl.uniform1f(loc.uCore, 0); gl.uniform1f(loc.uLab, 1);
gl.bindBuffer(gl.ARRAY_BUFFER, bShell); gl.vertexAttribPointer(loc.aP, 4, gl.FLOAT, false, 0, 0);
if (cur.clear) {
// See-through pieces: the far side first, then the near side over it.
gl.depthMask(false); gl.enable(gl.CULL_FACE);
gl.cullFace(gl.FRONT); gl.drawArrays(gl.TRIANGLES, 0, nShell);
gl.cullFace(gl.BACK); gl.drawArrays(gl.TRIANGLES, 0, nShell);
gl.depthMask(true); gl.disable(gl.CULL_FACE);
// The see-through shell dims the core behind it, so its light is added back over the shell.
glowThrough(gl.LEQUAL);
} else {
gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, nShell);
// The core's glow through whatever piece is in front of it: the core again, drawn only where something is
// nearer, and added as light.
glowThrough(gl.GREATER);
}
};
const ease = (k) => (k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);
const back = (k) => { const c1 = .9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
let introT = 0;
const frame = (t) => {
raf = 0;
if (!cur || !grip.isConnected || !cur.stage.classList.contains('is3d')) { lastT = 0; return; }
const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
if (phase === 'turning') { const k = Math.min(1, (t - pt0) / 200); ang = a0 + (a1 - a0) * ease(k); if (k >= 1) { phase = 'opening'; pt0 = t; oFrom = openV; } }
else if (phase === 'opening') { const k = Math.max(0, Math.min(1, (t - pt0 - 90) / 160)); openV = oFrom + (1 - oFrom) * back(k); if (k >= 1) { phase = 'open'; openV = 1; } }
else if (phase === 'closing') { const k = Math.min(1, (t - pt0) / 160); openV = oFrom * (1 - ease(k)); if (k >= 1) { phase = 'closed'; openV = 0; } }
if (!held && phase === 'closed') { vel += ((motion ? SPIN : 0) - vel) * Math.min(1, dt * 1.6); ang += vel * dt; }
else if (!held && phase === 'open') { ang += vel * dt; vel *= Math.pow(0.03, dt); }
if (introT) { const k = Math.min(1, (t - introT) / 800); intro = -3 * Math.PI * Math.pow(1 - k, 3); if (k >= 1) { introT = 0; intro = 0; } }
draw();
const busy = held || introT || phase === 'turning' || phase === 'opening' || phase === 'closing' || (phase === 'closed' && motion) || Math.abs(vel) > 0.002;
if (busy) raf = requestAnimationFrame(frame);
};
const run = () => { if (!raf) { lastT = 0; raf = requestAnimationFrame(frame); } };

// Tap it to open it, tap again to close it. Drag sideways to turn it, open or closed; an opened ball coasts to a stop.
const toggle = () => {
if (!rig) return;
if (introT) { ang += intro; intro = 0; introT = 0; }
if (phase === 'closed' || phase === 'closing') {
if (window.bkOpenSound) window.bkOpenSound();
const tgt = Math.round(ang / Math.PI) * Math.PI; vel = 0;
if (!motion) { ang = tgt; openV = 1; phase = 'open'; draw(); }
else { a0 = ang; a1 = tgt; phase = 'turning'; pt0 = performance.now(); run(); }
} else {
if (!motion) { openV = 0; phase = 'closed'; draw(); }
else { phase = 'closing'; pt0 = performance.now(); oFrom = openV; run(); }
}
grip.classList.toggle('open', phase !== 'closed' && phase !== 'closing');
grip.setAttribute('aria-label', (grip.classList.contains('open') ? 'Close' : 'Open') + ' the 3D ball');
};
const handle = () => {
let lastX = 0, last = 0, id = null, downX = 0, downY = 0, downT = 0, moved = false;
grip.addEventListener('pointerdown', (e) => {
if (e.button > 0) return; e.stopPropagation(); e.preventDefault();
held = true; id = e.pointerId; downX = lastX = e.clientX; downY = e.clientY; downT = last = performance.now(); moved = false;
try { grip.setPointerCapture(id); } catch (_) {}
grip.classList.add('held'); run();
});
grip.addEventListener('pointermove', (e) => {
if (!held || e.pointerId !== id) return;
if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) { if (!moved) vel = 0; moved = true; }
// It can be turned open or closed, but not while it is still opening or closing.
if (!moved || (phase !== 'closed' && phase !== 'open')) return;
const now = performance.now(), dx = e.clientX - lastX, dt = Math.max(1, now - last) / 1000;
const turn = dx / Math.max(60, size) * Math.PI;
ang += turn; vel = vel * .4 + (turn / dt) * .6; lastX = e.clientX; last = now; draw();
});
const up = (e) => {
if (!held) return; held = false; grip.classList.remove('held');
if (!moved && e && e.type === 'pointerup' && performance.now() - downT < 450) { vel = 0; toggle(); return; }
if (performance.now() - last > 90) vel = 0; vel = Math.max(-12, Math.min(12, vel)); run();
};
grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up); grip.addEventListener('lostpointercapture', up);
grip.addEventListener('click', (e) => e.stopPropagation());
grip.tabIndex = 0; grip.setAttribute('role', 'button');
grip.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); toggle(); } });
};

// Collision envelope samples follow the shader's panel transforms, not an invented mold radius.
const arenaProfile = (pcs,r) => {
const points=[], panels=new Map(), N=LAB, seen=new Set();
for(let y=4;y<N;y+=9)for(let x=4;x<N;x+=9){
const sx=(x+.5)*102/N-1,sy=(y+.5)*102/N-1;
if(Math.hypot(sx-50,sy-50)>47)continue;
const k=pcs.lab[y*N+x],p=onBall(sx,sy);
for(const sign of [-1,1]){
const o=k*4,A=pcs.A,B=pcs.B,fl=Math.hypot(B[o],B[o+1]);
let X=p[0]-A[o],Y=p[1]-A[o+1],Z=p[2]-A[o+2];
if(fl>1e-4){const ax=B[o]/fl,ay=B[o+1]/fl,t=-FLAP*fl,c=Math.cos(t),s=Math.sin(t),d=ax*X+ay*Y;[X,Y,Z]=[X*c+ay*Z*s+ax*d*(1-c),Y*c-ax*Z*s+ay*d*(1-c),Z*c+(ax*Y-ay*X)*s];}
const c=Math.cos(A[o+3]),s=Math.sin(A[o+3]);[X,Y]=[X*c-Y*s,Y*c+X*s];
X=(X+A[o]+B[o+2])*.68;Y=(Y+A[o+1]+B[o+3])*.68;Z=(Z+A[o+2])*sign*.68;
// Deduplicate approximate projected surface points; retain height for grounding.
const key=[k,sign,...[X,Y,Z].map(v=>Math.round(v*28))].join(',');if(!seen.has(key)){seen.add(key);points.push([X,Y,Z]);const id=k*2+(sign<0?1:0);if(!panels.has(id))panels.set(id,[]);panels.get(id).push({closed:[p[0]*.68,p[1]*.68,p[2]*sign*.68],open:[X,Y,Z]});}
}
}
const radial=Array.from({length:64},(_,i)=>{const a=i*Math.PI/32,c=Math.cos(a),s=Math.sin(a);let best=[.60*c,.60*s],d=.60;for(const [x,y,z] of points){const h=x*c+z*s;if(h>d){d=h;best=[x,z];}}return best;});
// Each shell plate receives its own small compound of sampled surface spheres.
const lobes=[];for(const [id,samples] of panels){const chosen=[samples[Math.floor(samples.length/2)]];while(chosen.length<Math.min(6,samples.length)){let best=null,dist=0;for(const sample of samples){const d=Math.min(...chosen.map(q=>Math.hypot(...sample.open.map((x,i)=>x-q.open[i]))));if(d>dist){dist=d;best=sample;}}if(!best||dist<.16)break;chosen.push(best);}
for(const p of chosen){const coverage=Math.max(.105,Math.min(.19,Math.max(...samples.map(q=>Math.min(...chosen.map(v=>Math.hypot(...q.open.map((x,i)=>x-v.open[i]))))))));lobes.push({id,closed:p.closed,open:p.open,r:coverage,pivot:[pcs.A[Math.floor(id/2)*4]*.68,pcs.A[Math.floor(id/2)*4+1]*.68,pcs.A[Math.floor(id/2)*4+2]*(id%2?-1:1)*.68],hinge:{a:Array.from(pcs.A.slice(Math.floor(id/2)*4,Math.floor(id/2)*4+4)),b:Array.from(pcs.B.slice(Math.floor(id/2)*4,Math.floor(id/2)*4+4)),flap:FLAP}});}}
const hinges=Array.from(panels,([id,samples])=>{const k=Math.floor(id/2)*4,travel=Math.max(Math.abs(pcs.A[k+3]),FLAP*Math.hypot(pcs.B[k],pcs.B[k+1]),Math.hypot(pcs.B[k+2],pcs.B[k+3]));return {id,movable:travel>.02,inertia:.035+samples.length*.00018,travel};});
// Relative inertial estimates only: no measured weights are available.
const metal=/diecast|metal|steel/i.test(String(r.finish||''))?1.32:1;
const spread=points.reduce((sum,p)=>sum+Math.hypot(...p),0)/Math.max(1,points.length);
const mass=metal*Math.max(.85,Math.min(1.2,.92+spread*.12));
const yawInertia=Math.max(.14,Math.min(.48,mass*points.reduce((sum,p)=>sum+p[0]*p[0]+p[2]*p[2],0)/Math.max(1,points.length)*.65));
return {radial,lobes,hinges,mass,yawInertia,ground:Math.max(.68,...points.map(p=>-p[1]))};
};

// Arena only: independent front/back panel progress packed in one vec4 per panel pair.
// Use a texture lookup? WebGL1 vertex textures are optional; instead pack progress into a separate float array.
// Two values per panel are packed in a vec2; the arena shader falls back gracefully if unsupported.
const ARENA_VS=VS.replace('varying vec3 vO,vW,vR0,vR1,vR2;varying float vK;', 'uniform vec2 uPanel[ '+MAXP+' ];\nvarying vec3 vO,vW,vR0,vR1,vR2;varying float vK;').replaceAll('int i=int(k+.5);vec4 A=uA[i],B=uB[i];','int i=int(k+.5);vec4 A=uA[i],B=uB[i];float op=sg>0.?uPanel[i].x:uPanel[i].y;').replaceAll('uFlap*uOpen*fl','uFlap*op*fl').replaceAll('A.w*uOpen','A.w*op').replaceAll('B.zw*uOpen','B.zw*op');

// Arena-specific resources live in their own WebGL context, with two independent texture/mesh sets.
window.bkArena3d = async (canvas, rows) => {
const ctx=canvas.getContext('webgl',{alpha:false,antialias:true,preserveDrawingBuffer:true});
if(!ctx)throw Error('WebGL unavailable');
const objects=[], resources=[], track=(type,obj)=>{resources.push([type,obj]);return obj;};
let disposed=false;
const dispose=()=>{if(disposed)return;disposed=true;for(const [type,obj] of resources)ctx['delete'+type](obj);};
try {
const shader=(type,src)=>{const s=track('Shader',ctx.createShader(type));ctx.shaderSource(s,src);ctx.compileShader(s);if(!ctx.getShaderParameter(s,ctx.COMPILE_STATUS))throw Error(ctx.getShaderInfoLog(s));return s;};
const program=(v,f)=>{const p=track('Program',ctx.createProgram());ctx.attachShader(p,shader(ctx.VERTEX_SHADER,v));ctx.attachShader(p,shader(ctx.FRAGMENT_SHADER,f));ctx.linkProgram(p);if(!ctx.getProgramParameter(p,ctx.LINK_STATUS))throw Error(ctx.getProgramInfoLog(p));return p;};
let p;try{p=program(ARENA_VS,FS);}catch(_){p=program(VS,FS);}const u={};for(const k of ['uPanel[0]','uPos','uVP','uM','uOpen','uFlap','uCore','uA','uB','uArt','uH','uL','uCam','uIn','uSpec','uShin','uMetal','uClear','uLab','uCoreA','uGlow','uZoom','uThru','uAbsorb','uHaze'])u[k]=ctx.getUniformLocation(p,k);
const at=ctx.getAttribLocation(p,'aP'),buffer=data=>{const b=track('Buffer',ctx.createBuffer());ctx.bindBuffer(ctx.ARRAY_BUFFER,b);ctx.bufferData(ctx.ARRAY_BUFFER,data,ctx.STATIC_DRAW);return {b,n:data.length/4};};
const tex=(src,fmt,mip)=>{const t=track('Texture',ctx.createTexture());ctx.bindTexture(ctx.TEXTURE_2D,t);ctx.pixelStorei(ctx.UNPACK_ALIGNMENT,1);if(src.data)ctx.texImage2D(ctx.TEXTURE_2D,0,fmt,src.n,src.n,0,fmt,ctx.UNSIGNED_BYTE,src.data);else ctx.texImage2D(ctx.TEXTURE_2D,0,fmt,fmt,ctx.UNSIGNED_BYTE,src);if(mip)ctx.generateMipmap(ctx.TEXTURE_2D);ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_MIN_FILTER,mip?ctx.LINEAR_MIPMAP_LINEAR:ctx.NEAREST);ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_MAG_FILTER,mip?ctx.LINEAR:ctx.NEAREST);ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_WRAP_S,ctx.CLAMP_TO_EDGE);ctx.texParameteri(ctx.TEXTURE_2D,ctx.TEXTURE_WRAP_T,ctx.CLAMP_TO_EDGE);return t;};
const core=buffer(sphere(32,64,()=>[0]));
for(const r of rows){
const parts=window.bkArmorParts(r,'bk3'), n=1024, hn=512;
const [ai,li,pcs]=await Promise.all([load(sized(artOf(r),n)),load(sized(seamless(parts.lines),hn)),piecesOf(r,parts)]);
const mesh=shellOf(pcs.lab);
objects.push({r,pcs,profile:arenaProfile(pcs,r),shell:buffer(mesh),inner:buffer(innerOf(mesh)),walls:buffer(wallsOf(pcs.lab)),tex:[tex(raster(ai,n),ctx.RGBA,true),tex(raster(li,hn,hn/340),ctx.LUMINANCE,true),tex({n:LAB,data:pcs.lab},ctx.LUMINANCE,false)],fin:finishOf(r),opt:opticsOf(r),clear:window.bkBallArt.clear(r),inside:rgb(parts.inside),glow:rgb(glowOf(r))});
}
// Arena floor, gate cards and soft-edged contact shadows in the same depth buffer.
const fp=program('attribute vec3 a;uniform mat4 vp;void main(){gl_Position=vp*vec4(a,1.);}','precision mediump float;uniform vec4 color;void main(){gl_FragColor=color;}');
const fa=ctx.getAttribLocation(fp,'a'),fv=ctx.getUniformLocation(fp,'vp'),fc=ctx.getUniformLocation(fp,'color'),fb=track('Buffer',ctx.createBuffer());
const rect=(x,z,w,h,y)=>[x-w/2,y,z-h/2,x+w/2,y,z-h/2,x+w/2,y,z+h/2,x-w/2,y,z-h/2,x+w/2,y,z+h/2,x-w/2,y,z+h/2];
const paint=(verts,c)=>{ctx.bindBuffer(ctx.ARRAY_BUFFER,fb);ctx.bufferData(ctx.ARRAY_BUFFER,new Float32Array(verts),ctx.DYNAMIC_DRAW);ctx.vertexAttribPointer(fa,3,ctx.FLOAT,false,0,0);ctx.uniform4fv(fc,c);ctx.drawArrays(ctx.TRIANGLES,0,verts.length/3);};
let camera=null;
const draw=(bodies,orbit=0,paths=null,colliders=null)=>{if(disposed)return;const scale=Math.min(devicePixelRatio||1,canvas.clientWidth<600?1.35:2,Math.sqrt(900000/Math.max(1,canvas.clientWidth*canvas.clientHeight)));const w=Math.max(1,Math.round(canvas.clientWidth*scale)),h=Math.max(1,Math.round(canvas.clientHeight*scale));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}ctx.viewport(0,0,w,h);ctx.clearColor(.075,.09,.115,1);ctx.clear(ctx.COLOR_BUFFER_BIT|ctx.DEPTH_BUFFER_BIT);ctx.enable(ctx.DEPTH_TEST);ctx.disable(ctx.CULL_FACE);ctx.depthMask(true);
const cam=[Math.sin(orbit)*11,10,Math.cos(orbit)*11], projection=persp(.89, .1,60);projection[0]/=w/h;const view=lookAt(cam),vp=mul(projection,view);camera={cam,view,projection};
ctx.useProgram(fp);ctx.enableVertexAttribArray(fa);ctx.uniformMatrix4fv(fv,false,vp);ctx.disable(ctx.BLEND);
paint(rect(0,0,13.3,7.3,-.11),[.07,.085,.105,1]);paint(rect(0,0,13,7,-.025),[.19,.22,.25,1]);const grid=[];for(let x=-6;x<=6;x++)grid.push(...rect(x,0,.008,7,-.01));for(let z=-3;z<=3;z++)grid.push(...rect(0,z,13,.008,-.01));paint(grid,[.22,.25,.28,1]);for(const x of [-6.35,6.35])paint(rect(x,0,.035,6.8,.001),[.34,.38,.42,1]);
for(const [x,c] of [[-1.32,[.63,.24,.16,1]],[1.32,[.22,.37,.63,1]]]){paint(rect(x,0,2.58,3.15,.015),c);paint(rect(x,0,2.38,2.95,.021),[.12,.15,.2,1]);paint(rect(x,0,2.18,2.75,.027),c.map((v,i)=>i===3?1:v*.65));paint(rect(x,0,1.98,2.55,.033),[.13,.16,.2,1]);const ink=c.map((v,i)=>i===3?1:Math.min(1,v*.85+.18));for(const z of [-1.12,1.12]){paint(rect(x,z,1.7,.055,.036),ink);paint(rect(x,z*.87,.92,.024,.036),ink);}const ring=[];for(let j=0;j<48;j++){const a=j*Math.PI/24,b=(j+1)*Math.PI/24;for(const [ang,r] of [[a,.72],[b,.72],[b,.66],[a,.72],[b,.66],[a,.66]])ring.push(x+Math.cos(ang)*r,.037,Math.sin(ang)*r);}paint(ring,ink);paint([x-.48,.038,0,x,.038,-.42,x+.48,.038,0,x-.48,.038,0,x+.48,.038,0,x,.038,.42],ink);}
if(paths)paths.forEach((path,i)=>{const dots=[];for(const [x,z] of path)dots.push(...rect(x,z,.075,.075,.044));paint(dots,i?[.32,.62,.94,1]:[.94,.48,.31,1]);});
ctx.enable(ctx.BLEND);ctx.blendFunc(ctx.SRC_ALPHA,ctx.ONE_MINUS_SRC_ALPHA);ctx.depthMask(false);for(const b of bodies){for(let k=5;k>=1;k--){const v=[],radius=.52+b.open*.23+k*.045;for(let i=0;i<32;i++){const a=i*Math.PI/16,d=(i+1)*Math.PI/16;v.push(b.x,.04,b.z,b.x+Math.cos(a)*radius,.04,b.z+Math.sin(a)*radius*.76,b.x+Math.cos(d)*radius,.04,b.z+Math.sin(d)*radius*.76);}paint(v,[.025,.03,.04,.17]);}}ctx.depthMask(true);ctx.disable(ctx.BLEND);
ctx.disableVertexAttribArray(fa);ctx.useProgram(p);ctx.enableVertexAttribArray(at);ctx.uniformMatrix4fv(u.uVP,false,vp);ctx.uniform3fv(u.uCam,cam);ctx.uniform1f(u.uFlap,FLAP);ctx.uniform1f(u.uZoom,.68);ctx.uniform1f(u.uThru,0);ctx.enable(ctx.BLEND);ctx.blendFunc(ctx.ONE,ctx.ONE_MINUS_SRC_ALPHA);
const pass=(mesh,type,lab)=>{ctx.uniform1f(u.uCore,type);ctx.uniform1f(u.uLab,lab);ctx.bindBuffer(ctx.ARRAY_BUFFER,mesh.b);ctx.vertexAttribPointer(at,4,ctx.FLOAT,false,0,0);ctx.drawArrays(ctx.TRIANGLES,0,mesh.n);};
objects.forEach((o,i)=>{const b=bodies[i];ctx.uniformMatrix3fv(u.uM,false,new Float32Array(window.bkBrawlPhysics.orientation(b)));ctx.uniform3fv(u.uPos,[b.x,b.y,b.z]);ctx.uniform1f(u.uOpen,b.open);const amounts=new Float32Array(MAXP*2).fill(b.open);for(const [id,panel] of Object.entries(b.panels||{}))if(+id<amounts.length)amounts[+id]=panel.q;ctx.uniform2fv(u['uPanel[0]'],amounts);ctx.uniform4fv(u.uA,o.pcs.A);ctx.uniform4fv(u.uB,o.pcs.B);ctx.uniform3fv(u.uIn,o.inside);ctx.uniform3fv(u.uGlow,o.glow);ctx.uniform1f(u.uSpec,o.fin.spec);ctx.uniform1f(u.uShin,o.fin.shin);ctx.uniform1f(u.uMetal,o.fin.metal);ctx.uniform1f(u.uClear,+o.clear);ctx.uniform1f(u.uAbsorb,o.opt.absorb);ctx.uniform1f(u.uHaze,o.opt.haze);['uArt','uH','uL'].forEach((k,j)=>{ctx.activeTexture(ctx.TEXTURE0+j);ctx.bindTexture(ctx.TEXTURE_2D,o.tex[j]);ctx.uniform1i(u[k],j);});
const ca=o.clear?Math.min(1,b.open*2):1;ctx.uniform1f(u.uCoreA,ca);if(ca>.01)pass(core,1,0);if(b.open>.015){pass(o.inner,3,1);pass(o.walls,4,0);}if(o.clear){ctx.depthMask(false);ctx.enable(ctx.CULL_FACE);ctx.cullFace(ctx.FRONT);pass(o.shell,0,1);ctx.cullFace(ctx.BACK);pass(o.shell,0,1);ctx.disable(ctx.CULL_FACE);ctx.depthMask(true);}else pass(o.shell,0,1);
});
if(colliders){ctx.disableVertexAttribArray(at);ctx.useProgram(fp);ctx.enableVertexAttribArray(fa);ctx.uniformMatrix4fv(fv,false,vp);ctx.disable(ctx.DEPTH_TEST);ctx.disable(ctx.BLEND);colliders.forEach((list,i)=>{const verts=[];for(const l of list){if(l.r<.015)continue;for(let axis=0;axis<3;axis++)for(let j=0;j<20;j++){for(const a of [j*Math.PI/10,(j+1)*Math.PI/10]){const p=[l.x,l.y,l.z];p[(axis+1)%3]+=Math.cos(a)*l.r;p[(axis+2)%3]+=Math.sin(a)*l.r;verts.push(...p);}}}ctx.bindBuffer(ctx.ARRAY_BUFFER,fb);ctx.bufferData(ctx.ARRAY_BUFFER,new Float32Array(verts),ctx.DYNAMIC_DRAW);ctx.vertexAttribPointer(fa,3,ctx.FLOAT,false,0,0);ctx.uniform4fv(fc,i?[.32,.7,1,1]:[1,.58,.34,1]);ctx.drawArrays(ctx.LINES,0,verts.length/3);});ctx.enable(ctx.DEPTH_TEST);}
};
const pickGround=(clientX,clientY)=>{if(!camera)return null;const r=canvas.getBoundingClientRect(),{cam,view,projection}=camera,x=((clientX-r.left)/r.width*2-1)/projection[0],y=(1-(clientY-r.top)/r.height*2)/projection[5],dir=[view[0]*x+view[1]*y-view[2],view[4]*x+view[5]*y-view[6],view[8]*x+view[9]*y-view[10]];if(dir[1]>=-.001)return null;const t=-cam[1]/dir[1];return [cam[0]+dir[0]*t,cam[2]+dir[2]*t];};
return {draw,dispose,pickGround,profiles:objects.map(o=>o.profile)};
}catch(e){dispose();throw e;}
};

const want = () => { try { return localStorage.getItem(KEY) === '3d'; } catch (_) { return false; } };
const keep = (on) => { try { localStorage.setItem(KEY, on ? '3d' : '2d'); } catch (_) {} };

// Add the 2D / 3D tabs to a card and put the 3D ball in its stage.
window.bk3d = {
mount(top, stage, r, px) {
if (broken) return;
const tabs = document.createElement('div'); tabs.className = 'bk-tc-view'; tabs.setAttribute('role', 'group'); tabs.setAttribute('aria-label', 'Ball view');
const b2 = document.createElement('button'), b3 = document.createElement('button');
b2.type = b3.type = 'button';
b2.setAttribute('aria-label','2D view'); b2.title = '2D view';
b3.setAttribute('aria-label','3D view'); b3.title = '3D view';
b2.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M4 12h16"/></svg>';
b3.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><ellipse cx="12" cy="12" rx="3.6" ry="8"/><path d="M4.5 9.5q7.5 4 15 0M4.5 14.5q7.5-4 15 0"/></svg>';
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
if (!grip.dataset.on) { handle(); grip.dataset.on = '1'; }
size = px; grip.style.width = grip.style.height = px + 'px'; cv.style.width = cv.style.height = Math.round(px * ROOM) + 'px';
cur = {stage, r, fin: finishOf(r), optics: opticsOf(r), clear: window.bkBallArt ? window.bkBallArt.clear(r) : false, glow: rgb(glowOf(r))};
if (grip.parentNode !== stage) { stage.append(grip); ang = 0; vel = motion ? SPIN : 0; phase = 'closed'; openV = 0; grip.classList.remove('open'); }
grip.setAttribute('aria-label', (grip.classList.contains('open') ? 'Close' : 'Open') + ' the 3D ball');
const mine = cur;
prepare(r).then(() => {
if (cur !== mine || !stage.isConnected) return;
// A freshly opened card spins its ball in, the same entrance the 2D ball makes.
const fresh = first && motion && stage.closest('.bk-tc.fresh');
grip.classList.remove('intro');
if (fresh) { introT = performance.now(); intro = -3 * Math.PI; void grip.offsetWidth; grip.classList.add('intro'); }
draw(); stage.classList.add('is3d'); stage.classList.remove('p3d'); run();
}).catch(() => { stage.classList.remove('p3d'); if (cur === mine) set(false, false); });
};
b2.addEventListener('click', (e) => { e.stopPropagation(); set(false, true); });
b3.addEventListener('click', (e) => { e.stopPropagation(); set(true, true); });
set(want(), false, true);
}
};
}
