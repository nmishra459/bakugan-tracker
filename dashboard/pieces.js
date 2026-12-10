
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const toggle = sec.querySelector('#bk-tier-compact'), tier = sec.querySelector('#tier-list');
let compact = false; try { compact = localStorage.getItem('bk-tier-compact') === '1'; } catch (e) {}
const phone = window.matchMedia('(max-width:600px)');
// The balls move by FLIP: measure where each ball is, switch layouts, measure again, then let every ball
// that is on screen before or after glide from its old spot to its new one with a CSS transform
// transition. Transforms run on the compositor, so the motion stays smooth while the page settles.
// A ball that slides in from off screen, or out of view, still travels; only balls that are on screen at
// neither end are left alone. Balls the full view folds away fly into their tier's "more" button as they
// fade, and come back out of it when the compact view brings them back, so every ball on screen moves.
const DURATION = 500, MARGIN = 80;
let flip = null;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const finish = (reason = 'cancelled') => {
  if (!flip) return;
  const f = flip; flip = null;
  clearTimeout(f.timer); cancelAnimationFrame(f.frame);
  f.list.removeEventListener('animationend', f.end); f.ghosts.removeEventListener('animationend', f.end);
  f.list.classList.remove('bk-flip', 'bk-flip-run');
  for (const d of f.moved) { d.parentElement.classList.remove('bk-flip-track'); d.style.removeProperty('--flip-from'); d.style.removeProperty('--flip-alpha'); }
  f.ghosts.remove();
  const gaps = f.gaps.slice().sort((a, b) => a - b);
  window.bkTierMotionStats = {mode: 'compositor', duration: DURATION, setupMs: +f.setup.toFixed(1), tracks: f.moved.length, exits: f.exits, direction: f.direction, beforeMs: +f.beforeMs.toFixed(1), afterMs: +f.afterMs.toFixed(1),
    frames: gaps.length, p95FrameMs: gaps.length ? +gaps[Math.ceil(gaps.length * .95) - 1].toFixed(1) : null, maxFrameMs: gaps.length ? +gaps.at(-1).toFixed(1) : null,
    framesOver25ms: gaps.filter((x) => x > 25).length, reason};
};
// Every laid-out ball, read in one pass after a single layout.
const snapshot = (list) => {
  const out = new Map(), isCompact = tier.classList.contains('compact');
  // Skip folded rows' hidden chips before asking the layout engine for geometry.
  for (const row of list.querySelectorAll('.bk-tlrow')) {
    const folded = !isCompact && !row.classList.contains('expanded');
    for (const dot of row.querySelectorAll('.bk-chip .dot')) { if (folded && dot.parentElement.classList.contains('bk-tier-extra')) continue; const r = dot.getBoundingClientRect(); if (r.width) out.set(dot, r); }
  }
  return out;
};
// Where a tier's hidden balls go: its "more" button, or failing that its last ball still laid out.
const homes = (list, laid) => {
  const out = new Map();
  for (const row of list.querySelectorAll('.bk-tlrow')) {
    const b = row.querySelector('.bk-more'), r = b && b.getBoundingClientRect();
    if (r && r.width) { out.set(row, r); continue; }
    let last = null; for (const d of row.querySelectorAll('.bk-chip .dot')) if (laid.has(d)) last = laid.get(d);
    if (last) out.set(row, last);
  }
  return out;
};
const centre = (r) => [r.left + r.width / 2, r.top + r.height / 2];
const onScreen = (r) => r.bottom >= -MARGIN && r.top <= innerHeight + MARGIN && r.right >= 0 && r.left <= innerWidth;
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  finish();stopFilter();
  const started = performance.now(), list = tier.querySelector('.bk-tl');
  const direction = next ? 'compact' : 'full';
  const active = next && !phone.matches;
  const motion = animate && list && !phone.matches && !reduced.matches;
  const before = motion ? snapshot(list) : null, homeBefore = motion ? homes(list, before) : null;
  compact = next;
  tier.classList.toggle('compact', active);
  toggle.setAttribute('aria-pressed', String(active));
  toggle.title = active ? 'Show full tier view' : 'Compact tier view';
  if (!list) return;
  list.classList.remove('bk-pop');
  if (!motion || !before.size) return;
  const measuredBefore = performance.now();
  const after = snapshot(list), homeAfter = homes(list, after);
  const measuredAfter = performance.now();
  // Balls that leave the layout (chips the full view folds behind "more") fly into that button, shrinking and
  // fading as they go. Stand-ins make the trip, since the real chips are already out of the layout.
  const ghosts = document.createElement('div'); ghosts.className = 'bk-flip-ghosts'; ghosts.setAttribute('aria-hidden', 'true');
  let exits = 0;
  for (const [dot, r] of before) {
    if (after.has(dot) || !onScreen(r)) continue;
    const home = homeAfter.get(dot.closest('.bk-tlrow'));
    const [hx, hy] = home ? centre(home) : centre(r), [x, y] = centre(r);
    const g = document.createElement('i');
    g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background-image:${dot.style.backgroundImage};--tx:${(hx - x).toFixed(1)}px;--ty:${(hy - y).toFixed(1)}px`;
    ghosts.append(g); exits++;
  }
  // Start: every travelling ball drawn back where it was, before any transition is allowed. Only the balls'
  // own inline transforms change here, so the forced style pass stays small.
  const moved = [], tracks = [];
  for (const [dot, to] of after) {
    const from = before.get(dot);
    if (from) {
      if (!onScreen(from) && !onScreen(to)) continue;
      tracks.push([dot, `translate(${(from.left - to.left).toFixed(1)}px,${(from.top - to.top).toFixed(1)}px) scale(${(from.width / to.width).toFixed(3)})`, 1]);
    } else {
      // Back from behind "more": start at the button, small and faint, and travel out to its place.
      const home = homeBefore.get(dot.closest('.bk-tlrow'));
      if (!onScreen(to) && !(home && onScreen(home))) continue;
      const [hx, hy] = home ? centre(home) : centre(to);
      tracks.push([dot, `translate(${(hx - to.left - to.width * .175).toFixed(1)}px,${(hy - to.top - to.height * .175).toFixed(1)}px) scale(.35)`, 0]);
    }
    moved.push(dot);
  }
  if (exits) document.body.append(ghosts);
  // CSS keyframes start from per-dot variables; no third layout or independent JS Animation objects.
  // Scope label and chip paint effects to the same travelling balls, not every chip in the full list.
  for (const [dot, transform, opacity] of tracks) {
    dot.style.setProperty('--flip-from', transform); dot.style.setProperty('--flip-alpha', opacity);
    dot.parentElement.classList.add('bk-flip-track');
  }
  list.classList.add('bk-flip', 'bk-flip-run');
  if (exits) ghosts.classList.add('go');
  const st = {list, moved, ghosts, exits, direction, beforeMs: measuredBefore-started, afterMs: measuredAfter-measuredBefore, gaps: [], frame: 0, setup: performance.now() - started, timer: 0};
  flip = st;
  // Main-thread frame gaps are recorded only to report how free the page stays while the balls move.
  let last = null;
  const tick = (now) => { if (flip !== st) return; if (last !== null) st.gaps.push(now - last); last = now; st.frame = requestAnimationFrame(tick); };
  st.frame = requestAnimationFrame(tick);
  // The last travelling dot/ghost completing is the authoritative end of the transition.
  // Use a watchdog only if the browser suppresses animation events (hidden tab, interrupted paint).
  const pending = new Set([...moved, ...ghosts.children]);
  st.end = e => {
    if (flip !== st || !['bkDotFlip','bkGhostFly'].includes(e.animationName)) return;
    pending.delete(e.target);
    if (!pending.size) finish('completed');
  };
  list.addEventListener('animationend', st.end);
  ghosts.addEventListener('animationend', st.end);
  if (!pending.size) finish('completed');
  else st.timer = setTimeout(() => { if (flip === st) finish('completed'); }, DURATION + 500);
};
// Filter redraws reuse chip nodes; match stable piece IDs so replaced or returning nodes also animate.
// Capture an in-flight position before cancelling so rapid changes start from the displayed geometry.
let filterRun=null;
function stopFilter(){
 if(!filterRun)return;
 const old=filterRun;filterRun=null;
 for(const a of old.animations)a.cancel();
 old.ghosts.remove();old.list.classList.remove('bk-filter-moving');
}
function keyed(list){
 const out=new Map();
 for(const chip of list.querySelectorAll('.bk-chip[data-id]')){
  const dot=chip.querySelector('.dot'), target=tier.classList.contains('compact')?dot:chip,r=target?.getBoundingClientRect();
  if(r?.width&&r.height)out.set(chip.dataset.id,{dot,target,r,background:dot.style.backgroundImage,compact:target===dot});
 }
 return out;
}
window.bkCompactFilterStart=list=>{
 if(!tier||reduced.matches||!list.getBoundingClientRect().width||!Element.prototype.animate)return null;
 const before=keyed(list);
 for(const item of before.values())if(!item.compact&&onScreen(item.r)){
  const clone=item.target.cloneNode(true),style=getComputedStyle(item.target);
  clone.removeAttribute('data-id');clone.removeAttribute('role');clone.removeAttribute('tabindex');
  clone.style.cssText='';clone.style.background=style.background;clone.style.border=style.border;clone.style.color=style.color;
  clone.style.font=style.font;clone.style.padding=style.padding;clone.style.gap=style.gap;
  clone.querySelector('.dot').style.cssText=item.dot.style.cssText;
  clone.querySelector('.dot').style.boxShadow=getComputedStyle(item.dot).boxShadow;
  clone.querySelector('b').style.color=getComputedStyle(item.target.querySelector('b')).color;
  item.clone=clone;
 }
 finish('filter');stopFilter();
 return {before,started:performance.now()};
};
window.bkCompactFilterEnd=(list,state)=>{
 const after=keyed(list),ghosts=document.createElement('div'),animations=[];
 ghosts.className='bk-flip-ghosts';ghosts.setAttribute('aria-hidden','true');
 const timing={duration:360,easing:'cubic-bezier(.22,.61,.36,1)'};
 let moves=0,entries=0,exits=0;
 for(const [id,old] of state.before){
  if(after.has(id)||!onScreen(old.r))continue;
  const g=old.clone||document.createElement('i');const r=old.r;
  if(old.compact)g.style.backgroundImage=old.background;
  else g.classList.add('bk-tier-chip-ghost');
  Object.assign(g.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  ghosts.append(g);exits++;
 }
 if(exits)document.body.append(ghosts);
 for(const g of ghosts.children)animations.push(g.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.45)'}],{duration:220,easing:'ease-out',fill:'forwards'}));
 for(const [id,next] of after){
  const old=state.before.get(id),to=next.r;
  if(old){
   if(!onScreen(old.r)&&!onScreen(to))continue;
   const dx=old.r.left-to.left,dy=old.r.top-to.top;
   if(Math.abs(dx)+Math.abs(dy)<.5)continue;
   animations.push(next.target.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}],timing));moves++;
  }else if(onScreen(to)){
   animations.push(next.target.animate([{opacity:0,transform:'scale(.55)'},{opacity:1,transform:'none'}],timing));entries++;
  }
 }
 for(const h of list.querySelectorAll('.bk-compact-head,.bk-tlbadge,.bk-more'))if(onScreen(h.getBoundingClientRect()))animations.push(h.animate([{opacity:.55},{opacity:1}],{duration:220,easing:'ease-out'}));
 const run={animations,ghosts,list};filterRun=run;list.classList.add('bk-filter-moving');
 window.bkCompactFilterMotionStats={moves,entries,exits,mode:tier.classList.contains('compact')?'compact':'normal',setupMs:performance.now()-state.started};
 Promise.allSettled(animations.map(a=>a.finished)).then(()=>{if(filterRun===run)stopFilter();});
};
if (toggle && tier) {
  setCompact(compact);
  toggle.addEventListener('click', () => { if (phone.matches) return; setCompact(!compact, true); try { localStorage.setItem('bk-tier-compact', compact ? '1' : '0'); } catch(e) {} });
  window.addEventListener('resize', () => {finish('resize');stopFilter();});
  sec.addEventListener('input', () => finish('filter'));
  sec.addEventListener('click', e => { if (e.target.closest('[data-iside],.bk-af,.bk-more')) finish('filter'); });
  phone.addEventListener('change', () => setCompact(compact));
}
const show = (v, quiet) => {
finish('view');stopFilter();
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
