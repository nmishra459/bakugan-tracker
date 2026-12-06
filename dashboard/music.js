
{
// Background music: starts softly on the first tap or key press (browsers block sound before that), loops,
// fades in and out, pauses while the tab is hidden, and remembers the volume and mute setting.
const audio = document.getElementById('bk-audio'), box = document.getElementById('bk-music');
const btn = document.getElementById('bk-mbtn'), vol = document.getElementById('bk-mvol');
if (audio && box && btn && vol) {
const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
let level = Math.min(100, Math.max(0, Number(get('bk-music-vol', 25)) || 0)) / 100;
let muted = get('bk-music-muted', '0') === '1';
let started = false, ctx = null, gain = null, fade = 0, yielded = false;
// Only one open copy of the page plays: whichever you last used. The others pause until you use them again.
const me = Math.random().toString(36).slice(2);
let bc = null; try { bc = new BroadcastChannel('bk-music'); } catch (e) {}
const announce = () => { try { if (bc) bc.postMessage({t: 'play', id: me}); } catch (e) {} };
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
// A copy that is open but not actually on screen (a hidden panel, a preview, a covered window) stays quiet.
let onScreen = true;
try {
new IntersectionObserver((es) => {
onScreen = es.some((x) => x.isIntersecting);
if (gone() || !started) return;
if (!onScreen) audio.pause(); else if (!yielded && !muted && !document.hidden) audio.play().catch(() => {});
}).observe(document.querySelector('.bk') || document.body);
} catch (e) {}
if (bc) bc.addEventListener('message', (e) => {
if (gone()) return; const m = e.data || {};
if (m.id === me) return;
if (m.t === 'play' && started) { yielded = true; audio.pause(); }
// Volume and mute are shared by every open copy, so the controls always act on what you hear.
if (m.t === 'set') { level = m.level; muted = m.muted; vol.value = String(Math.round(level * 100)); paint(); if (started) setGain(target(), 0.15); if (muted && started) audio.pause(); }
});
const share = () => { try { if (bc) bc.postMessage({t: 'set', id: me, level, muted}); } catch (e) {} };
const target = () => (muted ? 0 : Math.pow(level, 1.5) * 0.8);
const setGain = (g, secs) => {
if (gain) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(g, t + secs); return; }
cancelAnimationFrame(fade); const from = audio.volume, t0 = performance.now();
const step = (now) => { const k = Math.min(1, (now - t0) / (secs * 1000 || 1)); audio.volume = from + (g - from) * k; if (k < 1) fade = requestAnimationFrame(step); };
fade = requestAnimationFrame(step);
};
const paint = () => {
box.classList.toggle('muted', muted || level === 0);
box.classList.toggle('low', !muted && level > 0 && level < 0.45);
btn.setAttribute('aria-pressed', String(muted));
btn.setAttribute('aria-label', muted ? 'Unmute music' : 'Mute music');
vol.style.setProperty('--v', (muted ? 0 : level * 100) + '%');
};
vol.value = String(Math.round(level * 100)); paint();
const start = () => {
if (started || muted) return;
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
const kick = (e) => { if (gone() || box.contains(e.target)) return; if (started && yielded && !muted) { yielded = false; announce(); audio.play().catch(() => {}); } start(); if (ctx && ctx.state === 'suspended') ctx.resume(); };
['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, kick, {capture: true, passive: true, signal: ac.signal}));
btn.addEventListener('click', () => {
if (!started && !muted) { start(); return; }
muted = !muted; put('bk-music-muted', muted ? '1' : '0');
if (!muted && level === 0) { level = 0.25; vol.value = '25'; put('bk-music-vol', '25'); }
paint();
share();
if (!started) start(); else { if (!muted) claim(); else audio.pause(); setGain(target(), 0.6); }
});
vol.addEventListener('input', () => {
level = Number(vol.value) / 100; put('bk-music-vol', vol.value);
if (muted && level > 0) { muted = false; put('bk-music-muted', '0'); }
paint(); share();
if (!started) start(); else { if (!muted) claim(); setGain(target(), 0.15); }
});
document.addEventListener('visibilitychange', () => {
if (gone() || !started) return;
if (document.hidden) audio.pause(); else if (!yielded && onScreen) audio.play().catch(() => {});
}, {signal: ac.signal});
window.addEventListener('pagehide', () => { try { audio.pause(); } catch (e) {} }, {signal: ac.signal});
}
}
