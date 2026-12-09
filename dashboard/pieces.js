
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const toggle = sec.querySelector('#bk-tier-compact'), tier = sec.querySelector('#tier-list');
let compact = false; try { compact = localStorage.getItem('bk-tier-compact') === '1'; } catch (e) {}
const phone = window.matchMedia('(max-width:600px)');
let animation = null;
const cancelAnimation = () => { if (animation) { animation.cancel(); animation = null; } };
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  cancelAnimation();
  compact = next;
  const active = compact && !phone.matches;
  // One class change, no per-ball geometry reads, forced layouts or animation layers.
  tier.classList.toggle('compact', active);
  toggle.setAttribute('aria-pressed', String(active));
  toggle.title = active ? 'Show full tier view' : 'Compact tier view';
  const list = tier.querySelector('.bk-tl');
  if (!list) return;
  list.classList.remove('bk-pop');
  // Hidden extras are excluded from keyboard navigation by display:none.
  list.querySelectorAll('.bk-chip').forEach(e => { e.tabIndex = 0; });
  // Fade only the visible presentation, with no animated height or icon movement.
  if (animate && !phone.matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof list.animate === 'function') {
    animation = list.animate([{opacity:.65},{opacity:1}],{duration:140,easing:'ease-out'});
    const current = animation;
    current.onfinish = () => { if (animation === current) animation = null; };
  }
};
if (toggle && tier) {
  setCompact(compact);
  toggle.addEventListener('click', () => { if (phone.matches) return; setCompact(!compact, true); try { localStorage.setItem('bk-tier-compact', compact ? '1' : '0'); } catch(e) {} });
  window.addEventListener('resize', cancelAnimation);
  phone.addEventListener('change', () => setCompact(compact));
}
const show = (v, quiet) => { 
if (toggle) toggle.hidden = v !== 'tiers';
btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pv === v)));
views.forEach((x) => { x.hidden = x.dataset.pv !== v; });
if (!quiet) { try { localStorage.setItem('bk-pview', v); } catch (e) {} }
// Views laid out while hidden get redrawn at their real width.
try { if (typeof dash !== 'undefined') dash.draw(v === 'tiers' ? 'tierlist' : 'table'); } catch (e) {}
if (!quiet && window.bkCascade && !(v === 'tiers' && compact)) window.bkCascade(v === 'tiers' ? sec.querySelector('.bk-tl[data-draw=tierlist]') : sec.querySelector('tbody[data-draw=table]'));
};
btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.pv)));
let saved = null; try { saved = localStorage.getItem('bk-pview'); } catch (e) {}
if (saved && btns.some((b) => b.dataset.pv === saved) && saved !== 'tiers') show(saved, true);
})();
