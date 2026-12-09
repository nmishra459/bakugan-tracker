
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
// neither end are left alone. Balls with no place in the new layout fade where they were.
const DURATION = 500, MARGIN = 80;
let flip = null;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const finish = (reason = 'cancelled') => {
  if (!flip) return;
  const f = flip; flip = null;
  clearTimeout(f.timer); cancelAnimationFrame(f.frame);
  f.list.classList.remove('bk-flip', 'bk-flip-run');
  for (const d of f.moved) { d.style.transform = ''; d.style.opacity = ''; }
  f.ghosts.remove();
  const gaps = f.gaps.slice().sort((a, b) => a - b);
  window.bkTierMotionStats = {mode: 'compositor', duration: DURATION, setupMs: +f.setup.toFixed(1), tracks: f.moved.length, exits: f.exits,
    frames: gaps.length, p95FrameMs: gaps.length ? +gaps[Math.ceil(gaps.length * .95) - 1].toFixed(1) : null, maxFrameMs: gaps.length ? +gaps.at(-1).toFixed(1) : null,
    framesOver25ms: gaps.filter((x) => x > 25).length, reason};
};
// Every laid-out ball, read in one pass after a single layout.
const snapshot = (list) => {
  const out = new Map();
  for (const dot of list.querySelectorAll('.bk-chip .dot')) { const r = dot.getBoundingClientRect(); if (r.width) out.set(dot, r); }
  return out;
};
const onScreen = (r) => r.bottom >= -MARGIN && r.top <= innerHeight + MARGIN && r.right >= 0 && r.left <= innerWidth;
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  finish();
  const started = performance.now(), list = tier.querySelector('.bk-tl');
  const active = next && !phone.matches;
  const motion = animate && list && !phone.matches && !reduced.matches;
  const before = motion ? snapshot(list) : null;
  compact = next;
  tier.classList.toggle('compact', active);
  toggle.setAttribute('aria-pressed', String(active));
  toggle.title = active ? 'Show full tier view' : 'Compact tier view';
  if (!list) return;
  list.classList.remove('bk-pop');
  if (!motion || !before.size) return;
  const after = snapshot(list);
  // Balls that leave the layout (chips the full view folds behind "more") fade out where they were.
  const ghosts = document.createElement('div'); ghosts.className = 'bk-flip-ghosts'; ghosts.setAttribute('aria-hidden', 'true');
  let exits = 0;
  for (const [dot, r] of before) {
    if (after.has(dot) || !onScreen(r)) continue;
    const g = document.createElement('i');
    g.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;background-image:${dot.style.backgroundImage}`;
    ghosts.append(g); exits++;
  }
  // Start: every travelling ball drawn back where it was, before any transition is allowed. Only the balls'
  // own inline transforms change here, so the forced style pass stays small.
  const moved = [];
  for (const [dot, to] of after) {
    const from = before.get(dot);
    if (from) {
      if (!onScreen(from) && !onScreen(to)) continue;
      dot.style.transform = `translate(${(from.left - to.left).toFixed(1)}px,${(from.top - to.top).toFixed(1)}px) scale(${(from.width / to.width).toFixed(3)})`;
    } else if (onScreen(to)) { dot.style.transform = 'scale(.6)'; dot.style.opacity = '0'; }
    else continue;
    moved.push(dot);
  }
  if (exits) document.body.append(ghosts);
  void list.offsetWidth;
  // Go: one class turns the transition on and every ball heads for its new spot together.
  list.classList.add('bk-flip', 'bk-flip-run');
  for (const dot of moved) { dot.style.transform = ''; dot.style.opacity = ''; }
  if (exits) requestAnimationFrame(() => ghosts.classList.add('go'));
  const st = {list, moved, ghosts, exits, gaps: [], frame: 0, setup: performance.now() - started, timer: 0};
  flip = st;
  // Main-thread frame gaps are recorded only to report how free the page stays while the balls move.
  let last = null;
  const tick = (now) => { if (flip !== st) return; if (last !== null) st.gaps.push(now - last); last = now; st.frame = requestAnimationFrame(tick); };
  st.frame = requestAnimationFrame(tick);
  st.timer = setTimeout(() => finish('completed'), DURATION + 80);
};
if (toggle && tier) {
  setCompact(compact);
  toggle.addEventListener('click', () => { if (phone.matches) return; setCompact(!compact, true); try { localStorage.setItem('bk-tier-compact', compact ? '1' : '0'); } catch(e) {} });
  window.addEventListener('resize', () => finish('resize'));
  sec.addEventListener('input', () => finish('filter'));
  sec.addEventListener('click', e => { if (e.target.closest('[data-iside],.bk-af,.bk-more')) finish('filter'); });
  phone.addEventListener('change', () => setCompact(compact));
}
const show = (v, quiet) => {
finish('view');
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
