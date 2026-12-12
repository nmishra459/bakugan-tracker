
// Top Pieces: per-attribute (or, for support pieces, per-type) champions or the overall shelf, cross-faded in place.
(() => {
const sec = document.getElementById('attribute-champions'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-cvsw button')], kbtns = [...sec.querySelectorAll('.bk-cksw button')], views = [...sec.querySelectorAll('.bk-tpv')];
const box = sec.querySelector('.bk-cvs'), firstLab = btns.find((b) => b.dataset.cv === 'champs');
let sub = 'champs', kind = 'bakugan';
try { if (localStorage.getItem('bk-cview') === 'shelf') sub = 'shelf'; if(localStorage.getItem('bk-ckind')==='support')kind='support'; } catch (e) {}
const M=window.bkPowerMetric;
const viewOf = () => (kind === 'support' ? (sub === 'shelf' ? 'supshelf' : 'support') : sub);
const show=(quiet,metricChanged=false)=>{
const v = viewOf();
btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cv === sub)));
kbtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ck === kind)));
if (firstLab) firstLab.textContent = kind === 'support' ? 'By type' : 'By attribute';
// Glide the card's height from the old view to the new one instead of jumping.
const prev = views.find((x) => x.classList.contains('on')), from = box.getBoundingClientRect().height;
const next = views.find((x) => x.dataset.cv === v);
const animate=(!quiet||metricChanged)&&from>0&&(prev!==next||metricChanged)&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
clearTimeout(box._t);
box.classList.remove('anim'); box.style.height = ''; box.style.transition = 'none';
views.forEach((x) => { const on = x === next; x.classList.toggle('on', on); x.classList.toggle('pair',animate&&prev!==next&&x===prev); x.setAttribute('aria-hidden', String(!on)); x.inert = !on; });
sec.classList.toggle('cv-shelf', sub === 'shelf'); sec.classList.toggle('sup-on', kind === 'support');const power=kind==='bakugan'&&M.get('showcase')==='power';const sort=sec.querySelector('#bk-ssort');if(sort){sort.querySelector('.hi').textContent=power?'Strongest':'Priciest';sort.querySelector('.lo').textContent=power?'Weakest':'Cheapest';const low=sort.classList.contains('low');sort.setAttribute('aria-label',power?(low?'Showing weakest first. Switch to strongest':'Showing strongest first. Switch to weakest'):(low?'Showing cheapest first. Switch to priciest':'Showing priciest first. Switch to cheapest'));}
try { if (typeof dash !== 'undefined') dash.draw({champs: 'champs', shelf: 'shelf', support: 'supChamps', supshelf: 'supShelf'}[v]); } catch (e) {}
// The incoming cards cascade in each time they're shown.
const list = views.find((x) => x.dataset.cv === v).querySelector('[data-draw]');
if (!quiet && list && !matchMedia('(prefers-reduced-motion: reduce)').matches) { list.classList.remove('bk-pop'); void list.offsetWidth; list.classList.add('bk-pop'); }
// Only the active view contributes to height; the departing view fades out as an overlay.
if (animate) {
const to = next.getBoundingClientRect().height;
box.style.height = from + 'px'; box.classList.add('anim'); void box.offsetHeight;
box.style.transition = ''; box.style.height = to + 'px';
box._t = setTimeout(() => { box.style.height = ''; box.classList.remove('anim'); views.forEach((x) => x.classList.remove('pair')); }, 480);
} else { box.style.transition = ''; }
if (!quiet) { try { localStorage.setItem('bk-cview', sub); localStorage.setItem('bk-ckind', kind); } catch (e) {} }
};
btns.forEach((b) => b.addEventListener('click', () => { if (sub === b.dataset.cv) return; sub = b.dataset.cv; show(); }));
kbtns.forEach((b) => b.addEventListener('click', () => { if (kind === b.dataset.ck) return; kind = b.dataset.ck; show(); }));
M.bind('showcase',()=>show(true,true));
show(true);
})();
