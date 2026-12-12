
{
// Even rows: keep each card at its natural width, split the cards evenly across rows and centre the rows.
const MIN = {champs: 300, shelf: 150};
const fit = (el) => {
const host = el.parentElement; if (!host) return;
const cs = getComputedStyle(host);
// Exact (fractional) inner width, less a hair, so a row that should fit never wraps on rounding.
const W = host.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth) - 1;
const n = el.children.length;
if (W <= 0 || !n) return;
const gap = parseFloat(getComputedStyle(el).columnGap) || 14;
const min = Math.min(W, el.classList.contains('bk-champs') ? MIN.champs : (W < 520 ? 132 : MIN.shelf));
const cols = Math.min(el.classList.contains('bk-shelf') ? 6 : 99, Math.max(1, Math.floor((W + gap) / (min + gap))));
const w = (W - (cols - 1) * gap) / cols;
const rows = Math.ceil(n / Math.min(cols, n));
const per = Math.ceil(n / rows);
// Write only when something changed: any write to a drawn container makes the page redraw it.
const bw = Math.floor(w * 10) / 10 + 'px', bmax = Math.ceil(per * w + (per - 1) * gap + 1) + 'px';
if (el.style.getPropertyValue('--bw') !== bw) el.style.setProperty('--bw', bw);
if (el.style.getPropertyValue('--bmax') !== bmax) el.style.setProperty('--bmax', bmax);
if (!el.classList.contains('bk-bal')) el.classList.add('bk-bal');
};
const els = [...document.querySelectorAll('.bk-champs, .bk-shelf')];
let queued = false;
const all = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; els.forEach(fit); }); };
const ro = new ResizeObserver(all);
els.forEach((el) => {
if (el.parentElement) ro.observe(el.parentElement);
new MutationObserver(all).observe(el, {childList: true});
fit(el);
});
}
