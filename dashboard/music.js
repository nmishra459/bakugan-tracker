
{
// Sound: a small menu under the speaker button with a volume and an on/off switch for every sound, plus one for all of them.
// Settings are remembered and shared by every open copy of the page. Other scripts ask window.bkSnd.level(name).
// Background music starts softly on the first tap or key press (browsers block sound before that), loops,
// fades in and out, and pauses while the tab is hidden.
const audio = document.getElementById('bk-audio'), box = document.getElementById('bk-music');
const btn = document.getElementById('bk-mbtn'), panel = document.getElementById('bk-sndp');
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
// Sounds the page knows, in menu order. A new sound only needs a default here and a row in the menu.
const DEF = {all: {on: true, v: 100}, music: {on: true, v: 25}, open: {on: true, v: 40}};
const S = (() => {
let s = null; try { s = JSON.parse(get('bk-snd', 'null')); } catch (e) {}
if (!s || typeof s !== 'object') {
// Carry over the older music-only settings.
s = {}; const mv = Number(get('bk-music-vol', NaN)), mm = get('bk-music-muted', '0') === '1';
if (!Number.isNaN(mv)) s.music = {on: !mm, v: mv};
if (mm) s.open = {on: false, v: DEF.open.v};
}
const out = {};
Object.keys(DEF).forEach((k) => { const x = s[k] || {}; out[k] = {on: x.on !== false && (x.on === true || DEF[k].on), v: Math.min(100, Math.max(0, Number.isFinite(+x.v) ? +x.v : DEF[k].v))}; });
return out;
})();
const level = (name) => { const a = S.all, x = S[name]; if (!x || !a.on || !x.on) return 0; return (a.v / 100) * (x.v / 100); };
const subs = new Set();
window.bkSnd = {level, onChange: (fn) => { subs.add(fn); return () => subs.delete(fn); }};
const save = () => put('bk-snd', JSON.stringify(S));

let bc = null; try { bc = new BroadcastChannel('bk-music'); } catch (e) {}
const me = Math.random().toString(36).slice(2);

// ---- the menu ----
const rows = panel ? [...panel.querySelectorAll('.bk-snd[data-snd]')] : [];
const paintMenu = () => {
rows.forEach((r) => {
const k = r.dataset.snd, x = S[k]; if (!x) return;
const sw = r.querySelector('.sw'), rg = r.querySelector('input[type=range]');
const live = x.on && (k === 'all' || S.all.on);
if (sw) sw.setAttribute('aria-checked', String(x.on));
if (rg) { if (document.activeElement !== rg) rg.value = String(x.v); rg.style.setProperty('--v', x.v + '%'); }
r.classList.toggle('off', !live);
});
if (box) {
const silent = !S.all.on || S.all.v === 0 || Object.keys(S).every((k) => k === 'all' || level(k) === 0);
box.classList.toggle('muted', silent);
box.classList.toggle('low', !silent && S.all.v < 45);
}
};
const changed = (from) => { paintMenu(); subs.forEach((fn) => { try { fn(); } catch (e) {} }); if (from !== 'remote') { save(); try { if (bc) bc.postMessage({t: 'snd', id: me, S}); } catch (e) {} } };
rows.forEach((r) => {
const k = r.dataset.snd, sw = r.querySelector('.sw'), rg = r.querySelector('input[type=range]');
if (sw) sw.addEventListener('click', () => { S[k].on = !S[k].on; if (S[k].on && S[k].v === 0) S[k].v = DEF[k].v || 50; changed(); });
if (rg) rg.addEventListener('input', () => { S[k].v = Number(rg.value); if (S[k].v > 0) S[k].on = true; changed(); });
});
const isOpen = () => panel && !panel.hidden;
const openPanel = (on) => {
if (!panel || !btn) return;
panel.hidden = !on; btn.setAttribute('aria-expanded', String(on)); box.classList.toggle('open', on);
if (on) { paintMenu(); const f = panel.querySelector('.sw'); if (f) f.focus({preventScroll: true}); }
};
if (btn) btn.addEventListener('click', () => openPanel(!isOpen()));
window.addEventListener('pointerdown', (e) => { if (isOpen() && !box.contains(e.target)) openPanel(false); }, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { openPanel(false); btn.focus(); } }, true);
paintMenu();

