{
const {SIX,colorOf,mk,safeImg,W,say,SUPSEC,S,catOf,typeIcon} = window.bkWishShared;
const {DEST,destOf,gotSupport,gotItem,nameItem,catItem,gotCard,removeItem} = window.bkWishEdit;
// Full-size viewer: previous / next, keys and swipes; for editors, Got it and Remove.
dash.draw('wViewer', {
mount: () => {
const st = {sec: null, id: null, y: null, mode: 'view', ac: new AbortController()};
const go = () => dash.draw('wViewer');
st.close = () => { st.sec = null; st.id = null; st.mode = 'view'; go(); };
st.step = (k) => { if (st.mode === 'got') return; st.move = k; st.mode = 'view'; go(); };
window.addEventListener('bk:wopen', (ev) => { Object.assign(st, {cat: undefined}, ev.detail, {fresh: true, mode: 'view', move: 0}); go(); }, {signal: st.ac.signal});
window.addEventListener('bk:wclose', st.close, {signal: st.ac.signal});
window.addEventListener('keydown', (ev) => {
if (!st.sec || st.mode === 'got') return;
if (ev.target && ev.target.closest && ev.target.closest('input,textarea,select')) { if (ev.key === 'Escape') ev.target.blur(); return; }
if (ev.key === 'Escape') st.close(); if (ev.key === 'ArrowRight') st.step(1); if (ev.key === 'ArrowLeft') st.step(-1);
}, {signal: st.ac.signal});
return st;
},
update: (el, st) => {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
const items = st.sec && d.status === 'ok' ? d.data.filter((p) => p.section_id === st.sec && safeImg(p.image) && (st.cat == null || catOf(p) === st.cat)) : [];
let i = items.findIndex((p) => p.id === st.id);
if (i < 0 && items.length && st.id) i = 0;
el.classList.toggle('open', items.length > 0 && i >= 0);
if (!items.length || i < 0) { el.replaceChildren(); st.formFor = null; return; }
if (st.move) { i = (i + st.move + items.length) % items.length; st.move = 0; }
const p = items[i]; st.id = p.id;
// A form someone is typing in stays as it is when data or width changes.
if (st.mode === 'got' && st.formFor === p.id && el.querySelector('form')) {
el.querySelectorAll('button').forEach((b) => { b.disabled = W.busy; });
return;
}
st.formFor = st.mode === 'got' ? p.id : null;
const secs = ss.status === 'ok' ? ss.data : [];
const back = mk('div', 'bk-wv-back'); back.addEventListener('click', () => { if (st.mode !== 'got') st.close(); });
const box = mk('div', 'bk-wv-box' + (st.fresh ? ' fresh' : '') + (st.mode === 'got' ? ' form' : ''));
box.style.setProperty('--c', colorOf(secs).get(st.sec) || 'var(--aq)');
box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', p.section + ' photo viewer');
const top = mk('div', 'bk-wv-top'); const cap = mk('div'); cap.append(mk('b', null, SUPSEC.test(p.section) ? (catOf(p) ? S.plural[catOf(p)] : 'Miscellaneous') : p.section), mk('span', null, (i + 1) + ' / ' + items.length));
const x = mk('button', 'bk-wv-x', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', st.close);
top.append(cap, x);
const stage = mk('div', 'bk-wv-stage' + (p.kind === 'card' ? ' card' : '')); const img = mk('img'); img.alt = p.section + ' photo ' + (i + 1);
// The photo is scaled to fill the stage (up or down) keeping its shape, so it never sits small inside a big white box.
const fit = () => { const w = img.naturalWidth, h = img.naturalHeight, sw = stage.clientWidth, sh = stage.clientHeight; if (!w || !h || !sw || !sh) return;
const k = Math.min(sw / w, sh / h); img.style.width = Math.round(w * k) + 'px'; img.style.height = Math.round(h * k) + 'px'; img.classList.add('on'); };
img.addEventListener('load', () => requestAnimationFrame(fit)); img.src = safeImg(p.image); stage.append(img);
if (img.complete) requestAnimationFrame(fit);
if (items.length > 1 && st.mode !== 'got') {
const pv = mk('button', 'bk-wv-nav p', '‹'); pv.type = 'button'; pv.setAttribute('aria-label', 'Previous'); pv.addEventListener('click', () => st.step(-1));
const nx = mk('button', 'bk-wv-nav n', '›'); nx.type = 'button'; nx.setAttribute('aria-label', 'Next'); nx.addEventListener('click', () => st.step(1));
stage.append(pv, nx);
let tx = null;
stage.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, {passive: true});
stage.addEventListener('touchend', (e) => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) st.step(dx < 0 ? 1 : -1); });
}
box.append(top, stage);

if (st.mode === 'got' && W.canEdit) {
const form = mk('form', 'bk-gform'); form.noValidate = false;
form.append(mk('h3', null, 'Add to your collection'));
const field = (label, input, wide) => { const l = mk('label', wide ? 'wide' : null, label); l.append(input); form.append(l); return input; };
const sup = SUPSEC.test(p.section);
const nm = field(sup ? 'Name' : 'Bakugan', Object.assign(mk('input'), {name: 'bakugan', required: true, maxLength: 60, placeholder: sup ? 'e.g. Zoompha' : 'e.g. Helios MK2', autocomplete: 'off', value: p.name || ''}));
let ty = null, ac = null;
if (sup) { ty = mk('select'); ty.name = 'type'; S.types.forEach((t) => ty.append(new Option(t, t))); ty.value = catOf(p) || 'Trap'; field('Type', ty); }
const at = mk('select'); at.name = 'attr';
[['', 'Attribute-less'], ...SIX.map((a) => [a, a])].forEach(([v, t]) => at.append(new Option(t, v)));
field('Attribute', at);
if (sup) { ac = mk('select'); ac.name = 'accent'; ['', ...window.bkSchema.accents].forEach((a) => ac.append(new Option(a || 'No accent', a))); field('Accent', ac); }
else field('Treatment', Object.assign(mk('input'), {name: 'treatment', maxLength: 40, placeholder: 'e.g. BakuGold, Translucent', autocomplete: 'off'}));
let dst = null;
if (!sup) { dst = mk('select'); dst.name = 'dest'; Object.entries(DEST).forEach(([k, v]) => dst.append(new Option(v, k))); dst.value = destOf(p); field('Goes to', dst); }
const pr = field('Price (USD)', Object.assign(mk('input'), {name: 'price', type: 'number', min: '0', step: '1', required: true, inputMode: 'numeric', placeholder: '0'}));
field('Notes', Object.assign(mk('input'), {name: 'notes', maxLength: 120, autocomplete: 'off'}), true);
const acts = mk('div', 'acts');
const cancel = mk('button', 'bk-btn ghost', 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', () => { st.mode = 'view'; dash.draw('wViewer'); });
const ok = mk('button', 'bk-btn', 'Add to collection'); ok.type = 'submit'; ok.disabled = W.busy;
acts.append(cancel, ok); form.append(acts);
form.addEventListener('submit', (ev) => {
ev.preventDefault();
const clean = (v) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim();
const f = {bakugan: clean(nm.value), attr: SIX.includes(at.value) ? at.value : '', treatment: sup ? '' : clean(form.elements.treatment.value), notes: clean(form.elements.notes.value), price: Math.round(Number(pr.value)),
type: sup && S.types.includes(ty.value) ? ty.value : '', accent: sup && ['Gold', 'Silver', 'Copper'].includes(ac.value) ? ac.value : '', dest: dst && DEST[dst.value] ? dst.value : 'priced'};
if (!f.bakugan || !Number.isFinite(f.price) || f.price < 0) { form.reportValidity(); return; }
if (/^[=+\-@]/.test(f.bakugan) || /^[=+\-@]/.test(f.treatment) || /^[=+\-@]/.test(f.notes)) { say('Names and notes can’t start with = + - or @.', true); return; }
if (sup) gotSupport(p, f); else gotItem(p, f);
});
box.append(form);
if (st.fresh || st.focusForm) requestAnimationFrame(() => nm.focus({preventScroll: false}));
st.focusForm = false;
} else {
const acts = mk('div', 'bk-wv-acts');
const status = mk('span', 'bk-wv-status');
if (p.status === 'Got') status.append('✓ Got', ' ', mk('b', null, p.name || ''));
else if (W.canEdit) {
const nmIn = Object.assign(mk('input', 'bk-wv-name'), {type: 'text', value: p.name || '', placeholder: 'Name this piece', maxLength: 60, autocomplete: 'off'});
nmIn.setAttribute('aria-label', 'Name'); nmIn.disabled = W.busy;
const save = () => { const v = nmIn.value.replace(/[\u0000-\u001f]/g, ' ').trim(); if (v === (p.name || '')) return;
if (/^[=+\-@]/.test(v)) { say('Names can’t start with = + - or @.', true); return; }
nameItem(p, v); };
nmIn.addEventListener('change', save); nmIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') nmIn.blur(); });
status.append(nmIn);
} else status.append(p.name ? mk('b', null, p.name) : 'Wanted');
acts.append(status);

if (W.canEdit && SUPSEC.test(p.section) && p.status !== 'Got') {
const cats = mk('div', 'bk-wv-cats'); cats.setAttribute('role', 'group'); cats.setAttribute('aria-label', 'Category');
S.types.forEach((t) => { const b = mk('button', 'bk-af'); b.type = 'button'; b.title = S.plural[t]; b.setAttribute('aria-label', S.plural[t]); b.setAttribute('aria-pressed', String(catOf(p) === t)); b.disabled = W.busy;
b.append(typeIcon(t)); b.addEventListener('click', () => catItem(p, catOf(p) === t ? '' : t)); cats.append(b); });
acts.append(cats);
}
if (W.canEdit) {
if (p.status !== 'Got') {
const g = mk('button', 'bk-btn', 'Got it'); g.type = 'button'; g.disabled = W.busy;
g.addEventListener('click', () => { if (p.kind === 'card') { gotCard(p); return; } st.mode = 'got'; st.focusForm = true; dash.draw('wViewer'); });
acts.append(g);
}
const confirm = st.mode === 'confirm';
const rm = mk('button', 'bk-btn danger', confirm ? 'Tap again to remove' : 'Remove'); rm.type = 'button'; rm.disabled = W.busy;
rm.addEventListener('click', () => { if (st.mode === 'confirm') { st.mode = 'view'; removeItem(p); } else { st.mode = 'confirm'; dash.draw('wViewer'); } });
acts.append(rm);
}
box.append(acts);
}
el.replaceChildren(back, box);
const host = el.parentElement, hr = host.getBoundingClientRect(), bh = box.offsetHeight || 600;
const want = (st.y != null ? st.y - hr.top : window.innerHeight / 2 - hr.top) - bh / 2;
box.style.top = Math.max(12, Math.min(want, host.scrollHeight - bh - 12)) + 'px';
if (st.fresh) { st.fresh = false; requestAnimationFrame(() => box.scrollIntoView({block: 'nearest'})); if (st.mode !== 'got') x.focus({preventScroll: true}); }
},
unmount: (el, st) => { if (st && st.ac) st.ac.abort(); }
});
}
