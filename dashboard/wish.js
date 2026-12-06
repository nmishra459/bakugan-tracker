
{
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', WISH_TAB = 1118291699, GS = 'Google Sheets';
const SIX = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'];
const int = d3.format(',');
const FIGCOL = ['--dk', '--ha', '--su', '--ve', '--py', '--aq', '--dk', '--ve', '--su'];
const CARDCOL = {'Copper Gate Cards': '#d9814a', 'Silver Gate Cards': '#c9d1dc', 'Gold Gate Cards': '#f2c14e', 'Blue Ability Cards': 'var(--aq)', 'Green Ability Cards': 'var(--ve)', 'Red Ability Cards': 'var(--py)'};
const colorOf = (secs) => { const m = new Map(); secs.forEach((s, i) => m.set(s.section_id, CARDCOL[s.section] || 'var(' + FIGCOL[i % FIGCOL.length] + ')')); return m; };
const enc = (v) => encodeURIComponent(String(v));
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const safeImg = (u) => typeof u === 'string' && (u.startsWith('/_blob/') || u.startsWith('data:image/')) ? u : '';
const short = (t) => t.replace(' Gate Cards', ' gate').replace(' Ability Cards', ' ability');
// Compact chip labels: seasons by their initials, cards as a coloured symbol under a "Gate" / "Ability" label.
const ABBR = {'Mechtanium Surge': 'MS', 'Bakutech': 'BT', 'BakuTech': 'BT', 'Battle Brawlers (B1)': 'B1', 'Battle Brawlers (B2)': 'B2', 'Battle Brawlers': 'BB',
'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Traps, Combiners, Gears, and Vehicles': 'Traps +'};
const chipOf = (sec) => /Gate Cards$/.test(sec) ? {group: 'Gate', sym: '◆'} : /Ability Cards$/.test(sec) ? {group: 'Ability', sym: '●'} : {text: ABBR[sec] || sec};

// ---- shared state for editing ----
const W = window.bkW = window.bkW || {canEdit: false, busy: false, msg: null};
const say = (text, bad) => { W.msg = text ? {text, bad: !!bad, at: Date.now()} : null; dash.draw('wToast'); };
const redrawAll = () => { dash.draw('wGallery'); dash.draw('wViewer'); };
runtime.use('user').then((u) => (u ? u.canEdit() : false)).then((ok) => { W.canEdit = !!ok; redrawAll(); }).catch(() => {});

let mcpP = null;
const call = async (tool, input) => {
const m = await (mcpP = mcpP || runtime.use('mcp'));
if (!m) throw {code: 'not_granted'};
const r = await m.callTool(GS, tool, input, {cache: false});
return r && r.payload !== undefined ? r.payload : r;
};
const vals = (p) => (p && (p.values || (p.content && p.content.values))) || [];
const why = (e) => {
const c = e && e.code;
if (c === 'needs_reauth') return 'Reconnect Google Sheets in your connector settings, then try again.';
if (c === 'server_not_connected' || c === 'selection_required') return 'Add the Google Sheets connector in your connector settings to edit the wishlist.';
if (c === 'not_in_manifest' || c === 'approval_required') return 'Google Sheets needs your OK for this page. Try again and allow it.';
if (c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') return 'Editing isn’t available in this view.';
if (c === 'server_unavailable' || c === 'upstream_error') return 'Google Sheets didn’t answer. Check the sheet before trying again.';
const m = e && typeof e.message === 'string' && e.message.length < 160 ? ': ' + e.message : '.';
return 'That didn’t save' + m;
};
const findRow = async (id) => {
const v = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!A:A'}));
const i = v.findIndex((r) => r && String(r[0]).trim() === id);
if (i < 1) throw {code: 'gone', message: 'That photo is no longer in the sheet'};
return i + 1;
};
const run = async (label, fn) => {
if (W.busy) return; W.busy = true; redrawAll(); say(label + '…');
try { await fn(); } catch (e) { say(e && e.code === 'gone' ? e.message + '.' : why(e), true); }
finally { W.busy = false; redrawAll(); }
};

// Shrink a photo before upload, as the old wishlist did.
const shrink = (file, max) => new Promise((res, rej) => {
const u = URL.createObjectURL(file); const im = new Image();
im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/webp', .85); };
im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('read')); }; im.src = u;
});

