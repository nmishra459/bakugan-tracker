
// Light / dark: the switch sits by the music control and is remembered on this browser.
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
