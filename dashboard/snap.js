
// Save any section, or a piece card, as a PNG: the element is redrawn into an image at twice its size on the page's
// background, with a little room around it, then offered as a download.
{
const pad = 28;
const stamp = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const skip = (n) => !(n.classList && (n.classList.contains('bk-snap') || n.classList.contains('bk-export') || n.classList.contains('bk-tc-links') || n.classList.contains('bk-tc-x') || n.classList.contains('bk-tc-view')));
const snap = async (node, title, btn) => {
const lib = window.htmlToImage; if (!lib || !node || (btn && btn.classList.contains('busy'))) return;
if (btn) btn.classList.add('busy');
try {
const root = document.querySelector('.bk') || document.body, bg = getComputedStyle(root).getPropertyValue('--bg').trim() || getComputedStyle(root).backgroundColor;
const w = node.offsetWidth, h = node.offsetHeight;
const blob = await lib.toBlob(node, {pixelRatio: 2, backgroundColor: bg, filter: skip, width: w + pad * 2, height: h + pad * 2,
style: {margin: pad + 'px', transform: 'none', left: '0', top: '0', position: 'relative', animation: 'none'}});
if (!blob) throw new Error('empty');
const name = 'bakugan-' + slug(title) + '-' + stamp() + '.png';
const dl = await runtimeUse('downloads');
if (dl) await dl.save({filename: name, data: blob});
else { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
} catch (e) { console.warn('Image export failed', e); }
finally { if (btn) btn.classList.remove('busy'); }
};
const runtimeUse = (n) => runtime.use(n);
window.bkSnap = snap;
document.querySelectorAll('.bk-snap[data-snap]').forEach((b) => b.addEventListener('click', () => {
const sec = document.getElementById(b.dataset.snap); const h = sec && sec.querySelector('h2');
snap(sec, h ? h.textContent : b.dataset.snap, b);
}));
}
