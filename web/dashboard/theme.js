
// Pages that are set aside keep their drawings but have no real size, so nothing is drawn into them while they
// are away: a drawing asked for then is remembered and done when its page is shown again.
if (window.dash && !dash.__offWrap) {
dash.__offWrap = true; const reg = dash.draw.bind(dash), pend = window.bkPendingDraws = new Set();
const away = (el) => !!(el && el.closest && el.closest('.bk-off'));
dash.draw = (name, spec) => {
if (spec === undefined) return reg(name);
const wrap = (fn) => function (el, ...rest) { if (away(el)) { pend.add(name); return; } return fn.call(this, el, ...rest); };
if (typeof spec === 'function') return reg(name, wrap(spec));
if (spec && typeof spec.update === 'function') return reg(name, Object.assign({}, spec, {update: wrap(spec.update)}));
return reg(name, spec);
};
window.bkFlushDraws = () => { const ns = [...pend]; pend.clear(); ns.forEach((n) => reg(n)); };
}
// Light / dark: the switch sits in the top bar and is remembered on this browser.
{
const root = document.querySelector('.bk'), b = document.getElementById('bk-theme');
const set = (on, keep) => {
if (!root || !b) return;
root.classList.toggle('light', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Dark mode' : 'Light mode');
if (keep) { try { localStorage.setItem('bk-theme', on ? 'light' : 'dark'); } catch (e) {} }
};
// The page fades softly into the other theme.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
if (b) b.addEventListener('click', () => {
const on = !root.classList.contains('light');
if (calm()) { set(on, true); return; }
if (document.startViewTransition) { document.startViewTransition(() => set(on, true)); return; }
root.classList.add('bk-fading'); set(on, true); setTimeout(() => root.classList.remove('bk-fading'), 480);
});
try { if (localStorage.getItem('bk-theme') === 'light') set(true); } catch (e) {}
}