const addPhotos = (sec, files) => run('Adding ' + files.length + ' photo' + (files.length > 1 ? 's' : ''), async () => {
const assets = await runtime.use('assets');
if (!assets) throw {code: 'gone', message: 'Adding photos needs edit access to this dashboard'};
const urls = [];
for (const f of files) { const b = await shrink(f, 900); const r = await assets.upload(b); urls.push(r.url || '/_blob/' + r.id); }
const ids = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!A:A'})).map((r) => Number(String(r && r[0] || '').replace(/^W/, ''))).filter(Number.isFinite);
let n = ids.length ? Math.max(...ids) : 0;
const rows = urls.map((u) => ['W' + String(++n).padStart(3, '0'), sec.section, sec.group, sec.kind === 'card' ? 'Card' : 'Figure', '', u, 'Wanted', '']);
await call('append_values', {spreadsheetId: SHEET, range: 'Wishlist!A1', values: rows});
dash.refresh('wishlist');
say('Added ' + rows.length + ' to ' + sec.section + '.');
});

const removeItem = (p) => run('Removing', async () => {
const row = await findRow(p.id);
await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{deleteDimension: {range: {sheetId: WISH_TAB, dimension: 'ROWS', startIndex: row - 1, endIndex: row}}}]});
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist');
say('Removed from ' + p.section + '.');
});

const nameItem = (p, name) => run('Saving name', async () => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!H' + row, values: [[name]]});
dash.refresh('wishlist');
say(name ? 'Named ' + name + '.' : 'Name cleared.');
});

const gotItem = (p, f) => run('Adding to your collection', async () => {
const nums = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Priced!A:A'})).map((r) => Number(r && r[0])).filter(Number.isFinite);
const next = (nums.length ? Math.max(...nums) : 0) + 1;
await call('append_values', {spreadsheetId: SHEET, range: 'Priced!A1', values: [[next, f.bakugan, f.attr, f.treatment, f.notes, '$' + f.price]]});
try {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row + ':H' + row, values: [['Got', f.bakugan]]});
} catch (e) {
dash.refresh('priced');
throw {code: 'gone', message: f.bakugan + ' was added to the Priced tab, but the wishlist row wasn’t marked Got (' + why(e).replace(/\.$/, '') + ')'};
}
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist'); dash.refresh('priced');
say(f.bakugan + ' is in your collection at $' + f.price + '.');
});

// ---- drawings ----
const count = (name, field) => dash.draw(name, (el) => {
const d = dash.data('wishCounts');
if (d.status === 'loading') return;
el.textContent = d.status === 'ok' && d.data[0] ? int(d.data[0][field]) : '—';
});
count('wFigs', 'figures'); count('wCards', 'cards');

dash.draw('wToast', {
mount: () => ({t: null}),
update: (el, st) => {
clearTimeout(st.t);
if (!W.msg) { el.replaceChildren(); return; }
const m = W.msg; el.replaceChildren(mk('div', m.bad ? 'bad' : '', m.text));
if (!W.busy) st.t = setTimeout(() => { if (W.msg === m) { W.msg = null; el.replaceChildren(); } }, m.bad ? 9000 : 5000);
},
unmount: (el, st) => clearTimeout(st && st.t)
});

