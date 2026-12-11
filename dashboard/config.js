
{
// Inventory editor: local builds use transactional storage; the legacy dashboard uses Google Sheets.
// The table is built once per tab and data version. Search, the delete check and adding a row change it in place,
// so typing and clicking stay instant; saves go out in the background and the page catches up a few seconds later.
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', GS = 'Google Sheets';
const TABS = [
// B2: the standard-size balls. The id stays 'priced' so saved links and data keep working.
{id: 'priced', name: 'B2', label: 'B2', sheetId: 101, season: true},
{id: 'b1', name: 'B1', label: 'B1', sheetId: 103},
{id: 'bakutech', name: 'BakuTech', label: 'BakuTech', sheetId: 104},
{id: 'support', name: 'Support', label: 'Support', sheetId: 9100, support: true}];
const ATTRS = ['', 'Pyrus', 'Darkus', 'Aquos', 'Ventus', 'Subterra', 'Haos'];
const SEASONS = ['', ...window.bkSchema.seasons.filter((x) => x !== 'BakuTech')];
const ABBR = {'Battle Brawlers': 'BB', 'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Mechtanium Surge': 'MS'};
// Sheet columns: A #, B Bakugan, C Attribute, D Finish / Edition, E Notes, F Value, G Season (B2 only, from the Seasons tab).
const COLS = [{k: 'bakugan', c: 'B', label: 'Bakugan'}, {k: 'attribute', c: 'C', label: 'Attribute', opts: ATTRS},
{k: 'finish', c: 'D', label: 'Finish / Edition'}, {k: 'notes', c: 'E', label: 'Notes'}, {k: 'value', c: 'F', label: 'Value'},
{k: 'season', c: 'G', label: 'Season', opts: SEASONS, onlySeason: true}];
// Support columns: A #, B Name, C Type, D Season, E Attribute, F Accent, G Est. Value, H Notes (a diecast piece says so in its notes).
const STYPES = window.BK_SUP.types, ACCENTS = ['', ...window.bkSchema.accents];
const SCOLS = [{k: 'name', c: 'B', label: 'Name'}, {k: 'type', c: 'C', label: 'Type', opts: STYPES}, {k: 'attribute', c: 'E', label: 'Attribute', opts: ATTRS},
{k: 'accent', c: 'F', label: 'Accent', opts: ACCENTS}, {k: 'season', c: 'D', label: 'Season', opts: SEASONS},
{k: 'value', c: 'G', label: 'Value'}, {k: 'notes', c: 'H', label: 'Notes'}];
const colsOf = (t) => (t.support ? SCOLS : COLS.filter((c) => !c.onlySeason || t.season));
const nameOf = (r) => r.bakugan || r.name || '';
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const E = {tab: 'priced', q: '', msg: null};
const local = window.bkCollectionPersistence;
let localBusy = false;
let paintHistory = ()=>{};
const localRow = (t,id) => bkBackup.export().datasets[t.id].values.find((r,i)=>i>0&&String(r[0])===String(id));
const localWrite = async (op, expected) => {
 if(localBusy)throw Error('Another change is saving. Retry.');
 if(!local?.ready())throw Error('Local collection storage is unavailable.');
 localBusy=true;paintHistory();
 try {await local.edit([op],expected);say('Saved locally.');}
 finally {localBusy=false;paintHistory();dash.draw('editor');}
};
let mcpP = null;
const call = async (tool, input) => {
const m = await (mcpP = mcpP || runtime.use('mcp'));
if (!m) throw {code: 'not_granted'};
const r = await m.callTool(GS, tool, input, {cache: false});
return r && r.payload !== undefined ? r.payload : r;
};
// Warm the connector up as soon as the tab is first opened, so the first save doesn't wait on it.
const warm = () => { if (!mcpP) mcpP = runtime.use('mcp'); };
const why = (e) => {
const c = e && e.code;
if (c === 'needs_reauth') return 'Reconnect Google Sheets in Settings → Connectors, then try again.';
if (c === 'server_not_connected' || c === 'selection_required') return 'Add the Google Sheets connector in Settings → Connectors to edit here.';
if (c === 'not_in_manifest' || c === 'approval_required') return 'Google Sheets needs your OK for this page. Try again and allow it.';
if (c === 'not_granted' || c === 'capability_disabled' || c === 'capability_removed') return 'Editing isn’t available in this view.';
return 'Didn’t save' + (e && typeof e.message === 'string' && e.message.length < 140 ? ': ' + e.message : '.');
};
const tabOf = (id) => TABS.find((t) => t.id === id);
const cellOut = (k, v) => (k === 'diecast' ? (v === true || v === 'TRUE' ? 'TRUE' : 'FALSE') : k === 'value' ? (String(v).trim() === '' ? '' : '$' + String(v).replace(/[$,\s]/g, '')) : String(v).trim());
const say = (text, bad) => { E.msg = text ? {text, bad: !!bad} : null; document.querySelectorAll('.bk-ed-msg').forEach((m) => { m.textContent = text || ''; m.classList.toggle('bad', !!bad); m.hidden = !text; }); };
const editing = () => { const a = document.activeElement, h = document.querySelector('.bk-ed'); return !!(a && h && h.contains(a) && a.matches('input:not(.bk-ed-q)')); };

// Reloading a tab redraws the whole dashboard, so it waits until edits pause and nobody is typing in a cell.
const due = new Set(); let rt = 0;
const resync = (ids, wait) => {
(ids || TABS.map((t) => t.id)).forEach((x) => due.add(x));
clearTimeout(rt);
rt = setTimeout(function go() { if (editing()) { rt = setTimeout(go, 1500); return; } due.forEach((x) => dash.refresh(x)); due.clear(); }, wait == null ? 3000 : wait);
};

// Saves run one after another, so a quick run of edits can't land out of order.
let queue = Promise.resolve();
const enqueue = (fn) => (queue = queue.then(fn, fn));

// A B2 piece's season isn't stored on its row: column G is filled by a formula from the Seasons tab, by name, and any
// value typed into G would break that formula for every row. So a season is saved against the name on the Seasons tab.
const setSeason = async (name, season) => {
const v = (await call('get_values', {spreadsheetId: SHEET, range: 'Seasons!A:A'})) || {};
const rows = v.values || (v.content && v.content.values) || [];
const i = rows.findIndex((r, j) => j > 0 && r && String(r[0]).trim().toLowerCase() === name.trim().toLowerCase());
if (i > 0) await call('update_values', {spreadsheetId: SHEET, range: 'Seasons!B' + (i + 1), values: [[season]]});
else if (season) await call('append_values', {spreadsheetId: SHEET, range: 'Seasons!A1', values: [[name.trim(), season]]});
};
const save = (t, row, k, val, el, id) => {
const col = colsOf(t).find((c) => c.k === k);
if(local){
 const original=el.dataset.orig, expected=Number(el.dataset.revision);
 const current=localRow(t,id);
 if(!current){say('Record no longer exists.',true);return;}
 const next=current.slice();next[col.c.charCodeAt(0)-65]=cellOut(k,val);
 el.classList.add('busy');
 return localWrite({type:'update',dataset:t.id,id:String(id),row:next},expected).then(()=>{
  el.dataset.orig=val;el.dataset.revision=String(local.revision());el.classList.add('ok');
 }).catch(e=>{el.classList.add('bad');say(e.message,true);if(el.tagName==='INPUT')el.value=original;else{delete cache[t.id];dash.draw('editor');}}).finally(()=>el.classList.remove('busy'));
}
el.classList.remove('ok', 'bad'); el.classList.add('busy'); el.dataset.orig = val;
return enqueue(async () => {
try {
if (t.season && k === 'season') { const r = (dash.data(t.id).data || []).find((x) => x.row === row); if (!r) throw {code: 'gone'}; await setSeason(r.bakugan, val); }
else await call('update_values', {spreadsheetId: SHEET, range: `'${t.name}'!${col.c}${row}`, values: [[cellOut(k, val)]]});
el.classList.remove('busy'); el.classList.add('ok'); setTimeout(() => el.classList.remove('ok'), 1400);
resync([t.id]);
} catch (e) { el.classList.remove('busy'); el.classList.add('bad'); say(why(e), true); }
});
};

const addRow = (t, vals, btn, tr) => {
const nm = String(t.support ? vals.name : vals.bakugan).trim();
if (!nm) { say('Give the piece a name first.', true); return; }
btn.disabled = true; btn.textContent = 'Saving…';
if(local){
 const rows=bkBackup.export().datasets[t.id].values;
 const id=String(Math.max(0,...rows.slice(1).map(r=>Number(r[0])||0))+1);
 const row=window.bkSchema.headers[t.id].map(()=> '');row[0]=id;
 colsOf(t).forEach(c=>row[c.c.charCodeAt(0)-65]=cellOut(c.k,vals[c.k]??''));
 return localWrite({type:'insert',dataset:t.id,id,row},local.revision()).then(()=>{tr.remove();setAdding(false);}).catch(e=>{btn.disabled=false;btn.textContent='Save';say(e.message,true);});
}
return enqueue(async () => {
try {
const d = dash.data(t.id), next = d3.max(d.status === 'ok' ? d.data : [], (r) => r.num || 0) + 1 || 1;
// One cell per sheet column, by letter; A is the running number.
const row = [String(next)]; colsOf(t).forEach((c) => { row[c.c.charCodeAt(0) - 65] = cellOut(c.k, vals[c.k] == null ? '' : vals[c.k]); });
for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = '';
if (t.season) { row.length = 6; if (vals.season) await setSeason(nm, vals.season); }
await call('append_values', {spreadsheetId: SHEET, range: `'${t.name}'!A1`, values: [row]});
tr.remove(); setAdding(false);
say('Added ' + nm + ' to ' + t.label + '.'); resync([t.id], 600);
} catch (e) { btn.disabled = false; btn.textContent = 'Save'; say(why(e), true); }
});
};

const delRow = (t, r, btn, tr) => {
btn.disabled = true; tr.classList.add('gone');
if(local)return localWrite({type:'delete',dataset:t.id,id:String(r.num)},Number(tr.dataset.revision)).catch(e=>{btn.disabled=false;tr.classList.remove('gone');say(e.message,true);});
return enqueue(async () => {
try {
await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{deleteDimension: {range: {sheetId: t.sheetId, dimension: 'ROWS', startIndex: r.row - 1, endIndex: r.row}}}]});
say('Removed ' + nameOf(r) + '.'); resync([t.id], 300);
} catch (e) { btn.disabled = false; tr.classList.remove('gone'); say(why(e), true); }
});
};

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

