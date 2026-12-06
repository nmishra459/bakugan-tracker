
{
// Edit tab: change the inventory here and it is written straight to the Google Sheet; edits made in the Sheet flow back in.
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', GS = 'Google Sheets';
const TABS = [
{id: 'priced', name: 'Priced', label: 'Priced', sheetId: 101, season: true},
{id: 'b1', name: 'B1', label: 'B1', sheetId: 103},
{id: 'bakutech', name: 'BakuTech', label: 'BakuTech', sheetId: 104}];
const ATTRS = ['', 'Pyrus', 'Darkus', 'Aquos', 'Ventus', 'Subterra', 'Haos'];
const SEASONS = ['', 'Battle Brawlers', 'New Vestroia', 'Gundalian Invaders', 'Mechtanium Surge'];
// Sheet columns: A #, B Bakugan, C Attribute, D Finish / Edition, E Notes, F Value, G Season (Priced only).
const COLS = [{k: 'bakugan', c: 'B', label: 'Bakugan'}, {k: 'attribute', c: 'C', label: 'Attribute', opts: ATTRS},
{k: 'finish', c: 'D', label: 'Finish / Edition'}, {k: 'notes', c: 'E', label: 'Notes'}, {k: 'value', c: 'F', label: 'Value'},
{k: 'season', c: 'G', label: 'Season', opts: SEASONS, onlySeason: true}];
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const E = {tab: 'priced', q: '', adding: false, synced: 0, msg: null, armed: null};
let mcpP = null;
const call = async (tool, input) => {
const m = await (mcpP = mcpP || runtime.use('mcp'));
if (!m) throw {code: 'not_granted'};
const r = await m.callTool(GS, tool, input, {cache: false});
return r && r.payload !== undefined ? r.payload : r;
};
const why = (e) => {
const c = e && e.code;
if (c === 'needs_reauth') return 'Reconnect Google Sheets in Settings → Connectors, then try again.';
if (c === 'server_not_connected' || c === 'selection_required') return 'Add the Google Sheets connector in Settings → Connectors to edit here.';
if (c === 'not_in_manifest' || c === 'approval_required') return 'Google Sheets needs your OK for this page. Try again and allow it.';
if (c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') return 'Editing isn’t available in this view.';
return 'Didn’t save' + (e && typeof e.message === 'string' && e.message.length < 140 ? ': ' + e.message : '.');
};
const tabOf = (id) => TABS.find((t) => t.id === id);
const cellOut = (k, v) => (k === 'value' ? (String(v).trim() === '' ? '' : '$' + String(v).replace(/[$,\s]/g, '')) : String(v).trim());
const say = (text, bad) => { E.msg = text ? {text, bad: !!bad} : null; document.querySelectorAll('.bk-ed-msg').forEach((m) => { m.textContent = text || ''; m.classList.toggle('bad', !!bad); m.hidden = !text; }); };
// After a write, pull the tab again (debounced) so the Collection and Wishlist pages catch up.
let rt = 0;
const resync = (id) => { clearTimeout(rt); rt = setTimeout(() => { (id ? [id] : TABS.map((t) => t.id)).forEach((x) => dash.refresh(x)); E.synced = Date.now(); }, 900); };

const save = async (t, row, k, val, el) => {
const col = COLS.find((c) => c.k === k);
el.classList.remove('ok', 'bad'); el.classList.add('busy');
try {
await call('update_values', {spreadsheetId: SHEET, range: `'${t.name}'!${col.c}${row}`, values: [[cellOut(k, val)]]});
el.classList.remove('busy'); el.classList.add('ok'); setTimeout(() => el.classList.remove('ok'), 1400);
el.dataset.orig = val; resync(t.id);
} catch (e) { el.classList.remove('busy'); el.classList.add('bad'); say(why(e), true); }
};

const addRow = async (t, vals, btn) => {
if (!vals.bakugan.trim()) { say('Give the piece a name first.', true); return; }
btn.disabled = true; btn.textContent = 'Saving…';
try {
const d = dash.data(t.id), next = d3.max(d.status === 'ok' ? d.data : [], (r) => r.num || 0) + 1 || 1;
const row = [String(next), vals.bakugan.trim(), vals.attribute, vals.finish.trim(), vals.notes.trim(), cellOut('value', vals.value)];
if (t.season) row.push(vals.season);
await call('append_values', {spreadsheetId: SHEET, range: `'${t.name}'!A1`, values: [row]});
E.adding = false; say('Added ' + vals.bakugan.trim() + ' to ' + t.name + '.'); resync(t.id); dash.draw('editor');
} catch (e) { btn.disabled = false; btn.textContent = 'Save'; say(why(e), true); }
};

const delRow = async (t, r, btn) => {
btn.disabled = true;
try {
await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{deleteDimension: {range: {sheetId: t.sheetId, dimension: 'ROWS', startIndex: r.row - 1, endIndex: r.row}}}]});
say('Removed ' + r.bakugan + '.'); E.armed = null; resync(t.id);
} catch (e) { btn.disabled = false; say(why(e), true); }
};

