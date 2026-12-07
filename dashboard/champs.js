
// Top Pieces: per-attribute champions or the overall shelf, cross-faded in place.
(() => {
const sec = document.getElementById('attribute-champions'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-cvsw button')], views = [...sec.querySelectorAll('.bk-tpv')];
const box = sec.querySelector('.bk-cvs');
const show = (v, quiet) => {
btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cv === v)));
// Glide the card's height from the old view to the new one instead of jumping.
const from = box.offsetHeight;
views.forEach((x) => { const on = x.dataset.cv === v; x.classList.toggle('on', on); x.setAttribute('aria-hidden', String(!on)); });
if (!quiet && from) {
const to = box.offsetHeight;
box.classList.add('anim'); box.style.height = from + 'px'; void box.offsetHeight; box.style.height = to + 'px';
clearTimeout(box._t); box._t = setTimeout(() => { box.style.height = ''; box.classList.remove('anim'); }, 480);
}
sec.classList.toggle('cv-shelf', v === 'shelf');
if (!quiet && v !== 'support') { try { localStorage.setItem('bk-cview', v); } catch (e) {} }
try { if (typeof dash !== 'undefined') dash.draw(v === 'shelf' ? 'shelf' : v === 'support' ? 'supChamps' : 'champs'); } catch (e) {}
};
btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.cv)));
let saved = null; try { saved = localStorage.getItem('bk-cview'); } catch (e) {}
if (saved === 'shelf') show('shelf', true);
// Bakugan or Support: the support view is its own set of champions, one per type.
const kbtns = [...sec.querySelectorAll('.bk-cksw button')];
let last = saved === 'shelf' ? 'shelf' : 'champs';
btns.forEach((b) => b.addEventListener('click', () => { last = b.dataset.cv; }));
const kind = (k, quiet) => {
kbtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ck === k)));
sec.classList.toggle('sup-on', k === 'support');
if (k === 'support') { show('support', !!quiet); if (!quiet) try { localStorage.setItem('bk-ckind', 'support'); } catch (e) {} try { dash.draw('supChamps'); } catch (e) {} }
else { show(last, !!quiet); try { localStorage.setItem('bk-ckind', 'bakugan'); } catch (e) {} }
};
kbtns.forEach((b) => b.addEventListener('click', () => kind(b.dataset.ck)));
try { if (localStorage.getItem('bk-ckind') === 'support') kind('support', true); } catch (e) {}
})();
