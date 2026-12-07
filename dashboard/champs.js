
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
const prev = views.find((x) => x.classList.contains('on')), from = box.offsetHeight;
const pair = sub === 'shelf' ? ['shelf', 'supshelf'] : ['champs', 'support'], sameKind = prev && pair.includes(prev.dataset.cv);
views.forEach((x) => { const on = x.dataset.cv === v; x.classList.toggle('on', on); x.classList.toggle('pair', pair.includes(x.dataset.cv)); x.setAttribute('aria-hidden', String(!on)); });
sec.classList.toggle('cv-shelf', sub === 'shelf'); sec.classList.toggle('sup-on', kind === 'support');
try { if (typeof dash !== 'undefined') dash.draw({champs: 'champs', shelf: 'shelf', support: 'supChamps', supshelf: 'supShelf'}[v]); } catch (e) {}
// The incoming cards cascade in each time they're shown.
const list = views.find((x) => x.dataset.cv === v).querySelector('[data-draw]');
if (!quiet && list && !matchMedia('(prefers-reduced-motion: reduce)').matches) { list.classList.remove('bk-pop'); void list.offsetWidth; list.classList.add('bk-pop'); }
// Switching Bakugan / Support keeps the card's size; only By type / Overall glides to the new height.
if (!quiet && !sameKind && from) {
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
