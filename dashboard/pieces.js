
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const toggle = sec.querySelector('#bk-tier-compact'), tier = sec.querySelector('#tier-list');
let compact = false; try { compact = localStorage.getItem('bk-tier-compact') === '1'; } catch (e) {}
const phone = window.matchMedia('(max-width:600px)');
// Snapshot visible icon positions in two read-only batches. Animate a single canvas
// overlay rather than promoting hundreds of DOM elements into compositor layers.
let animation = null;
const cancelAnimation = () => { if (animation) { cancelAnimationFrame(animation.frame); animation.canvas.remove(); animation.list.classList.remove('bk-tier-moving'); animation = null; } };
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  cancelAnimation();
  const list = tier.querySelector('.bk-tl');
  const motion = animate && list && !phone.matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const active = next && !phone.matches;
  const before = new Map(), images = new Map(), padding = 36;
  const snapshot = (out) => {
    for (const dot of list.querySelectorAll('.bk-chip .dot')) {
      const r = dot.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < -padding || r.top > innerHeight + padding || r.right < 0 || r.left > innerWidth) continue;
      out.set(dot, {x:r.left,y:r.top,w:r.width,h:r.height});
    }
  };
  if (motion) snapshot(before);
  compact = next;
  tier.classList.toggle('compact', active);
  toggle.setAttribute('aria-pressed', String(active));
  toggle.title = active ? 'Show full tier view' : 'Compact tier view';
  if (!list) return;
  list.classList.remove('bk-pop');
  if (!motion || !before.size) return;
  const after = new Map(); snapshot(after);
  const tracks = [];
  for (const [dot,to] of after) {
    const from = before.get(dot);
    if (!from) continue;
    const bg = dot.style.backgroundImage || '';
    const match = bg.match(/url\(["']?(.*?)["']?\)/);
    if (!match) continue;
    const url = match[1];
    let image = images.get(url);
    if (!image) { image = new Image(); image.src = url; images.set(url,image); }
    tracks.push({dot,from,to,image});
  }
  // Decode asynchronously where needed. Do not hold up the interaction for artwork;
  // the live destination remains visible until a usable overlay is ready.
  const ready = tracks.filter(t => t.image.complete && t.image.naturalWidth);
  if (!ready.length) {
    // Cached SVG resources can still report incomplete on the first use. A bounded
    // compositor transform fallback preserves motion without layout animation.
    const chosen = tracks.slice(0,64);
    const effects = chosen.map(({dot,from,to}) => dot.animate([
      {transform:'translate('+(from.x-to.x)+'px,'+(from.y-to.y)+'px) scale('+(from.w/to.w)+')',transformOrigin:'top left'},
      {transform:'none',transformOrigin:'top left'}
    ],{duration:260,easing:'cubic-bezier(.2,.75,.25,1)'}));
    const cleanup = () => effects.forEach(e=>e.cancel());
    const state = {frame:0,canvas:{remove:cleanup},list};
    animation=state;
    Promise.allSettled(effects.map(e=>e.finished)).then(()=>{if(animation===state)cancelAnimation();});
    return;
  }
  const canvas=document.createElement('canvas'), dpr=Math.min(devicePixelRatio||1,2);
  canvas.className='bk-tier-motion-canvas'; canvas.setAttribute('aria-hidden','true');
  canvas.width=Math.ceil(innerWidth*dpr); canvas.height=Math.ceil(innerHeight*dpr);
  const ctx=canvas.getContext('2d'); if(!ctx)return;
  ctx.scale(dpr,dpr);
  document.body.append(canvas);
  // Only suppress destinations actually represented by the overlay.
  ready.forEach(t=>t.dot.classList.add('bk-tier-motion-dot'));
  const state={frame:0,canvas:{remove:()=>{canvas.remove();ready.forEach(t=>t.dot.classList.remove('bk-tier-motion-dot'));}},list};
  animation=state;
  const start=performance.now(), sx=scrollX, sy=scrollY;
  const tick=now=>{
    if(animation!==state)return;
    const p=Math.min(1,(now-start)/280), ease=1-Math.pow(1-p,3);
    ctx.clearRect(0,0,canvas.width/dpr,canvas.height/dpr);
    const dx=scrollX-sx,dy=scrollY-sy;
    for(const {from,to,image} of ready){
      const w=from.w+(to.w-from.w)*ease,h=from.h+(to.h-from.h)*ease;
      ctx.drawImage(image,from.x+(to.x-from.x)*ease-dx,from.y+(to.y-from.y)*ease-dy,w,h);
    }
    if(p<1)state.frame=requestAnimationFrame(tick);else cancelAnimation();
  };
  tick(start);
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
