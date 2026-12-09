
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const toggle = sec.querySelector('#bk-tier-compact'), tier = sec.querySelector('#tier-list');
let compact = false; try { compact = localStorage.getItem('bk-tier-compact') === '1'; } catch (e) {}
const phone = window.matchMedia('(max-width:600px)');
let animations = [];
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  animations.forEach(a => a.cancel()); animations = [];
  const list = tier.querySelector('.bk-tl');
  const motion = animate && !phone.matches && list && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof list.animate === 'function';
  const visible = e => e.getClientRects().length > 0;
  const before = new Map();
  const oldHeight = motion ? list.getBoundingClientRect().height : 0;
  if (motion) list.querySelectorAll('.bk-chip .dot').forEach(e => { if (visible(e)) before.set(e, e.getBoundingClientRect()); });
  compact = next;
  tier.classList.toggle('compact', compact && !phone.matches);
  toggle.setAttribute('aria-pressed', String(compact && !phone.matches));
  toggle.title = compact ? 'Show full tier view' : 'Compact tier view';
  if (list) list.querySelectorAll('.bk-chip').forEach(e => { e.tabIndex = visible(e) ? 0 : -1; });
  if (motion) {
    const duration = 280, easing = 'cubic-bezier(.2,.75,.25,1)';
    const newHeight = list.getBoundingClientRect().height;
    if (oldHeight && newHeight) animations.push(list.animate([{height: oldHeight+'px',overflow:'clip'},{height:newHeight+'px',overflow:'clip'}],{duration,easing}));
    list.querySelectorAll('.bk-chip .dot').forEach(e => {
      if (!visible(e)) return;
      const b = before.get(e), n = e.getBoundingClientRect();
      if (b && n.width) {
        const dx = b.left-n.left, dy = b.top-n.top, scale = b.width/n.width;
        if (Math.abs(dx)+Math.abs(dy)>1 || Math.abs(scale-1)>.01) animations.push(e.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+scale+')',transformOrigin:'top left'},{transform:'none',transformOrigin:'top left'}],{duration,easing}));
      } else animations.push(e.animate([{opacity:0},{opacity:1}],{duration:220,easing}));
    });
    list.querySelectorAll(compact ? '.bk-compact-head' : '.bk-tlbadge,.bk-chip > span,.bk-chip > b').forEach(e => { if(visible(e)) animations.push(e.animate([{opacity:0},{opacity:1}],{duration:220,easing})); });
  }
};
if (toggle && tier) {
  setCompact(compact);
  toggle.addEventListener('click', () => { if (phone.matches) return; setCompact(!compact, true); try { localStorage.setItem('bk-tier-compact', compact ? '1' : '0'); } catch(e) {} });
  window.addEventListener('resize', () => { animations.forEach(a=>a.cancel()); animations=[]; });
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
