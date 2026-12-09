
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const toggle = sec.querySelector('#bk-tier-compact'), tier = sec.querySelector('#tier-list');
let compact = false; try { compact = localStorage.getItem('bk-tier-compact') === '1'; } catch (e) {}
const phone = window.matchMedia('(max-width:600px)');
// Two read-only geometry batches separated by one layout change. The animation
// uses a single RAF timeline and a bounded set of transform-only moving icons.
// No raster copies, height animation, or read/write interleaving.
let animation = null;
const cancelAnimation = () => {
  if (!animation) return;
  cancelAnimationFrame(animation.frame);
  for (const {dot} of animation.tracks) {
    dot.style.removeProperty('transform');
    dot.style.removeProperty('transform-origin');
    dot.style.removeProperty('will-change');
    dot.style.removeProperty('opacity');
  }
  animation = null;
};
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  cancelAnimation();
  const list = tier.querySelector('.bk-tl');
  const motion = animate && list && !phone.matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const active = next && !phone.matches;
  const dots = motion ? [...list.querySelectorAll('.bk-chip .dot')] : [];
  const before = new Map(), after = new Map();
  const viewport = {w:innerWidth,h:innerHeight};
  const near = r => r.width && r.height && r.bottom >= -80 && r.top <= viewport.h+80 && r.right >= 0 && r.left <= viewport.w;
  // Read all old rectangles before changing layout, then all new rectangles.
  for (const dot of dots) {
    const r = dot.getBoundingClientRect();
    if (near(r)) before.set(dot,r);
  }
  compact = next;
  tier.classList.toggle('compact', active);
  toggle.setAttribute('aria-pressed', String(active));
  toggle.title = active ? 'Show full tier view' : 'Compact tier view';
  if (!list) return;
  list.classList.remove('bk-pop');
  if (!motion) return;
  for (const dot of dots) {
    const r = dot.getBoundingClientRect();
    if (near(r)) after.set(dot,r);
  }
  // Prefer icons visible in both layouts. Cap compositor work independently of
  // collection size, and fade in newly revealed icons using the same timeline.
  const tracks = [];
  for (const [dot,to] of after) {
    const from = before.get(dot);
    if (!from) continue;
    const dx = from.left-to.left, dy = from.top-to.top, scale = from.width/to.width;
    if (Math.abs(dx)+Math.abs(dy)>1 || Math.abs(scale-1)>.01) tracks.push({dot,dx,dy,scale,fade:false});
  }
  for (const [dot] of after) {
    if (!before.has(dot)) tracks.push({dot,dx:0,dy:0,scale:.85,fade:true});
  }
  tracks.length = Math.min(tracks.length,96);
  if (!tracks.length) return;
  const state = {tracks,frame:0};
  animation = state;
  for (const t of tracks) {
    t.dot.style.transformOrigin='top left';
    t.dot.style.willChange='transform'+(t.fade?', opacity':'');
  }
  const start=performance.now();
  const tick=now=>{
    if(animation!==state)return;
    // A gentle ease-in/out avoids the sharp initial acceleration of cubic ease-out.
    const p=Math.min(1,Math.max(0,(now-start)/320)), q=1-p*p*(3-2*p);
    for(const t of tracks){
      t.dot.style.transform='translate3d('+(t.dx*q)+'px,'+(t.dy*q)+'px,0) scale('+(1+(t.scale-1)*q)+')';
      if(t.fade)t.dot.style.opacity=String(1-q);
    }
    if(p<1)state.frame=requestAnimationFrame(tick);else cancelAnimation();
  };
  tick(start);
};
if (toggle && tier) {
  setCompact(compact);
  toggle.addEventListener('click', () => { if (phone.matches) return; setCompact(!compact, true); try { localStorage.setItem('bk-tier-compact', compact ? '1' : '0'); } catch(e) {} });
  window.addEventListener('resize', cancelAnimation);
  window.addEventListener('scroll', cancelAnimation, {passive:true});
  sec.addEventListener('input', cancelAnimation);
  sec.addEventListener('click', e => { if(e.target.closest('[data-iside],.bk-af,.bk-more')) cancelAnimation(); });
  phone.addEventListener('change', () => setCompact(compact));
}
const show = (v, quiet) => {
cancelAnimation(); 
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
