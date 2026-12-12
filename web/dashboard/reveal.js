
{
// Every section fades and rises in once, as it scrolls into view.
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduce && 'IntersectionObserver' in window) {
const root = document.querySelector('.bk');
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), {rootMargin: '0px 0px -6% 0px', threshold: 0.04});
const watch = (n) => { if (!n.classList.contains('in')) io.observe(n); };
const sel = '#collection > .bk-sec, #collection > .bk-grid > .bk-card, .bk-wsec';
if (root) {
root.classList.add('bk-rv');
root.querySelectorAll(sel).forEach(watch);
const g = document.getElementById('wish-gallery');
if (g) new MutationObserver(() => g.querySelectorAll('.bk-wsec').forEach(watch)).observe(g, {childList: true});
// Safety: never leave a section hidden.
setTimeout(() => root.querySelectorAll(sel).forEach((n) => { const b = n.getBoundingClientRect(); if (b.top < innerHeight && b.bottom > 0) n.classList.add('in'); }), 2500);
}
}
}