// ---- the table ----
const cache = {}; // per tab: {key, tbody, rows: [{tr, text}]}
const keyOf = (d) => d.data.map((r) => [r.row, r.num, r.bakugan, r.name, r.type, r.attribute, r.accent, r.diecast, r.finish, r.notes, r.value, r.season].join('\u0001')).join('\u0002');
let ui = null, setAdding = () => {};
const applyFilter = () => {
if (!ui) return;
const c = cache[E.tab], q = E.q.trim().toLowerCase(); let n = 0;
if (c) c.rows.forEach((x) => { const hit = !q || x.text.includes(q); x.tr.hidden = !hit; if (hit) n++; });
const d = dash.data(E.tab), t = tabOf(E.tab);
ui.foot.textContent = d.status === 'ok' ? (q ? `${n} of ${d.data.length} pieces in ${t.label}` : `${d.data.length} pieces in ${t.label}`) : d.status === 'loading' ? 'Loading…' : 'This tab didn’t load.';
};
// Switching tabs cross-fades the table in place: a still copy of the old table is pinned exactly over it and fades
// out while the new one fades in underneath.
const fadeSwap = () => {
if (!ui || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
const wrap = ui.tbl.parentElement; if (!wrap || !wrap.offsetParent) return;
document.querySelectorAll('.bk-ed-ghost').forEach((g) => g.remove());
const r = wrap.getBoundingClientRect(), g = wrap.cloneNode(true);
g.classList.add('bk-ed-ghost'); g.setAttribute('aria-hidden', 'true'); g.querySelectorAll('input,select,button').forEach((x) => { x.tabIndex = -1; });
Object.assign(g.style, {position: 'fixed', left: '0px', top: '0px', width: r.width + 'px', height: r.height + 'px', margin: '0', pointerEvents: 'none', overflow: 'hidden'});
wrap.parentElement.append(g);
const n = g.getBoundingClientRect(); g.style.left = (r.left - n.left) + 'px'; g.style.top = (r.top - n.top) + 'px';
g.scrollTop = wrap.scrollTop; g.scrollLeft = wrap.scrollLeft;
wrap.classList.add('bk-ed-in0'); void wrap.offsetWidth;
requestAnimationFrame(() => { wrap.classList.remove('bk-ed-in0'); g.classList.add('bye'); });
setTimeout(() => g.remove(), 320);
};
const buildBody = (t, d) => {
const cols = colsOf(t);
const tb = mk('tbody'), rows = [];
d.data.forEach((r) => {
const tr = mk('tr'); if(local)tr.dataset.revision=String(local.revision()); tr.append(mk('td', 'n', r.num == null ? '' : String(r.num)));
// A B2 row noting another size or line (a 36 mm BakuBlaster, say) is marked for a look rather than moved.
const odd = t.id === 'priced' && /\b\d{2}\s?mm\b|bakublaster|bakutech/i.test([r.finish, r.notes].join(' '));
if (odd) { tr.classList.add('bk-ed-odd'); tr.title = 'Not a standard B2 size: check where this belongs'; }
cols.forEach((c) => { const td = mk('td', c.k === 'value' ? 'num' : c.k === 'season' ? 'sea' : null);
const v = c.k === 'value' ? (r.value == null ? '' : '$' + r.value) : c.bool ? !!r[c.k] : (r[c.k] || '');
if (c.bool) td.className = 'tick';
const f=field(c,v,(nv,f)=>save(t,r.row,c.k,nv,f,r.num));if(local){f.dataset.revision=String(local.revision());f.addEventListener('focus',()=>{if(Number(f.dataset.revision)!==local.revision()&&f.value===f.dataset.orig)dash.draw('editor');});}td.append(f);tr.append(td); });
const td = mk('td', 'x'), del = mk('button', 'bk-ed-del', '×'); del.type = 'button'; del.setAttribute('aria-label', 'Delete ' + nameOf(r));
// Delete asks once: the × turns into "Delete" for a few seconds.
let tm = 0;
del.addEventListener('click', () => {
if (del.classList.contains('armed')) { clearTimeout(tm); delRow(t, r, del, tr); return; }
tb.querySelectorAll('.bk-ed-del.armed').forEach((b) => { b.classList.remove('armed'); b.textContent = '×'; });
del.classList.add('armed'); del.textContent = 'Delete'; del.setAttribute('aria-label', 'Confirm delete ' + nameOf(r));
clearTimeout(tm); tm = setTimeout(() => { del.classList.remove('armed'); del.textContent = '×'; del.setAttribute('aria-label', 'Delete ' + nameOf(r)); }, 3500);
});
td.append(del); tr.append(td); tb.append(tr);
rows.push({tr, text: [r.num, nameOf(r), r.type, r.accent, r.diecast ? 'diecast' : '', r.attribute, r.finish, r.notes, r.season, ABBR[r.season]].join(' ').toLowerCase()});
});
return {tbody: tb, rows};
};
const headOf = (t) => {
const cols = colsOf(t), hr = mk('tr');
hr.append(mk('th', 'n', '#'), ...cols.map((c) => mk('th', c.k === 'value' ? 'num' : c.k === 'season' ? 'sea' : c.bool ? 'tick' : null, c.k === 'season' ? 'Szn' : c.bool ? 'Die' : c.label)), mk('th', 'x'));
const th = mk('thead'); th.append(hr); return th;
};

dash.draw('editor', {
mount: (el) => {
warm();
// Rows aren't rebuilt while a cell is being edited; they catch up when it's left.
el.addEventListener('focusout', () => setTimeout(() => { if (!editing() && el.dataset.stale) { delete el.dataset.stale; dash.draw('editor'); } }, 0));
// While this tab is open, pick up edits made in the Sheet every minute (just the tab on show).
const tick = setInterval(() => { const pg = document.getElementById('config'); if (pg && !pg.hidden && !pg.classList.contains('bk-off') && !document.hidden && !editing()) resync([E.tab], 0); }, 60000);
// The bar and table frame are built once and kept, so search keeps its focus and nothing flickers.
const bar = mk('div', 'bk-ed-bar');
const seg = mk('div', 'bk-fmode bk-ed-tabs'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Sheet tab');
const tabBtns = TABS.map((x) => { const b = mk('button'); b.type = 'button'; b.dataset.tab = x.id; b.append(mk('span', null, x.label), mk('span', 'n'));
b.addEventListener('click', () => { if (E.tab === x.id) return; E.tab = x.id; closeMenu(); setAdding(false); qi.placeholder = 'Search ' + x.label; dash.draw('editor'); }); seg.append(b); return b; });
const qi = mk('input', 'bk-ed-q'); qi.type = 'search'; qi.placeholder = 'Search ' + tabOf(E.tab).label; qi.value = E.q; qi.setAttribute('aria-label', 'Search'); qi.autocomplete = 'off';
qi.addEventListener('input', () => { E.q = qi.value; applyFilter(); });
const add = mk('button', 'bk-ed-add', '+ Add piece'); add.type = 'button';
const sync = mk('button', 'bk-ed-sync'); sync.type = 'button'; sync.title = 'Pull the latest from Google Sheets';
sync.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9M4 5v4h4M4 13a8 8 0 0 0 14.3 4.9M20 19v-4h-4"/></svg>';
const syncTxt = mk('span', null, 'Sync'); sync.append(syncTxt);
sync.addEventListener('click', () => resync(null, 0));
const open = mk('a', 'bk-ed-open', 'Sheet ↗'); open.href = 'https://docs.google.com/spreadsheets/d/' + SHEET + '/edit'; open.target = '_blank'; open.rel = 'noopener';
bar.append(seg, qi, add, sync, open);
if(local){
 const historyButton=(label,path)=>{
  const b=mk('button','bk-ed-history');b.type='button';b.title=label;b.setAttribute('aria-label',label);
  b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+path+'"/></svg>';return b;
 };
 const undo=historyButton('Undo','M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12'),redo=historyButton('Redo','m15 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12');
 const paint=()=>{undo.disabled=localBusy||!local.canUndo();redo.disabled=localBusy||!local.canRedo();};
 paintHistory=paint;
 const travel=async dir=>{if(localBusy)return;localBusy=true;paint();try{await local[dir]();say(dir==='undo'?'Change undone.':'Change redone.');}catch(e){say(e.message,true);}finally{localBusy=false;paint();dash.draw('editor');}};
 undo.onclick=()=>travel('undo');redo.onclick=()=>travel('redo');
 bar.append(undo,redo);paint();window.addEventListener('bk:collection-refresh',paint);
}
const msg = mk('p', 'bk-ed-msg'); msg.setAttribute('role', 'status'); msg.hidden = true;
const wrap = mk('div', 'bk-ed-wrap'), tbl = mk('table', 'bk-ed-t');
wrap.append(tbl);
const foot = mk('p', 'bk-ed-foot');
const footerRow = mk('div', 'bk-ed-footer-row');
const settings = el.closest('#config')?.querySelector('.bk-collection-settings');
footerRow.append(foot);
if (settings) footerRow.append(settings);
el.replaceChildren(bar, msg, wrap, footerRow);
// Adding puts one blank row at the top of the table; Save or × takes it away.
let newTr = null;
setAdding = (on) => {
add.disabled = on;
if (!on) { if (newTr) newTr.remove(); newTr = null; return; }
const t = tabOf(E.tab), cols = colsOf(t);
const tr = mk('tr', 'bk-ed-new'), vals = t.support ? {name: '', type: 'Trap', attribute: '', accent: '', value: '', season: '', notes: ''} : {bakugan: '', attribute: '', finish: '', notes: '', value: '', season: ''};
tr.append(mk('td', 'n', 'New'));
cols.forEach((c) => { const td = mk('td', c.k === 'season' ? 'sea' : c.bool ? 'tick' : null), f = field(c, c.opts ? vals[c.k] || '' : c.bool ? false : '', (v) => { vals[c.k] = v; }); if (!c.opts) f.addEventListener('input', () => { vals[c.k] = f.value; }); td.append(f); tr.append(td); });
const td = mk('td', 'x'), ok = mk('button', 'bk-ed-save', 'Save'), no = mk('button', 'bk-ed-cancel', '×'); ok.type = no.type = 'button'; no.setAttribute('aria-label', 'Cancel');
tr.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();if(!ok.disabled)addRow(t,vals,ok,tr);}if(e.key==='Escape'){e.preventDefault();setAdding(false);}});
ok.addEventListener('click', () => addRow(t, vals, ok, tr)); no.addEventListener('click', () => setAdding(false));
td.append(ok, no); tr.append(td);
const tb = tbl.querySelector('tbody'); if (tb) tb.prepend(tr); newTr = tr;
const f0 = tr.querySelector('.bk-ed-in'); if (f0) f0.focus();
};
add.addEventListener('click', () => setAdding(true));
wrap.addEventListener('scroll', closeMenu, {passive: true});
ui = {tabBtns, qi, syncTxt, msg, tbl, foot, tab: null};
return {tick};
},
update: (el, st) => {
if (!ui) return;
const t = tabOf(E.tab), d = dash.data(t.id);
TABS.forEach((x, i) => { const b = ui.tabBtns[i], dd = dash.data(x.id); b.setAttribute('aria-pressed', String(x.id === E.tab)); b.querySelector('.n').textContent = dd.status === 'ok' ? String(dd.data.length) : ''; });
ui.syncTxt.textContent = TABS.some((x) => dash.data(x.id).refreshing) ? 'Syncing…' : 'Sync';
if (E.msg) { ui.msg.textContent = E.msg.text; ui.msg.classList.toggle('bad', E.msg.bad); ui.msg.hidden = false; }
// Don't swap rows out from under a cell someone is typing in.
if (editing() && ui.tab === t.id) { el.dataset.stale = '1'; return; }
if (d.status === 'ok') {
const key = keyOf(d)+(local?'|'+local.revision():'');
if (!cache[t.id] || cache[t.id].key !== key) cache[t.id] = {key, ...buildBody(t, d)};
const c = cache[t.id];
if (ui.tab !== t.id || ui.tbl.querySelector('tbody') !== c.tbody) {
const keepNew = ui.tab === t.id ? ui.tbl.querySelector('.bk-ed-new') : null;
closeMenu();
if (ui.tab && ui.tab !== t.id) fadeSwap();
ui.tbl.replaceChildren(headOf(t), c.tbody); ui.tbl.classList.toggle('sup', !!t.support);
if (keepNew) c.tbody.prepend(keepNew);
ui.tab = t.id;
}
} else if (ui.tab !== t.id) { if (ui.tab) fadeSwap(); ui.tbl.replaceChildren(headOf(t), mk('tbody')); ui.tbl.classList.toggle('sup', !!t.support); ui.tab = t.id; }
applyFilter();
},
unmount: (el, st) => { clearInterval(st && st.tick); ui = null; }
});
}