// ---- background music ----
if (audio && box) {
let started = false, ctx = null, gain = null, fade = 0, yielded = false;
// When the page is swapped for a newer version in place, this copy's player is no longer on the page: shut it down
// so it can never start again alongside the new one.
const ac = new AbortController(); let dead = false;
const gone = () => {
if (dead || audio.isConnected) return dead;
dead = true; ac.abort(); clearInterval(watch);
try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) {}
try { if (ctx) ctx.close(); } catch (e) {} try { if (bc) bc.close(); } catch (e) {}
return true;
};
const watch = setInterval(gone, 1000);
const muted = () => level('music') === 0;
const target = () => Math.pow(level('music'), 1.5) * 0.8;
// Only one open copy of the page plays: whichever you last used. The others pause until you use them again.
const announce = () => { try { if (bc) bc.postMessage({t: 'play', id: me}); } catch (e) {} };
// A copy that is open but not actually on screen (a hidden panel, a preview, a covered window) stays quiet.
let onScreen = true;
try {
new IntersectionObserver((es) => {
onScreen = es.some((x) => x.isIntersecting);
if (gone() || !started) return;
if (!onScreen) audio.pause(); else if (!yielded && !muted() && !document.hidden) audio.play().catch(() => {});
}).observe(document.querySelector('.bk') || document.body);
} catch (e) {}
const setGain = (g, secs) => {
if (gain) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(g, t + secs); return; }
cancelAnimationFrame(fade); const from = audio.volume, t0 = performance.now();
const step = (now) => { const k = Math.min(1, (now - t0) / (secs * 1000 || 1)); audio.volume = from + (g - from) * k; if (k < 1) fade = requestAnimationFrame(step); };
fade = requestAnimationFrame(step);
};
const start = () => {
if (started || muted()) return;
started = true;
try {
const AC = window.AudioContext || window.webkitAudioContext;
ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0;
ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
} catch (e) { ctx = null; gain = null; audio.volume = 0; }
announce();
audio.play().then(() => setGain(target(), 3)).catch(() => { started = false; });
};
const claim = () => { if (gone()) return; if (yielded || audio.paused) { yielded = false; announce(); if (onScreen && !document.hidden) audio.play().catch(() => {}); } };
// Any change to the settings: fade to the new level, pause when silent, start or resume when it isn't.
subs.add(() => {
if (gone()) return;
if (!started) { start(); return; }
if (muted()) { setGain(0, 0.4); setTimeout(() => { if (muted()) audio.pause(); }, 450); }
else { claim(); setGain(target(), 0.2); }
});
if (bc) bc.addEventListener('message', (e) => {
if (gone()) return; const m = e.data || {};
if (m.id === me) return;
if (m.t === 'play' && started) { yielded = true; audio.pause(); }
// Sound settings are shared by every open copy, so the menu always acts on what you hear.
if (m.t === 'snd' && m.S) { Object.keys(S).forEach((k) => { if (m.S[k]) S[k] = {on: !!m.S[k].on, v: +m.S[k].v}; }); paintMenu(); if (started) { setGain(target(), 0.15); if (muted()) audio.pause(); } }
});
const kick = (e) => { if (gone() || box.contains(e.target)) return; if (started && yielded && !muted()) { yielded = false; announce(); audio.play().catch(() => {}); } start(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, kick, {capture: true, passive: true, signal: ac.signal}));
// Opening the menu counts as the first tap too.
if (btn) btn.addEventListener('click', () => { if (!started) start(); else if (ctx && ctx.state === 'suspended') ctx.resume(); });
document.addEventListener('visibilitychange', () => {
if (gone() || !started) return;
if (document.hidden) audio.pause(); else if (!yielded && onScreen && !muted()) audio.play().catch(() => {});
}, {signal: ac.signal});
window.addEventListener('pagehide', () => { try { audio.pause(); } catch (e) {} }, {signal: ac.signal});
}
}