const ATTR_C = {Pyrus: '#ff5a3d', Darkus: '#9b6bff', Aquos: '#3b8cff', Ventus: '#2fd07a', Subterra: '#d08a3e', Haos: '#ffc425'};
const SEAS_C = {'Battle Brawlers': '#ff8a1f', 'New Vestroia': '#3cc49a', 'Gundalian Invaders': '#9b6bff', 'Mechtanium Surge': '#a9b4c4'};
const colorOf = (k, v) => ((window.bk && window.bk.C && window.bk.C[v]) || (k === 'season' ? SEAS_C[v] : ATTR_C[v]) || '#8b96ab');
let menu = null;
const closeMenu = () => { if (menu) { menu.remove(); menu = null; } };
const openMenu = (btn, col, cur, pick) => {
const host = btn.closest('.bk-ed'); if (!host) return;
const again = menu && menu.__for === btn; closeMenu(); if (again) return;
const m = mk('div', 'bk-ed-menu'); m.setAttribute('role', 'listbox'); m.__for = btn;
const items = col.opts.map((o) => {
const it = mk('button', 'bk-ed-opt' + (o === cur ? ' on' : '')); it.type = 'button'; it.setAttribute('role', 'option'); it.setAttribute('aria-selected', String(o === cur));
if (o) { const dot = mk('i'); dot.style.background = colorOf(col.k, o); it.append(dot, mk('span', null, o)); } else it.append(mk('span', 'none', 'None'));
it.addEventListener('click', () => { closeMenu(); pick(o); btn.focus(); });
it.addEventListener('keydown', (e) => { const i = items.indexOf(it);
if (e.key === 'ArrowDown') { e.preventDefault(); (items[i + 1] || items[0]).focus(); }
if (e.key === 'ArrowUp') { e.preventDefault(); (items[i - 1] || items[items.length - 1]).focus(); }
if (e.key === 'Escape') { closeMenu(); btn.focus(); } });
return it;
});
m.append(...items); host.append(m);
const hb = host.getBoundingClientRect(), bb = btn.getBoundingClientRect();
const below = window.innerHeight - bb.bottom > m.offsetHeight + 12;
m.style.left = (bb.left - hb.left) + 'px'; m.style.minWidth = Math.max(170, bb.width) + 'px';
m.style.top = (below ? bb.bottom - hb.top + 4 : bb.top - hb.top - m.offsetHeight - 4) + 'px';
(items.find((x) => x.classList.contains('on')) || items[0]).focus();
};
document.addEventListener('pointerdown', (e) => { if (menu && !menu.contains(e.target) && e.target !== menu.__for && !menu.__for.contains(e.target)) closeMenu(); });
const field = (col, val, onCommit) => {
let el;
if (col.opts) {
// A dark, quiet picker (the browser's own dropdown can't be styled): a button that opens a small menu of options with their colour.
el = mk('button', 'bk-ed-in bk-ed-pick'); el.type = 'button'; el.setAttribute('aria-haspopup', 'listbox');
const paint = (v) => { el.replaceChildren(); if (v) { const dot = mk('i'); dot.style.background = colorOf(col.k, v); el.append(dot, mk('span', null, v)); } else el.append(mk('span', 'none', '—')); el.dataset.val = v; };
paint(col.opts.includes(val) ? val : '');
el.addEventListener('click', () => openMenu(el, col, el.dataset.val, (v) => { if (v === el.dataset.val) return; paint(v); onCommit(v, el); }));
}
else {
el = mk('input', 'bk-ed-in'); el.type = 'text'; el.value = val; el.spellcheck = false;
if (col.k === 'value') { el.inputMode = 'decimal'; el.classList.add('num'); }
el.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.blur(); if (e.key === 'Escape') { el.value = el.dataset.orig; el.blur(); } });
el.addEventListener('change', () => { if (el.value !== el.dataset.orig) onCommit(el.value, el); });
}
el.dataset.orig = val; el.setAttribute('aria-label', col.label);
return el;
};

