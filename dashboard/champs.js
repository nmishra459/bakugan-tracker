
// Top Pieces: per-attribute (or, for support pieces, per-type) champions or the overall shelf, cross-faded in place.
(() => {
const sec = document.getElementById('attribute-champions'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-cvsw button')], kbtns = [...sec.querySelectorAll('.bk-cksw button')], views = [...sec.querySelectorAll('.bk-tpv')];
const box = sec.querySelector('.bk-cvs'), firstLab = btns.find((b) => b.dataset.cv === 'champs');
let sub = 'champs', kind = 'bakugan';
try { if (localStorage.getItem('bk-cview') === 'shelf') sub = 'shelf'; if (localStorage.getItem('bk-ckind') === 'support') kind = 'support'; } catch (e) {}
const viewOf = () => (kind === 'support' ? (sub === 'shelf' ? 'supshelf' : 'support') : sub);
const show = (quiet) => {
const v = viewOf();
btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cv === sub)));
kbtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ck === kind)));
if (firstLab) firstLab.textContent = kind === 'support' ? 'By type' : 'By attribute';
// Glide the card's height from the old view to the new one instead of jumping.
const from = box.offsetHeight, prev = views.find((x) => x.classList.contains('on')), top0 = box.getBoundingClientRect().top;
views.forEach((x) => { const on = x.dataset.cv === v; x.classList.toggle('on', on); x.setAttribute('aria-hidden', String(!on)); });
// Crossfade: the old view stays where it was and fades out over the new one as it fades in.
views.forEach((x) => { if (x.classList.contains('ghost') && x !== prev) { x.classList.remove('ghost'); x.style.opacity = ''; } });
if (!quiet && prev && prev.dataset.cv !== v) { prev.classList.add('ghost'); prev.style.opacity = '1'; requestAnimationFrame(() => { prev.style.opacity = '0'; });
// Keep the fading view pinned where it was on the page, even if the filter bar above opens or closes meanwhile.
const t0 = performance.now(); cancelAnimationFrame(prev._r);
const pin = () => { prev.style.transform = `translateY(${(top0 - box.getBoundingClientRect().top).toFixed(1)}px)`; if (performance.now() - t0 < 360) prev._r = requestAnimationFrame(pin); }; pin();
clearTimeout(prev._g); prev._g = setTimeout(() => { cancelAnimationFrame(prev._r); prev.classList.remove('ghost'); prev.style.opacity = ''; prev.style.transform = ''; }, 340); }
sec.classList.toggle('cv-shelf', sub === 'shelf'); sec.classList.toggle('sup-on', kind === 'support');
try { if (typeof dash !== 'undefined') dash.draw({champs: 'champs', shelf: 'shelf', support: 'supChamps', supshelf: 'supShelf'}[v]); } catch (e) {}
if (!quiet && from) {
const to = box.offsetHeight;
box.classList.add('anim'); box.style.height = from + 'px'; void box.offsetHeight; box.style.height = to + 'px';
clearTimeout(box._t); box._t = setTimeout(() => { box.style.height = ''; box.classList.remove('anim'); }, 480);
}
if (!quiet) { try { localStorage.setItem('bk-cview', sub); localStorage.setItem('bk-ckind', kind); } catch (e) {} }
};
btns.forEach((b) => b.addEventListener('click', () => { if (sub === b.dataset.cv) return; sub = b.dataset.cv; show(); }));
kbtns.forEach((b) => b.addEventListener('click', () => { if (kind === b.dataset.ck) return; kind = b.dataset.ck; show(); }));
show(true);
})();
