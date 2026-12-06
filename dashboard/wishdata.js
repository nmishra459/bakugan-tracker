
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

// Tabs: Collection and Wishlist are two pages of this dashboard.
// Switching pages: the old page fades down and out, then the new one fades up in.
const tabMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: no-preference)').matches : true;
let tabTimer = 0;
const showTab = (name, scroll) => {
const pages = [...document.querySelectorAll('.bk-page')];
const cur = pages.find((p) => !p.hidden), nxt = pages.find((p) => p.id === name);
document.querySelectorAll('.bk-tab').forEach((t) => { t.setAttribute('aria-selected', String(t.dataset.tab === name)); });
if (dash.setLink) dash.setLink(name);
const swap = () => {
pages.forEach((p) => { p.hidden = p.id !== name; p.classList.remove('bk-leave'); });
if (scroll) document.querySelectorAll('.bk-tabs').forEach((n) => { if (n.getBoundingClientRect().top < 0) n.scrollIntoView({block: 'start'}); });
if (tabMotion && nxt) { nxt.classList.add('bk-enter'); requestAnimationFrame(() => requestAnimationFrame(() => nxt.classList.remove('bk-enter'))); }
};
clearTimeout(tabTimer);
if (!tabMotion || !cur || cur === nxt) { swap(); return; }
cur.classList.add('bk-leave');
tabTimer = setTimeout(swap, 120);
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