dash.draw('editor', {
mount: (el) => {
// Keep a typed value: rows aren't rebuilt while a field is being edited; they catch up when it's left.
el.addEventListener('focusout', () => setTimeout(() => { if (!el.contains(document.activeElement) && el.dataset.stale) { delete el.dataset.stale; dash.draw('editor'); } }, 0));
// While this tab is open, pick up edits made in the Sheet every minute.
const tick = setInterval(() => { const pg = document.getElementById('config'); if (pg && !pg.hidden && !document.hidden) resync(); }, 60000);
return {tick, key: ''};
},
update: (el, st) => {
const t = tabOf(E.tab), d = dash.data(t.id);
if (el.contains(document.activeElement) && st.key) { el.dataset.stale = '1'; return; }
const cols = COLS.filter((c) => !c.onlySeason || t.season);
const q = E.q.toLowerCase();
const rows = d.status === 'ok' ? d.data.filter((r) => !q || [r.bakugan, r.attribute, r.finish, r.notes, r.season].join(' ').toLowerCase().includes(q)) : [];
st.key = '';
// Bar: tab picker, search, add, sync.
const bar = mk('div', 'bk-ed-bar');
const seg = mk('div', 'bk-fmode bk-ed-tabs'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Sheet tab');
TABS.forEach((x) => { const dd = dash.data(x.id), b = mk('button', null, x.label); b.type = 'button'; b.setAttribute('aria-pressed', String(x.id === E.tab));
if (dd.status === 'ok') b.append(mk('span', 'n', String(dd.data.length)));
b.addEventListener('click', () => { E.tab = x.id; E.adding = false; E.armed = null; dash.draw('editor'); }); seg.append(b); });
const qi = mk('input', 'bk-ed-q'); qi.type = 'search'; qi.placeholder = 'Search ' + t.name; qi.value = E.q; qi.setAttribute('aria-label', 'Search');
qi.addEventListener('input', () => { E.q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { const pos = qi.selectionStart; dash.draw('editor'); const nq = el.querySelector('.bk-ed-q'); if (nq) { nq.focus(); nq.setSelectionRange(pos, pos); } }, 180); });
const add = mk('button', 'bk-ed-add', '+ Add piece'); add.type = 'button'; add.disabled = E.adding;
add.addEventListener('click', () => { E.adding = true; dash.draw('editor'); setTimeout(() => { const f = el.querySelector('.bk-ed-new .bk-ed-in'); if (f) f.focus(); }, 30); });
const sync = mk('button', 'bk-ed-sync'); sync.type = 'button'; sync.title = 'Pull the latest from Google Sheets';
sync.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9M4 5v4h4M4 13a8 8 0 0 0 14.3 4.9M20 19v-4h-4"/></svg>';
sync.append(mk('span', null, d.refreshing ? 'Syncing…' : 'Sync'));
sync.addEventListener('click', () => { TABS.forEach((x) => dash.refresh(x.id)); E.synced = Date.now(); });
const open = mk('a', 'bk-ed-open', 'Sheet ↗'); open.href = 'https://docs.google.com/spreadsheets/d/' + SHEET + '/edit'; open.target = '_blank'; open.rel = 'noopener';
bar.append(seg, qi, add, sync, open);
const msg = mk('p', 'bk-ed-msg'); msg.setAttribute('role', 'status'); msg.hidden = !E.msg; if (E.msg) { msg.textContent = E.msg.text; msg.classList.toggle('bad', E.msg.bad); }
// Table.
const wrap = mk('div', 'bk-ed-wrap'), tbl = mk('table', 'bk-ed-t'), thead = mk('thead'), hr = mk('tr');
hr.append(mk('th', 'n', '#'), ...cols.map((c) => mk('th', c.k === 'value' ? 'num' : null, c.label)), mk('th', 'x'));
thead.append(hr);
const tb = mk('tbody');
if (E.adding) {
const tr = mk('tr', 'bk-ed-new'), vals = {bakugan: '', attribute: '', finish: '', notes: '', value: '', season: ''};
tr.append(mk('td', 'n', 'New'));
cols.forEach((c) => { const td = mk('td'), f = field(c, '', (v) => { vals[c.k] = v; }); if (!c.opts) { f.addEventListener('input', () => { vals[c.k] = f.value; }); } td.append(f); tr.append(td); });
const td = mk('td', 'x'), ok = mk('button', 'bk-ed-save', 'Save'), no = mk('button', 'bk-ed-cancel', '×'); ok.type = no.type = 'button'; no.setAttribute('aria-label', 'Cancel');
ok.addEventListener('click', () => addRow(t, vals, ok)); no.addEventListener('click', () => { E.adding = false; dash.draw('editor'); });
td.append(ok, no); tr.append(td); tb.append(tr);
}
rows.forEach((r) => {
const tr = mk('tr'); tr.append(mk('td', 'n', r.num == null ? '' : String(r.num)));
cols.forEach((c) => { const td = mk('td', c.k === 'value' ? 'num' : null);
const v = c.k === 'value' ? (r.value == null ? '' : '$' + r.value) : (r[c.k] || '');
td.append(field(c, v, (nv, f) => save(t, r.row, c.k, nv, f))); tr.append(td); });
const td = mk('td', 'x'), del = mk('button', 'bk-ed-del'); del.type = 'button';
const armed = E.armed === t.id + ':' + r.row;
del.textContent = armed ? 'Delete' : '×'; del.classList.toggle('armed', armed); del.setAttribute('aria-label', armed ? 'Confirm delete ' + r.bakugan : 'Delete ' + r.bakugan);
del.addEventListener('click', () => { if (armed) delRow(t, r, del); else { E.armed = t.id + ':' + r.row; dash.draw('editor'); clearTimeout(E.at); E.at = setTimeout(() => { E.armed = null; dash.draw('editor'); }, 3500); } });
td.append(del); tr.append(td); tb.append(tr);
});
tbl.append(thead, tb); wrap.append(tbl);
const foot = mk('p', 'bk-ed-foot', d.status === 'ok' ? `${rows.length} of ${d.data.length} pieces in ${t.name}` : d.status === 'loading' ? 'Loading…' : 'This tab didn’t load.');
closeMenu(); el.replaceChildren(bar, msg, wrap, foot);
wrap.addEventListener('scroll', closeMenu, {passive: true});
st.key = 'built';
},
unmount: (el, st) => clearInterval(st && st.tick)
});
}

