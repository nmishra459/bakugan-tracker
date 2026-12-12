{
const {AC, TYPES, multi, paintIcons, PLURAL, money, motion, art, rowsOf, mk, order, sum} = window.bkSupportViews;

// ---- Champions, Support side, Overall: search plus type, attribute and accent filters ----
const csec = document.getElementById('attribute-champions'), cq = document.getElementById('bk-csq');
const cdraw = () => { paintIcons(csec); dash.draw('supShelf'); };
const ctype = multi(csec ? [...csec.querySelectorAll('[data-ctype]')] : [], 'ctype', cdraw), cattr = multi(csec ? [...csec.querySelectorAll('[data-cattr]')] : [], 'cattr', cdraw), cacc = multi(csec ? [...csec.querySelectorAll('[data-cacc]')] : [], 'cacc', cdraw);
if (cq) cq.addEventListener('input', cdraw);
const cpass = (r) => { const q = (cq && cq.value || '').trim().toLowerCase();
return (!ctype.size || ctype.has(r.type)) && (!cattr.size || cattr.has(r.attribute)) && (!cacc.size || cacc.has(r.accent)) && (!q || [r.name, r.type, r.season, r.attribute, r.accent, r.notes, r.diecast ? 'diecast' : ''].join(' ').toLowerCase().includes(q)); };
const cfw = csec && csec.querySelector('.bk-cfw');
if (cfw) new MutationObserver(() => { const on = csec.classList.contains('sup-on') && csec.classList.contains('cv-shelf'); cfw.setAttribute('aria-hidden', String(!on)); cfw.inert = !on; if (on) paintIcons(csec); }).observe(csec, {attributes: true, attributeFilter: ['class']});
const cempty = (el) => el.replaceChildren(mk('p', 'bk-sempty', 'Nothing matches these filters.'));
// ---- Champions, Support side: the five most valuable of each type ----
dash.draw('supChamps', (el) => {
const rs0 = rowsOf(); if (!rs0) return;
const signature = JSON.stringify(rs0);
if (el.__champSignature === signature && el.childElementCount) return;
el.__champSignature = signature;
el.classList.remove('dash-skeleton'); if (motion) el.classList.add('bk-pop');
const rs = rs0;
// Cards cascade in left to right each time this view is shown, like the Bakugan champions.
el.classList.toggle('bk-pop', motion);
const TC = window.BK_SUP.color;
const types = TYPES.filter((t) => rs.some((r) => r.type === t)).sort((a, b) => sum(rs.filter((r) => r.type === b)) - sum(rs.filter((r) => r.type === a)));
if (!types.length) { el.replaceChildren(mk('p', 'bk-sempty', 'Add pieces to the Support tab of the sheet and they show up here.')); return; }
el.replaceChildren(...types.map((t) => {
const all = rs.filter((r) => r.type === t).sort(order), top = all.slice(0, 5), max = top[0].value || 1;
const card = mk('article', 'bk-champ bk-schamp'); card.style.setProperty('--c', TC[t]); card.style.setProperty('--d', (types.indexOf(t) * 90) + 'ms');
const head = mk('header'), orb = mk('div', 'orb bk-sorb'); orb.style.setProperty('--oc', top[0].type === 'BakuNano' ? '#4a505c' : (AC[top[0].attribute] || '#8b96ab')); orb.innerHTML = art(top[0]);
const info = mk('div'); info.append(mk('h3', null, PLURAL[t]));
const tot = mk('div', 'tot'); const tb = mk('b', null, money(sum(all))); tot.append(tb, ' across ' + all.length + ' pieces'); info.append(tot);
head.append(orb, info);
const ol = mk('ol');
top.forEach((r, i) => {
const li = mk('li'); li.append(mk('span', 'rk', String(i + 1)));
const nm = mk('span', 'nm', r.name); const ex = [r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · '); if (ex) nm.append(mk('small', null, ex));
const bar = mk('div', 'bk-bar'), fill = mk('i'); fill.style.width = ((r.value || 0) / max * 100).toFixed(1) + '%'; fill.style.background = TC[t]; bar.append(fill);
li.append(nm, mk('span', 'pr', r.value == null ? '—' : money(r.value)), mk('span'), bar);
li.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)); ol.append(li);
});
card.append(head, ol); return card;
}));
});

// ---- Champions, Support side, Overall: the 12 priciest (or cheapest) support pieces ----
const ssb = document.getElementById('bk-ssort');
if (ssb) ssb.addEventListener('click', () => setTimeout(() => dash.draw('supShelf'), 0));
dash.draw('supShelf', (el) => {
const rs0 = rowsOf(); if (!rs0) return;
const rs = rs0.filter(cpass);
const low = !!(ssb && ssb.classList.contains('low'));
const signature = JSON.stringify([low, rs]);
if (el.__shelfSignature === signature && el.childElementCount) return;
el.__shelfSignature = signature;
el.classList.remove('dash-skeleton'); if (motion) el.classList.add('bk-pop');
if (rs0.length && !rs.length) { cempty(el); return; }
const list = rs.filter((r) => r.value != null).sort((a, b) => (low ? a.value - b.value : b.value - a.value) || a.name.localeCompare(b.name)).slice(0, 12);
if (!list.length) { el.replaceChildren(mk('p', 'bk-sempty', 'Add prices to the Support tab of the sheet and the priciest show up here.')); return; }
el.replaceChildren(...list.map((r, i) => {
const card = mk('div', 'bk-piece'); card.style.setProperty('--c', r.type === 'BakuNano' ? '#8b96ab' : (AC[r.attribute] || '#8b96ab')); card.style.setProperty('--d', (i * 70) + 'ms'); card.style.setProperty('--i', i);
const orb = mk('div', 'orb bk-sorb'); orb.style.setProperty('--oc', r.type === 'BakuNano' ? '#4a505c' : (AC[r.attribute] || '#8b96ab')); orb.innerHTML = art(r);
const ft = mk('div', 'ft', [r.type, r.attribute, r.accent, r.diecast ? 'Diecast' : ''].filter(Boolean).join(' · ')); ft.title = ft.textContent;
card.append(orb, mk('div', 'rk', '#' + (i + 1)), mk('div', 'nm', r.name), ft, mk('div', 'pr', money(r.value)));
card.tabIndex = 0; card.addEventListener('click', (ev) => window.bkOpen && window.bkOpen(r, ev)); card.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') window.bkOpen && window.bkOpen(r, null); });
return card;
}));
});
}
