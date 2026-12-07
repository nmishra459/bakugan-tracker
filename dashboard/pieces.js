
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const show = (v, quiet) => {
btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pv === v)));
views.forEach((x) => { x.hidden = x.dataset.pv !== v; });
if (!quiet) { try { localStorage.setItem('bk-pview', v); } catch (e) {} }
// Views laid out while hidden get redrawn at their real width.
try { if (typeof dash !== 'undefined') dash.draw(v === 'tiers' ? 'tierlist' : 'table'); } catch (e) {}
if (!quiet && window.bkCascade) window.bkCascade(v === 'tiers' ? sec.querySelector('.bk-tl[data-draw=tierlist]') : sec.querySelector('tbody[data-draw=table]'));
};
btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.pv)));
let saved = null; try { saved = localStorage.getItem('bk-pview'); } catch (e) {}
if (saved && btns.some((b) => b.dataset.pv === saved) && saved !== 'tiers') show(saved, true);
})();
