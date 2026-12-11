{
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const local = window.bkCollectionPersistence;
const ABBR = {'Battle Brawlers': 'BB', 'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Mechtanium Surge': 'MS'};
const ATTR_C = {Pyrus: '#ff5a3d', Darkus: '#9b6bff', Aquos: '#3b8cff', Ventus: '#2fd07a', Subterra: '#d08a3e', Haos: '#ffc425'};
const SEAS_C = {'Battle Brawlers': '#ff8a1f', 'New Vestroia': '#3cc49a', 'Gundalian Invaders': '#9b6bff', 'Mechtanium Surge': '#a9b4c4'};
const TYPE_C = window.BK_SUP.color;
const colorOf = (k, v) => (k === 'type' ? TYPE_C[v] : (window.bk && window.bk.C && window.bk.C[v]) || (k === 'season' ? SEAS_C[v] : ATTR_C[v]) || '#8b96ab');
// Types and accents show the same symbols as the filters; attributes and seasons a colour dot.
const swatch = (k, v) => { const i = mk('i');
if (k === 'type' && window.bkSupportArt) { i.className = 'sym'; i.innerHTML = window.bkSupportArt({type: v}).split('#8b96ab').join(TYPE_C[v]).split('#4a505c').join(TYPE_C[v]); }
else if (k === 'accent' && window.bkMetalIcon) { i.className = 'sym'; i.innerHTML = window.bkMetalIcon(v); }
else i.style.background = colorOf(k, v);
return i; };
const shown = (k, v) => (k === 'season' ? ABBR[v] || v : v);

// One picker menu at a time. Clicking or tabbing anywhere else, scrolling the table or pressing Esc closes it.
let menu = null;
const closeMenu = () => { document.querySelectorAll('.bk-ed-menu').forEach((m) => m.remove()); if (menu && menu.__for) menu.__for.setAttribute('aria-expanded', 'false'); menu = null; };
const outside = (e) => { if (menu && !menu.contains(e.target) && !(menu.__for && menu.__for.contains(e.target))) closeMenu(); };
window.addEventListener('pointerdown', outside, true);
window.addEventListener('focusin', outside, true);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) { const b = menu.__for; closeMenu(); if (b) b.focus(); } }, true);
window.addEventListener('scroll', closeMenu, {passive: true, capture: true});
window.addEventListener('resize', closeMenu);
const openMenu = (btn, col, cur, pick) => {
const host = btn.closest('.bk-ed'); if (!host) return;
const again = menu && menu.__for === btn; closeMenu(); if (again) return;
const m = mk('div', 'bk-ed-menu'); m.setAttribute('role', 'listbox'); m.__for = btn; btn.setAttribute('aria-expanded', 'true');
const items = col.opts.map((o) => {
const it = mk('button', 'bk-ed-opt' + (o === cur ? ' on' : '')); it.type = 'button'; it.setAttribute('role', 'option'); it.setAttribute('aria-selected', String(o === cur));
if (o) { it.append(swatch(col.k, o), mk('span', null, o)); if (col.k === 'season') it.append(mk('b', 'ab', ABBR[o])); } else it.append(mk('span', 'none', 'None'));
it.addEventListener('click', () => { closeMenu(); pick(o); btn.focus(); });
it.addEventListener('keydown', (e) => { const i = items.indexOf(it);
if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); } });
return it;
});
m.append(...items); host.append(m); menu = m;
const hb = host.getBoundingClientRect(), bb = btn.getBoundingClientRect();
const below = window.innerHeight - bb.bottom > m.offsetHeight + 12;
m.style.left = Math.min(bb.left - hb.left, hb.width - Math.max(170, bb.width) - 4) + 'px'; m.style.minWidth = Math.max(170, bb.width) + 'px';
m.style.top = (below ? bb.bottom - hb.top + 4 : bb.top - hb.top - m.offsetHeight - 4) + 'px';
(items.find((x) => x.classList.contains('on')) || items[0]).focus({preventScroll: true});
};
const field = (col, val, onCommit) => {
let el;
if (col.bool) {
// Diecast: a square tick box that writes TRUE / FALSE back to the sheet's checkbox.
el = mk('button', 'bk-ed-in bk-ed-tick'); el.type = 'button'; el.setAttribute('role', 'checkbox');
const set = (on) => { el.dataset.val = on ? 'TRUE' : 'FALSE'; el.setAttribute('aria-checked', String(on)); el.textContent = on ? '✓' : ''; };
set(val === true || val === 'TRUE');
el.addEventListener('click', () => { const on = el.dataset.val !== 'TRUE'; set(on); onCommit(on ? 'TRUE' : 'FALSE', el); });
el.setAttribute('aria-label', col.label); return el;
}
if (col.opts) {
// A dark, quiet picker (the browser's own dropdown can't be styled): a button that opens a small menu of options with their colour.
el = mk('button', 'bk-ed-in bk-ed-pick' + (col.k === 'season' ? ' sea' : '')); el.type = 'button'; el.setAttribute('aria-haspopup', 'listbox'); el.setAttribute('aria-expanded', 'false');
const paint = (v) => { el.replaceChildren(); if (v) { el.append(swatch(col.k, v), mk('span', null, shown(col.k, v))); el.title = v; } else { el.append(mk('span', 'none', '—')); el.title = ''; } el.dataset.val = v; };
paint(val || '');
el.addEventListener('click', () => openMenu(el, col, el.dataset.val, (v) => { if (v === el.dataset.val) return; paint(v); onCommit(v, el); }));
}
else {
el = mk('input', 'bk-ed-in'); el.type = 'text'; el.value = val; el.spellcheck = false; el.autocomplete = 'off';
if (col.k === 'value') { el.inputMode = 'decimal'; el.classList.add('num'); }
el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !el.closest('.bk-ed-new')) el.blur(); if (e.key === 'Escape' && !el.closest('.bk-ed-new')) { el.value = el.dataset.orig; el.blur(); } });
el.addEventListener('change', () => { if (el.value !== el.dataset.orig) onCommit(el.value, el); });
}
el.dataset.orig = val; el.setAttribute('aria-label', col.label);
// Without a local persistence adapter or authorized connector, editing is read-only.
if (document.querySelector('.bk-static') && !local) { if (el.tagName === 'INPUT') el.readOnly = true; else { el.tabIndex = -1; el.setAttribute('aria-disabled', 'true'); } el.classList.add('ro'); }
return el;
};
window.bkEditorFields = Object.freeze({field,closeMenu});
}