dash.draw('wJump', (el) => {
const d = dash.data('wishSections');
if (d.status !== 'ok') return;
const first = mk('option', null, 'Jump to…'); first.value = '';
el.replaceChildren(first, ...d.data.map((s) => { const o = mk('option', null, short(s.section)); o.value = 'w-' + s.section_id; return o; }));
el.onchange = () => { const t = document.getElementById(el.value); el.value = ''; if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
});

dash.draw('wChips', (el) => {
const d = dash.data('wishSections');
if (d.status !== 'ok') { el.replaceChildren(); return; }
const col = colorOf(d.data);
let lastGroup = null; const figs = mk('div', 'bk-wcrow'), cards = mk('div', 'bk-wcrow cards');
d.data.forEach((s) => {
const c = chipOf(s.section);
const out = c.group ? cards : figs;
if (c.group && c.group !== lastGroup) out.append(mk('span', 'bk-wclab', c.group));
lastGroup = c.group || null;
const b = mk('button', 'bk-wchip' + (c.sym ? ' sym' : '')); b.type = 'button'; b.style.setProperty('--c', col.get(s.section_id)); b.title = s.section;
const n = mk('b', null, int(s.photos)); n.dataset.source = 'wishSections'; n.dataset.field = 'photos'; n.dataset.where = 'section_id=' + enc(s.section_id);
if (c.sym) b.append(mk('i', c.group === 'Gate' ? 'gate' : 'abl'), n); else b.append(c.text + ' ', n);
b.setAttribute('aria-label', s.section + ', ' + s.photos + ' wanted');
b.addEventListener('click', () => {
el.querySelectorAll('.bk-wchip').forEach((c) => c.classList.toggle('on', c === b));
document.querySelectorAll('#w-' + s.section_id).forEach((t) => t.scrollIntoView({behavior: 'smooth', block: 'start'}));
});
out.append(b);
});
el.replaceChildren(...[figs, cards].filter((r) => r.childElementCount));
});

dash.draw('wGallery', (el) => {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
if (d.status === 'loading' || ss.status === 'loading') return;
el.classList.remove('dash-skeleton');
if (d.status !== 'ok' || ss.status !== 'ok') { el.textContent = d.status === 'error' ? 'The wishlist could not load.' : '—'; return; }
const col = colorOf(ss.data);
const out = []; let lastGroup = null;
ss.data.forEach((s) => {
if (s.group !== lastGroup) { lastGroup = s.group; if (s.group !== 'Figures') out.push(mk('h2', 'bk-wgroup', s.group)); }
const sec = mk('section', 'bk-card bk-sec bk-wsec'); sec.id = 'w-' + s.section_id; sec.style.setProperty('--c', col.get(s.section_id));
const head = mk('div', 'bk-wh'); const n = mk('span', 'n');
const k = mk('span', null, int(s.photos)); k.dataset.source = 'wishSections'; k.dataset.field = 'photos'; k.dataset.where = 'section_id=' + enc(s.section_id);
n.append(k, ' wanted'); head.append(mk('i', 'dot'), mk('h2', null, s.section), n);
if (W.canEdit) {
const add = mk('label', 'bk-wadd'); const inp = mk('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.disabled = W.busy;
inp.addEventListener('change', () => { const fs = [...inp.files].filter((f) => f.type.startsWith('image/')); if (fs.length) addPhotos(s, fs); });
add.append('+', inp); add.title = 'Add photos to ' + s.section; add.setAttribute('aria-label', 'Add photos to ' + s.section); head.append(add);
}
const grid = mk('div', 'bk-wgrid ' + (s.kind === 'card' ? 'card' : 'fig'));
d.data.filter((p) => p.section_id === s.section_id).forEach((p, i) => {
const src = safeImg(p.image); if (!src) return;
const got = p.status === 'Got';
const t = mk('button', 'bk-wtile' + (got ? ' got' : '')); t.type = 'button'; t.setAttribute('aria-label', s.section + ' photo ' + (i + 1) + (got ? ', got' : ''));
const img = mk('img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; t.append(img);
if (got) t.append(mk('span', 'bk-wgot', p.name || 'Got'));
else if (p.name) t.append(mk('span', 'bk-wcap', p.name));
else if (p.tag) t.append(mk('span', 'bk-wtag', p.tag));
if (p.name) t.setAttribute('aria-label', p.name + (got ? ', got' : ''));
t.addEventListener('click', (ev) => window.dispatchEvent(new CustomEvent('bk:wopen', {detail: {sec: s.section_id, id: p.id, y: ev.clientY}})));
grid.append(t);
});
sec.append(head, grid.childElementCount ? grid : mk('p', 'bk-wnone', 'No photos')); out.push(sec);
});
el.replaceChildren(...out);
wLayout(el);
});
// Tiles keep the size the grid would give them, but a section's rows are evened out and centred
// (8 photos at 6 across become 4 + 4), so no row trails off with empty space beside it.
function wLayout(root) {
(root || document).querySelectorAll('.bk-wgrid').forEach((g) => {
const W = g.parentElement ? g.parentElement.clientWidth : 0; if (!W) return;
const cs = getComputedStyle(g), gap = parseFloat(cs.columnGap) || 12, min = parseFloat(cs.getPropertyValue('--min')) || 160;
const cols = Math.max(1, Math.floor((W + gap) / (min + gap))), tw = Math.floor((W - (cols - 1) * gap) / cols * 10) / 10 - 0.5;
const n = g.childElementCount, rows = Math.ceil(n / cols), per = Math.max(1, Math.ceil(n / rows));
g.style.setProperty('--tw', tw + 'px');
g.style.maxWidth = Math.ceil(per * tw + (per - 1) * gap + 2) + 'px';
g.classList.add('bal');
// Spread the photos evenly over the rows (13 at 6 across: 5 + 4 + 4). A short row gets half a gap's worth of margin at each end, so it still breaks there and stays centred.
const kids = [...g.children]; kids.forEach((k) => { k.style.marginLeft = ''; k.style.marginRight = ''; });
if (rows > 1) { const base = Math.floor(n / rows), extra = n % rows; let at = 0;
for (let r = 0; r < rows; r++) { const c = base + (r < extra ? 1 : 0);
if (c < per && r < rows - 1) { const pad = ((per - c) * (tw + gap)) / 2 + 'px'; kids[at].style.marginLeft = pad; kids[at + c - 1].style.marginRight = pad; }
at += c; } }
});
}
window.bkWLayout = wLayout;
{ const gal = document.getElementById('wish-gallery'); let raf = 0;
if (gal && window.ResizeObserver) new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => wLayout(gal)); }).observe(gal); }

