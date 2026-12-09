
{
// Wishlist rows come live from the Wishlist tab of the inventory sheet.
dash.loader('wishlist', {description: 'Reads the Wishlist tab: one row per photo, with its section, status (Wanted or Got) and photo link.',
fn: ({answer}) => {
const v = (answer && (answer.values || (answer.content && answer.content.values))) || [];
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const t = (x) => String(x == null ? '' : x).trim();
const rows = v.slice(1).map((r) => ({id: t(r[0]), section: t(r[1]), group: t(r[2]) || 'Figures', kind: /card/i.test(t(r[3])) ? 'card' : 'fig',
tag: t(r[4]), image: t(r[5]), status: /^got/i.test(t(r[6])) ? 'Got' : 'Wanted', name: t(r[7])}))
.filter((r) => r.id && r.section).map((r) => ({...r, section_id: slug(r.section)}));
return {columns: ['id', 'section_id', 'section', 'group', 'kind', 'tag', 'image', 'status', 'name'], rows};
}});

dash.calc('wishSections', {title: 'Wishlist sections', description: 'Each wishlist section in sheet order, with how many photos are still wanted.', inputs: ['wishlist'],
fn: (photos) => {
const out = []; const at = new Map();
photos.forEach((p) => {
if (!at.has(p.section_id)) { at.set(p.section_id, out.length); out.push({section_id: p.section_id, section: p.section, group: p.group, kind: p.kind, photos: 0}); }
if (p.status !== 'Got') out[at.get(p.section_id)].photos++;
});
// Pending goes first, then the sheet's order.
return out.filter((x) => x.section_id === 'pending').concat(out.filter((x) => x.section_id !== 'pending'));
}});
dash.calc('wishCounts', {title: 'Wishlist totals', description: 'Figures and cards still wanted, and how many have been got.', inputs: ['wishlist'],
fn: (photos) => [{figures: photos.filter((p) => p.kind === 'fig' && p.status !== 'Got').length,
cards: photos.filter((p) => p.kind === 'card' && p.status !== 'Got').length, got: photos.filter((p) => p.status === 'Got').length}]});

// Tabs: Collection, Wishlist and Inventory are pages of this dashboard.
// Switching pages cross-fades in place: the old page is lifted out of the flow where it stands and fades out
// while the new one fades in over the same spot, so nothing slides or jumps.
const tabMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
let tabTimer = 0, leaving = null, tabGeneration = 0;
// A page that has been shown once is never thrown away again: when left, it is set aside with content-visibility,
// which keeps its layout and drawings ready, so coming back is instant instead of rebuilding every chart.
const isOn = (p) => !p.hidden && !p.classList.contains('bk-off') && !p.classList.contains('bk-ghost');
const off = (p) => { p.classList.add('bk-off'); p.setAttribute('aria-hidden', 'true'); p.inert = true; };
const on = (p) => { p.hidden = false; p.classList.remove('bk-off'); p.removeAttribute('aria-hidden'); p.inert = false; if (window.bkFlushDraws) window.bkFlushDraws(); };
const settle = (p) => { if (!p) return; p.classList.remove('bk-leave', 'bk-ghost'); p.style.top = p.style.left = p.style.width = ''; };
const showTab = (name, scroll) => {
const pages = [...document.querySelectorAll('.bk-page')];
const generation = ++tabGeneration;
clearTimeout(tabTimer); if (leaving) { off(leaving); settle(leaving); leaving = null; }
pages.forEach(p=>p.classList.remove('bk-enter'));
const cur = pages.find(isOn), nxt = pages.find((p) => p.id === name);
document.querySelectorAll('.bk-tab').forEach((t) => { t.setAttribute('aria-selected', String(t.dataset.tab === name)); });
if (dash.setLink) dash.setLink(name);
if (scroll) document.querySelectorAll('.bk-tabs').forEach((n) => { if (n.getBoundingClientRect().top < 0) n.scrollIntoView({block: 'start'}); });
if (!tabMotion || !cur || !nxt || cur === nxt) { pages.forEach((p) => { if (p.id === name) on(p); else if (!p.hidden) off(p); settle(p); }); return; }
// Lift the old page out of the flow without it moving: place it, then measure where it landed and correct by the
// difference, since the box it is positioned against can sit anywhere in the viewer.
const was = cur.getBoundingClientRect();
cur.classList.add('bk-ghost'); cur.inert = true; cur.setAttribute('aria-hidden','true'); cur.style.top = '0px'; cur.style.left = '0px'; cur.style.width = was.width + 'px';
const now = cur.getBoundingClientRect();
cur.style.top = (was.top - now.top) + 'px'; cur.style.left = (was.left - now.left) + 'px';
nxt.classList.add('bk-enter'); on(nxt);
requestAnimationFrame(() => requestAnimationFrame(() => { if(generation!==tabGeneration)return; cur.classList.add('bk-leave'); nxt.classList.remove('bk-enter'); }));
leaving = cur;
tabTimer = setTimeout(() => { off(cur); settle(cur); leaving = null; }, 260);
};
document.querySelectorAll('.bk-tab').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab, true)));
{ const h = (location.hash || '').replace('#', ''); if (h === 'wishlist' || h === 'config') showTab(h, false); }

// Photo size, remembered per viewer.
const setSize = (s) => {
document.querySelectorAll('#wishlist').forEach((w) => { w.classList.remove('sz-s', 'sz-l'); if (s !== 'm') w.classList.add('sz-' + s); });
document.querySelectorAll('[data-wsize]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wsize === s)));
try { localStorage.setItem('bk-wsize', s); } catch (e) {}
if (window.bkWLayout) window.bkWLayout();
};
document.querySelectorAll('[data-wsize]').forEach((b) => b.addEventListener('click', () => setSize(b.dataset.wsize)));
try { const s = localStorage.getItem('bk-wsize'); if (s === 's' || s === 'l') setSize(s); } catch (e) {}
}