// Full-size viewer: previous / next, keys and swipes; for editors, Got it and Remove.
dash.draw('wViewer', {
mount: () => {
const st = {sec: null, id: null, y: null, mode: 'view', ac: new AbortController()};
const go = () => dash.draw('wViewer');
st.close = () => { st.sec = null; st.id = null; st.mode = 'view'; go(); };
st.step = (k) => { if (st.mode === 'got') return; st.move = k; st.mode = 'view'; go(); };
window.addEventListener('bk:wopen', (ev) => { Object.assign(st, ev.detail, {fresh: true, mode: 'view', move: 0}); go(); }, {signal: st.ac.signal});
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
const items = st.sec && d.status === 'ok' ? d.data.filter((p) => p.section_id === st.sec && safeImg(p.image)) : [];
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
const top = mk('div', 'bk-wv-top'); const cap = mk('div'); cap.append(mk('b', null, p.section), mk('span', null, (i + 1) + ' / ' + items.length));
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
const nm = field('Bakugan', Object.assign(mk('input'), {name: 'bakugan', required: true, maxLength: 60, placeholder: 'e.g. Helios MK2', autocomplete: 'off', value: p.name || ''}));
const at = mk('select'); at.name = 'attr';
[['', 'Attribute-less'], ...SIX.map((a) => [a, a])].forEach(([v, t]) => at.append(new Option(t, v)));
field('Attribute', at);
field('Treatment', Object.assign(mk('input'), {name: 'treatment', maxLength: 40, placeholder: 'e.g. BakuGold, Translucent', autocomplete: 'off'}));
const pr = field('Price (USD)', Object.assign(mk('input'), {name: 'price', type: 'number', min: '0', step: '1', required: true, inputMode: 'numeric', placeholder: '0'}));
field('Notes', Object.assign(mk('input'), {name: 'notes', maxLength: 120, autocomplete: 'off'}), true);
const acts = mk('div', 'acts');
const cancel = mk('button', 'bk-btn ghost', 'Cancel'); cancel.type = 'button'; cancel.addEventListener('click', () => { st.mode = 'view'; dash.draw('wViewer'); });
const ok = mk('button', 'bk-btn', 'Add to collection'); ok.type = 'submit'; ok.disabled = W.busy;
acts.append(cancel, ok); form.append(acts);
form.addEventListener('submit', (ev) => {
ev.preventDefault();
const clean = (v) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim();
const f = {bakugan: clean(nm.value), attr: SIX.includes(at.value) ? at.value : '', treatment: clean(form.elements.treatment.value), notes: clean(form.elements.notes.value), price: Math.round(Number(pr.value))};
if (!f.bakugan || !Number.isFinite(f.price) || f.price < 0) { form.reportValidity(); return; }
if (/^[=+\-@]/.test(f.bakugan) || /^[=+\-@]/.test(f.treatment) || /^[=+\-@]/.test(f.notes)) { say('Names and notes can’t start with = + - or @.', true); return; }
gotItem(p, f);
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
if (W.canEdit) {
if (p.status !== 'Got') {
const g = mk('button', 'bk-btn', 'Got it'); g.type = 'button'; g.disabled = W.busy;
g.addEventListener('click', () => { st.mode = 'got'; st.focusForm = true; dash.draw('wViewer'); });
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
