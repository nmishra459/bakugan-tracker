
{
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', WISH_TAB = 1118291699, GS = 'Google Sheets';
const SIX = ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'];
const int = d3.format(',');
const FIGCOL = ['--dk', '--ha', '--su', '--ve', '--py', '--aq', '--dk', '--ve', '--su'];
const CARDCOL = {'Copper Gate Cards': '#d9814a', 'Silver Gate Cards': '#c9d1dc', 'Gold Gate Cards': '#f2c14e', 'Blue Ability Cards': 'var(--aq)', 'Green Ability Cards': 'var(--ve)', 'Red Ability Cards': 'var(--py)'};
const colorOf = (secs) => { const m = new Map(); secs.forEach((s, i) => m.set(s.section_id, CARDCOL[s.section] || 'var(' + FIGCOL[i % FIGCOL.length] + ')')); return m; };
const enc = (v) => encodeURIComponent(String(v));
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// Photos are the dashboard's own uploads; a static copy of the site can map them to the files it ships with.
const safeImg = (u) => typeof u === 'string' && (u.startsWith('/_blob/') || u.startsWith('data:image/')) ? (window.bkPhotoUrl ? window.bkPhotoUrl(u) : u) : '';
const short = (t) => t.replace(' Gate Cards', ' gate').replace(' Ability Cards', ' ability');
// Compact chip labels: seasons by their initials, cards as a coloured symbol under a "Gate" / "Ability" label.
const ABBR = {'Mechtanium Surge': 'MS', 'Bakutech': 'BT', 'BakuTech': 'BT', 'Battle Brawlers (B1)': 'B1', 'Battle Brawlers (B2)': 'B2', 'Battle Brawlers': 'BB',
'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Traps, Combiners, Gears, and Vehicles': 'Support'};
const chipOf = (sec) => /Gate Cards$/.test(sec) ? {group: 'Gate', sym: '◆'} : /Ability Cards$/.test(sec) ? {group: 'Ability', sym: '●'} : {text: ABBR[sec] || sec};

// ---- shared state for editing ----
const W = window.bkW = window.bkW || {canEdit: false, busy: false, msg: null};
// ---- planning (this browser only) ----
// Priorities and target prices live in this browser, as does the budget pick list. Neither touches the sheet
// or the published site, and both go into the browser backup.
const PLAN_KEY = 'bk-wishlist-plan-v1', BUDGET_KEY = 'bk-wishlist-budget-v1', PRIOS = ['High', 'Normal', 'Low'];
const readJSON = (k, fb) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' && !Array.isArray(v) ? v : fb; } catch (e) { return fb; } };
let plan = readJSON(PLAN_KEY, {});
const planOf = (id) => { const p = Object.hasOwn(plan, id) ? plan[id] : null;
return {priority: PRIOS.includes(p?.priority) ? p.priority : 'Normal', target: typeof p?.target === 'number' && Number.isFinite(p.target) && p.target >= 0 ? p.target : null}; };
const budgetIn = readJSON(BUDGET_KEY, {});
const P = {picking: false, picked: new Set(Array.isArray(budgetIn.selected) ? budgetIn.selected.filter((x) => typeof x === 'string') : []),
limit: typeof budgetIn.limit === 'number' && Number.isFinite(budgetIn.limit) && budgetIn.limit >= 0 ? budgetIn.limit : null};
const saveBudget = () => { try { localStorage.setItem(BUDGET_KEY, JSON.stringify({limit: P.limit, selected: [...P.picked]})); } catch (e) {} };
const savePlan = (id, priority, target) => {
const next = {...plan};
if (priority === 'Normal' && target === null) delete next[id]; else next[id] = {priority, target};
localStorage.setItem(PLAN_KEY, JSON.stringify(next)); plan = next;
planChanged(id);
};
// What the planner bar asks for: text, status, priority and order. List order is the sheet's order.
const query = {text: '', status: 'all', priority: 'all', sort: 'list'};
const matches = (p) => { const m = planOf(p.id), q = query.text.trim().toLowerCase();
return (!q || [p.name, p.section, p.tag, p.id].some((v) => String(v || '').toLowerCase().includes(q)))
&& (query.status === 'all' || (query.status === 'Got') === (p.status === 'Got'))
&& (query.priority === 'all' || m.priority === query.priority); };
const filtering = () => !!query.text.trim() || query.status !== 'all' || query.priority !== 'all';
const rank = (p) => { const m = planOf(p.id); return query.sort === 'priority' ? [PRIOS.indexOf(m.priority), m.target === null ? 1 : 0, -(m.target || 0)]
: query.sort === 'price' ? [m.target === null ? 1 : 0, -(m.target || 0), PRIOS.indexOf(m.priority)] : []; };
const ordered = (list) => { if (query.sort === 'list') return list; const at = new Map(list.map((p, i) => [p, i]));
return list.slice().sort((a, b) => { const x = rank(a), y = rank(b); for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] - y[i]; return at.get(a) - at.get(b); }); };
// Photos can be dragged only when the gallery shows the full list in its own order.
const dragOff = () => !!W.busy || filtering() || query.sort !== 'list' || P.picking;
const syncDrag = () => (window.bkWSorts || []).forEach((x) => x.option('disabled', dragOff()));
// A wishlist name that matches a mold already in the collection, attribute words aside. Only a hint: the same
// mold comes in many attributes, finishes and sizes, so nothing is ever marked got from it.
const ATTRW = /\b(pyrus|aquos|darkus|haos|subterra|ventus)\b/gi;
const moldKey = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(ATTRW, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
const ownedLike = (p) => {
if (!p.name || p.status === 'Got') return '';
const k = moldKey(p.name); if (k.length < 3) return '';
const hits = [], a = dash.data('all'), sp = dash.data('support');
if (a.status === 'ok') a.data.forEach((r) => { if (moldKey(r.bakugan) === k) hits.push([r.attribute, r.tab === 'Priced' ? 'B2' : r.tab, r.finish]); });
if (sp.status === 'ok') sp.data.forEach((r) => { if (moldKey(r.name) === k) hits.push([r.attribute, r.type, r.accent]); });
if (!hits.length) return '';
return 'Possibly owned: ' + hits.slice(0, 4).map((h) => h.filter(Boolean).join(' ')).join(', ') + (hits.length > 4 ? ' and ' + (hits.length - 4) + ' more' : '');
};
const say = (text, bad) => { W.msg = text ? {text, bad: !!bad, at: Date.now()} : null; dash.draw('wToast'); };
// Photos can't be dragged while a save is running.
const redrawAll = () => { syncDrag(); dash.draw('wGallery'); dash.draw('wViewer'); };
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
if (c === 'needs_reauth') return 'Reconnect Google Sheets in Settings → Connectors, then try again.';
if (c === 'server_not_connected' || c === 'selection_required') return 'Add the Google Sheets connector in Settings → Connectors to edit the wishlist.';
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

const addPhotos = (sec, files, cat) => run('Adding ' + files.length + ' photo' + (files.length > 1 ? 's' : ''), async () => {
const assets = await runtime.use('assets');
if (!assets) throw {code: 'gone', message: 'Adding photos needs edit access to this dashboard'};
const urls = [];
for (const f of files) { const b = await shrink(f, 900); const r = await assets.upload(b); urls.push(r.url || '/_blob/' + r.id); }
const ids = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!A:A'})).map((r) => Number(String(r && r[0] || '').replace(/^W/, ''))).filter(Number.isFinite);
let n = ids.length ? Math.max(...ids) : 0;
const rows = urls.map((u) => ['W' + String(++n).padStart(3, '0'), sec.section, sec.group, sec.kind === 'card' ? 'Card' : 'Figure', cat || '', u, 'Wanted', '']);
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

const catItem = (p, cat) => run('Saving category', async () => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!E' + row, values: [[cat]]});
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist');
say(cat ? 'Filed under ' + S.plural[cat] + '.' : 'Moved to To sort.');
});

const nameItem = (p, name) => run('Saving name', async () => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!H' + row, values: [[name]]});
dash.refresh('wishlist');
say(name ? 'Named ' + name + '.' : 'Name cleared.');
});

const SUP_SEASON = {Trap: 'New Vestroia', 'Battle Gear': 'Gundalian Invaders', 'Mobile Assault': 'Gundalian Invaders', BakuNano: 'Mechtanium Surge', 'Battle Suit': 'Mechtanium Surge', Mechtogan: 'Mechtanium Surge'};
const markGot = async (p, name) => { const row = await findRow(p.id); await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row + ':H' + row, values: [['Got', name]]}); };
const gotCard = (p) => run('Marking as got', async () => {
await markGot(p, p.name || '');
window.dispatchEvent(new CustomEvent('bk:wclose')); dash.refresh('wishlist'); say('Marked as got.');
});
const gotSupport = (p, f) => run('Adding to your collection', async () => {
const was = pending()[p.id];
if (!was) {
const row = await findRow(p.id);
const g = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row}));
if (g[0] && String(g[0][0]).trim() === 'Got') { dash.refresh('wishlist'); throw {code: 'gone', message: 'This photo is already marked got, so nothing was added'}; }
const nums = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Support!A:A'})).map((r) => Number(r && r[0])).filter(Number.isFinite);
const next = (nums.length ? Math.max(...nums) : 0) + 1;
await call('append_values', {spreadsheetId: SHEET, range: 'Support!A1', values: [[next, f.bakugan, f.type, SUP_SEASON[f.type] || '', f.attr, f.accent, false, '$' + f.price, f.notes]]});
setPending(p.id, {tab: 'Support', num: next, name: f.bakugan});
}
const added = was || {tab: 'Support', num: null, name: f.bakugan};
try { await markRow(p, added.name); } catch (e) {
dash.refresh('support');
throw {code: 'gone', message: added.name + ' is in Support' + (added.num ? ' as #' + added.num : '') + ', but the wishlist photo wasn’t marked got (' + why(e).replace(/\.$/, '') + '). Press Got it again to finish: it won’t be added twice'};
}
setPending(p.id, null);
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist'); dash.refresh('support');
say(added.name + ' is in Support' + (was ? '.' : ' at $' + f.price + '.'));
});

// Bakugan go to the tab that matches their section: B1 photos to B1, BakuTech to BakuTech, everything else to B2.
const DEST = {priced: 'B2', b1: 'B1', bakutech: 'BakuTech'};
const destOf = (p) => (/\(B1\)/.test(p.section) ? 'b1' : /bakutech/i.test(p.section) ? 'bakutech' : 'priced');
// A piece that made it into the collection but whose wishlist row couldn't be marked is remembered here, so
// pressing Got it again only finishes the marking instead of adding the piece a second time.
const PENDING_KEY = 'bk-wish-got-pending';
const pending = () => { try { const v = JSON.parse(localStorage.getItem(PENDING_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const setPending = (id, v) => { const all = pending(); if (v) all[id] = v; else delete all[id]; try { localStorage.setItem(PENDING_KEY, JSON.stringify(all)); } catch (e) {} };
const markRow = async (p, name) => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row + ':H' + row, values: [['Got', name]]});
};
const gotItem = (p, f) => run('Adding to your collection', async () => {
const tab = DEST[f.dest] || 'B2', was = pending()[p.id];
if (!was) {
// Someone may have marked it already (another tab, the sheet itself): check before adding anything.
const row = await findRow(p.id);
const g = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row}));
if (g[0] && String(g[0][0]).trim() === 'Got') { dash.refresh('wishlist'); throw {code: 'gone', message: 'This photo is already marked got, so nothing was added'}; }
const nums = vals(await call('get_values', {spreadsheetId: SHEET, range: tab + '!A:A'})).map((r) => Number(r && r[0])).filter(Number.isFinite);
const next = (nums.length ? Math.max(...nums) : 0) + 1;
await call('append_values', {spreadsheetId: SHEET, range: tab + '!A1', values: [[next, f.bakugan, f.attr, f.treatment, f.notes, '$' + f.price]]});
setPending(p.id, {tab, num: next, name: f.bakugan});
}
const added = was || {tab, num: null, name: f.bakugan};
try { await markRow(p, added.name); } catch (e) {
dash.refresh(f.dest);
throw {code: 'gone', message: added.name + ' is in ' + added.tab + (added.num ? ' as #' + added.num : '') + ', but the wishlist photo wasn’t marked got (' + why(e).replace(/\.$/, '') + '). Press Got it again to finish: it won’t be added twice'};
}
setPending(p.id, null);
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist'); dash.refresh(f.dest);
say(added.name + ' is in ' + added.tab + (was ? '.' : ' at $' + f.price + '.'));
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
el.replaceChildren(first, ...d.data.filter((s) => subOf(s) === W.sub && W.sub !== 'support').map((s) => { const o = mk('option', null, short(s.section)); o.value = 'w-' + s.section_id; return o; }));
el.onchange = () => { const t = document.getElementById(el.value); el.value = ''; if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
});

// ---- subpages: Bakugan, Support and Cards ----
// A section belongs to one subpage: cards by their kind, the support section by its name, everything else is Bakugan.
const SUPSEC = /traps|combiners|gears|vehicles|support/i;
const subOf = (s) => (s.kind === 'card' ? 'cards' : SUPSEC.test(s.section) ? 'support' : 'bakugan');
const SUBS = ['bakugan', 'support', 'cards'];
try { const v = localStorage.getItem('bk-wsub'); if (SUBS.includes(v)) W.sub = v; } catch (e) {}
if (!W.sub) W.sub = 'bakugan';
// A support photo's category is the one set on it (the Tag column); nothing is sorted by name.
const S = window.BK_SUP;
const catOf = (p) => (S.types.includes(p.tag) ? p.tag : '');
const catSlug = (c) => (c ? c.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'to-sort');
const typeIcon = (t) => { const i = mk('i', 'bk-tsw'); i.innerHTML = window.bkSupportArt ? window.bkSupportArt({type: t}).split('#8b96ab').join(S.color[t]).split('#4a505c').join(S.color[t]) : ''; return i; };
const subBtns = [...document.querySelectorAll('[data-wsub]')];
const paintSub = () => subBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wsub === W.sub)));
paintSub();
// Switching fades the gallery out and the new subpage in, in place; nothing else on the dashboard redraws.
let subT = 0;
// Switching subpages works like the Champions views: all three are drawn and share one spot; the picked one
// fades in while the others fade out in place. The inactive ones are lifted out of the flow, so the page takes
// the height of the one on show.
// Once faded out, a view is taken out of the page entirely, so a taller hidden subpage can't stretch the page
// below the one on show.
let goneT = 0;
const showSub = () => { clearTimeout(goneT);
const vs = [...document.querySelectorAll('.bk-wsv')];
vs.forEach((v) => { if (v.dataset.sub === W.sub) v.classList.remove('gone'); });
requestAnimationFrame(() => { const g = document.getElementById('wish-gallery'); if (g) wLayout(g); });
vs.forEach((v) => { const on = v.dataset.sub === W.sub; v.classList.toggle('on', on); v.setAttribute('aria-hidden', String(!on)); v.inert=!on; });
goneT = setTimeout(() => vs.forEach((v) => v.classList.toggle('gone', v.dataset.sub !== W.sub)), 320); };
subBtns.forEach((b) => b.addEventListener('click', () => {
const v = b.dataset.wsub; if (v === W.sub) return;
W.sub = v; paintSub(); try { localStorage.setItem('bk-wsub', v); } catch (e) {}
window.dispatchEvent(new CustomEvent('bk:wclose'));
showSub(); dash.draw('wJump'); dash.draw('wPlan');
}));
// The three views inside a host, made once.
const viewsOf = (host) => SUBS.map((sub) => { let v = host.querySelector(':scope>.bk-wsv[data-sub="' + sub + '"]');
if (!v) { v = mk('div', 'bk-wsv' + (sub === W.sub ? '' : ' gone')); v.dataset.sub = sub; host.append(v); } v.classList.toggle('on', sub === W.sub); v.setAttribute('aria-hidden', String(sub !== W.sub)); v.inert=sub!==W.sub; return v; });

function chipsView(el, SUB) {
const d = dash.data('wishSections'), wl = dash.data('wishlist');
if (d.status !== 'ok') { el.replaceChildren(); return; }
const col = colorOf(d.data), secs = d.data.filter((s) => subOf(s) === SUB);
const pick = (b, id) => { el.querySelectorAll('.bk-wchip').forEach((c) => c.classList.toggle('on', c === b)); const t = document.getElementById(id); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
if (SUB === 'support') {
const row = mk('div', 'bk-wcrow');
const items = wl.status === 'ok' ? wl.data.filter((p) => secs.some((s) => s.section_id === p.section_id) && p.status !== 'Got') : [];
[...S.types, ''].forEach((c) => {
const n = items.filter((p) => catOf(p) === c).length; if (!n) return;
const label = c ? S.plural[c] : 'To sort';
const b = mk('button', 'bk-wchip' + (c ? ' sym' : '')); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label + ', ' + n + ' wanted');
b.style.setProperty('--c', c ? S.color[c] : 'var(--mut)');
if (c) b.append(typeIcon(c), mk('b', null, int(n))); else b.append(label + ' ', mk('b', null, int(n)));
b.addEventListener('click', () => pick(b, 'w-sup-' + catSlug(c)));
row.append(b);
});
el.replaceChildren(...(row.childElementCount ? [row] : []));
return;
}
let lastGroup = null; const figs = mk('div', 'bk-wcrow'), cards = mk('div', 'bk-wcrow cards');
secs.forEach((s) => {
const c = chipOf(s.section);
const out = c.group ? cards : figs;
if (c.group && c.group !== lastGroup) out.append(mk('span', 'bk-wclab', c.group));
lastGroup = c.group || null;
const b = mk('button', 'bk-wchip' + (c.sym ? ' sym' : '')); b.type = 'button'; b.style.setProperty('--c', col.get(s.section_id)); b.title = s.section;
const n = mk('b', null, int(s.photos)); n.dataset.source = 'wishSections'; n.dataset.field = 'photos'; n.dataset.where = 'section_id=' + enc(s.section_id);
if (c.sym) b.append(mk('i', c.group === 'Gate' ? 'gate' : 'abl'), n); else b.append(c.text + ' ', n);
b.setAttribute('aria-label', s.section + ', ' + s.photos + ' wanted');
b.addEventListener('click', () => pick(b, 'w-' + s.section_id));
out.append(b);
});
el.replaceChildren(...[figs, cards].filter((r) => r.childElementCount));
}
function chipsDraw(el) {
const d = dash.data('wishSections');
if (d.status !== 'ok') return;
[...el.children].forEach((c) => { if (!c.classList.contains('bk-wsv')) c.remove(); });
viewsOf(el).forEach((v) => chipsView(v, v.dataset.sub));
}
dash.draw('wChips', chipsDraw);

function galleryView(el, SUB) {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
if (d.status === 'loading' || ss.status === 'loading') return;
// While a photo is being dragged, or its move is saving, the gallery keeps the order on screen until new data arrives.
if (W.dragging) return;
if (d.status !== 'ok' || ss.status !== 'ok') { el.textContent = d.status === 'error' ? 'The wishlist could not load.' : '—'; return; }
const col = colorOf(ss.data), secs = ss.data.filter((s) => subOf(s) === SUB);
// What this draw would show: each block's photos in order, and what each photo looks like. If that matches the
// screen (as after a drag, once the sheet catches up), nothing is redrawn, so photos never flash or reload.
const sigOf = () => { const blocks = [], look = [];
secs.forEach((s) => { const items = d.data.filter((p) => p.section_id === s.section_id);
if (SUB === 'support') [...S.types, ''].forEach((c) => { const its = items.filter((p) => catOf(p) === c); if (its.length || W.canEdit) blocks.push('w-sup-' + catSlug(c) + ':' + its.map((p) => p.id).join(',')); });
else blocks.push('w-' + s.section_id + ':' + items.map((p) => p.id).join(','));
items.forEach((p) => look.push([p.id, p.status, p.name, p.image, SUB === 'support' ? '' : p.tag].join('|'))); });
return SUB + '#' + W.canEdit + '#' + blocks.sort().join(';') + '#' + look.sort().join(';'); };
const sig = sigOf();
if (el._sig === sig && el.childElementCount) { W.moving = false; return; }
// While a drag's save is on its way, the screen already shows the result; older data mustn't redraw over it.
if (W.moving) return;
const out = []; let lastGroup = null;
// One block of photos: a heading, the add button for editors, and the grid.
const block = (s, id, title, color, items, cat, icon) => {
const sec = mk('section', 'bk-card bk-sec bk-wsec'); sec.id = id; sec.style.setProperty('--c', color);
const head = mk('div', 'bk-wh');
head.append(icon || mk('i', 'dot'), mk('h2', null, title));
if (W.canEdit) {
const add = mk('label', 'bk-wadd'); const inp = mk('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.disabled = W.busy;
inp.addEventListener('change', () => { const fs = [...inp.files].filter((f) => f.type.startsWith('image/')); if (fs.length) addPhotos(s, fs, cat); });
add.append('+', inp); add.title = 'Add photos to ' + title; add.setAttribute('aria-label', 'Add photos to ' + title); head.append(add);
}
const grid = mk('div', 'bk-wgrid ' + (s.kind === 'card' ? 'card' : 'fig') + (W.canEdit ? ' can' : '')); grid.dataset.sec = s.section_id; if (cat !== undefined) grid.dataset.cat = cat;
// Photo files dropped on a section are added to it.
if (W.canEdit) { sec.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); sec.classList.add('drop'); } });
sec.addEventListener('dragleave', (e) => { if (!sec.contains(e.relatedTarget)) sec.classList.remove('drop'); });
sec.addEventListener('drop', (e) => { sec.classList.remove('drop'); const fs = [...(e.dataTransfer && e.dataTransfer.files || [])].filter((f) => f.type.startsWith('image/')); if (!fs.length) return; e.preventDefault(); addPhotos(s, fs, cat); }); }
items.forEach((p, i) => {
const src = safeImg(p.image); if (!src) return;
const got = p.status === 'Got';
const t = mk('button', 'bk-wtile' + (got ? ' got' : '')); t.type = 'button'; t.dataset.id = p.id; t.setAttribute('aria-label', title + ' photo ' + (i + 1) + (got ? ', got' : ''));
const img = mk('img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; t.append(img);
if (got) t.append(mk('span', 'bk-wgot', p.name || 'Got'));
else if (p.name) t.append(mk('span', 'bk-wcap', p.name));
else if (p.tag && cat === undefined) t.append(mk('span', 'bk-wtag', p.tag));
if (p.name) t.setAttribute('aria-label', p.name + (got ? ', got' : ''));
t.addEventListener('click', (ev) => { if (Date.now() - W.dragEnd < 350) return; if (P.picking) { togglePick(p.id, t); return; } window.dispatchEvent(new CustomEvent('bk:wopen', {detail: {sec: s.section_id, cat, id: p.id, y: ev.clientY}})); });
grid.append(t);
});
sec.append(head, grid.childElementCount || W.canEdit ? grid : mk('p', 'bk-wnone', 'No photos'));
return sec;
};
secs.forEach((s) => {
const items = d.data.filter((p) => p.section_id === s.section_id);
if (SUB === 'support') {
// Support photos are grouped by their set category; ones without one wait under To sort.
// Editors also get the empty categories, at the end and only while dragging, so a photo can be dropped into any of them.
const empty = [];
[...S.types, ''].forEach((c) => {
const its = items.filter((p) => catOf(p) === c);
const b = () => block(s, 'w-sup-' + catSlug(c), c ? S.plural[c] : 'To sort', c ? S.color[c] : 'var(--mut)', its, c, c ? typeIcon(c) : null);
if (its.length) out.push(b()); else if (W.canEdit) { const e = b(); e.classList.add('bk-wempty'); empty.push(e); }
});
out.push(...empty);
return;
}
if (s.group !== lastGroup) { lastGroup = s.group; if (s.group !== 'Figures') out.push(mk('h2', 'bk-wgroup', s.group)); }
out.push(block(s, 'w-' + s.section_id, s.section, col.get(s.section_id), items));
});
if (!out.length) out.push(mk('p', 'bk-wnone', 'Nothing on this list yet'));
el.replaceChildren(...out);
el._sig = sig;
wLayout(el);
wDrag(el);
}
function galleryDraw(el) {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
if (d.status === 'loading' || ss.status === 'loading' || W.dragging) return;
el.classList.remove('dash-skeleton');
if (d.status !== 'ok' || ss.status !== 'ok') { el.textContent = d.status === 'error' ? 'The wishlist could not load.' : '—'; return; }
[...el.children].forEach((c) => { if (!c.classList.contains('bk-wsv')) c.remove(); });
viewsOf(el).forEach((v) => galleryView(v, v.dataset.sub));
applyPlanFilters();
}
// Filtering and sorting keep every photo node: tiles are hidden or moved, never rebuilt, so nothing reloads.
const PRIO_SYM = {High: '▲', Low: '▼'};
const money = (n) => '$' + n.toLocaleString('en-US', {maximumFractionDigits: 2});
const decorate = (t, p) => {
const m = planOf(p.id), sym = PRIO_SYM[m.priority] || '', txt = [sym, m.target !== null ? money(m.target) : ''].filter(Boolean).join(' ');
let b = t.querySelector(':scope>.bk-wplan-tag');
if (!txt) { if (b) b.remove(); } else { if (!b) { b = mk('span', 'bk-wplan-tag'); t.append(b); } if (b.textContent !== txt) b.textContent = txt; b.dataset.p = m.priority; }
const on = P.picked.has(p.id); t.classList.toggle('picked', on);
let k = t.querySelector(':scope>.bk-wpick'); if (on && !k) { k = mk('span', 'bk-wpick', '✓'); k.setAttribute('aria-hidden', 'true'); t.append(k); } else if (!on && k) k.remove();
};
function applyPlanFilters() {
const all = dash.data('wishlist'); if (all.status !== 'ok') return;
const map = new Map(all.data.map((p) => [p.id, p]));
document.querySelectorAll('#wish-gallery .bk-wgrid').forEach((g) => {
const tiles = [...g.children].filter((t) => t.classList.contains('bk-wtile'));
tiles.forEach((t, i) => { if (t.dataset.ord === undefined) t.dataset.ord = i; const p = map.get(t.dataset.id); if (!p) return;
decorate(t, p); const hide = !matches(p); if (t.hidden !== hide) { t.hidden = hide; g._dirty = true; } });
// Order: the sheet's own order unless a sort is picked; moving a node keeps its loaded image.
const want = query.sort === 'list' ? tiles.slice().sort((a, b) => a.dataset.ord - b.dataset.ord)
: ordered(tiles.map((t) => map.get(t.dataset.id)).filter(Boolean)).map((p) => tiles.find((t) => t.dataset.id === p.id));
if (want.some((t, i) => t !== tiles[i])) { want.forEach((t) => g.append(t)); g._dirty = true; }
});
document.querySelectorAll('#wish-gallery .bk-wsec').forEach((sec) => {
const tiles = [...sec.querySelectorAll('.bk-wtile')];
sec.classList.toggle('bk-plan-empty', tiles.length > 0 && tiles.every((t) => t.hidden));
});
document.querySelectorAll('#wish-gallery .bk-wsv').forEach((v) => {
const any = [...v.querySelectorAll('.bk-wtile')].some((t) => !t.hidden);
let none = v.querySelector(':scope>.bk-wplan-none');
if (!any && filtering()) { if (!none) { none = mk('p', 'bk-wnone bk-wplan-none', 'Nothing matches'); v.append(none); } } else if (none) none.remove();
});
syncDrag();
const host = document.getElementById('wish-gallery'); if (host) wLayout(host);
}
// A plan saved from the viewer updates only that photo's badge (and the order, when sorting by it).
const planChanged = (id) => { dash.draw('wPlan'); applyPlanFilters(); };
const togglePick = (id, t) => { if (P.picked.has(id)) P.picked.delete(id); else P.picked.add(id); const d = dash.data('wishlist'); const p = d.status === 'ok' && d.data.find((x) => x.id === id); if (p) decorate(t, p); saveBudget(); dash.draw('wPlan'); };
dash.draw('wPlan', (el) => {
const d = dash.data('wishlist'); if (d.status !== 'ok') return;
const all = d.data.filter((p) => subOf(p) === W.sub), wanted = all.filter((p) => p.status !== 'Got');
const fig = (v, label, cls) => { const s = mk('span', 'f' + (cls ? ' ' + cls : '')); s.append(mk('b', null, v), mk('small', null, label)); return s; };
const out = [];
if (P.picking) {
const picked = wanted.filter((p) => P.picked.has(p.id)), priced = picked.filter((p) => planOf(p.id).target !== null);
const cost = priced.reduce((n, p) => n + planOf(p.id).target, 0);
out.push(fig(int(picked.length), 'picked'), fig(money(cost), 'target'));
if (picked.length > priced.length) out.push(fig(int(picked.length - priced.length), 'no target', 'warn'));
const lim = mk('label', 'f lim'); const inp = Object.assign(mk('input'), {type: 'number', min: '0', step: '1', inputMode: 'decimal', placeholder: 'Limit', value: P.limit === null ? '' : String(P.limit)});
inp.setAttribute('aria-label', 'Spending limit in dollars');
inp.addEventListener('change', () => { const v = inp.value === '' ? null : Number(inp.value); P.limit = v !== null && Number.isFinite(v) && v >= 0 ? v : null; saveBudget(); dash.draw('wPlan'); });
lim.append(mk('small', null, '$'), inp); out.push(lim);
if (P.limit !== null) { const left = P.limit - cost; out.push(fig((left < 0 ? '−' : '') + money(Math.abs(left)), left < 0 ? 'over' : 'left', left < 0 ? 'bad' : '')); }
} else {
const priced = wanted.filter((p) => planOf(p.id).target !== null), high = wanted.filter((p) => planOf(p.id).priority === 'High').length;
out.push(fig(int(all.length - wanted.length) + '/' + int(all.length), 'got'));
if (high) out.push(fig(int(high), '▲ high'));
if (priced.length) out.push(fig(money(priced.reduce((n, p) => n + planOf(p.id).target, 0)), int(priced.length) + ' of ' + int(wanted.length) + ' with a target'));
if (filtering()) out.push(fig(int(all.filter(matches).length), 'shown'));
}
// Keep a limit field being typed in.
const keep = el.querySelector('input:focus'); if (keep && P.picking) return;
el.replaceChildren(...out);
});
const planner = document.getElementById('bk-wplanner');
if (planner) {
const refresh = () => {
applyPlanFilters(); dash.draw('wPlan');
const clr = planner.querySelector('[data-plan-clear]'); if (clr) clr.hidden = !filtering() && query.sort === 'list';
// An open photo that the filters now hide closes rather than showing something stale.
window.dispatchEvent(new CustomEvent('bk:wrefilter'));
};
const q = planner.querySelector('[data-plan="text"]');
let qt = 0; q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { query.text = q.value; refresh(); }, 120); });
planner.querySelectorAll('[data-plan-group]').forEach((g) => {
const key = g.dataset.planGroup, bs = [...g.querySelectorAll('button')];
const paint = () => bs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === query[key])));
bs.forEach((b) => b.addEventListener('click', () => { query[key] = query[key] === b.dataset.v && key !== 'sort' ? 'all' : b.dataset.v; paint(); refresh(); }));
paint();
});
const pick = planner.querySelector('[data-plan-pick]');
pick.addEventListener('click', () => { P.picking = !P.picking; pick.setAttribute('aria-pressed', String(P.picking)); document.getElementById('wish-gallery').classList.toggle('picking', P.picking);
window.dispatchEvent(new CustomEvent('bk:wclose')); syncDrag(); dash.draw('wPlan'); });
planner.querySelector('[data-plan-clear]').addEventListener('click', () => {
query.text = ''; q.value = ''; query.status = query.priority = 'all'; query.sort = 'list';
planner.querySelectorAll('[data-plan-group] button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === query[b.parentElement.dataset.planGroup])));
refresh();
});
}
dash.draw('wGallery', galleryDraw);
// ---- dragging photos ----
// Editors can drag a photo to a new place in its section, or into another section of the same subpage
// (another season, another card colour, another support category). The order and section are saved to the sheet.
W.dragEnd = 0;
const sortables = window.bkWSorts = [];
const moveItem = (ev) => {
const id = ev.item.dataset.id, to = ev.to, sec = to.dataset.sec, cat = to.dataset.cat;
const sib = (n) => (n && n.dataset && n.dataset.id) || null;
const next = sib(ev.item.nextElementSibling), prev = sib(ev.item.previousElementSibling);
const ss = dash.data('wishSections').data || [], target = ss.find((x) => x.section_id === sec);
const all = dash.data('wishlist').data || [], p = all.find((x) => x.id === id);
if (!p || !target) { W.moving = false; return; }
const SUB = to.closest('.bk-wsv').dataset.sub;
const recat = SUB === 'support' && cat !== undefined && (cat || '') !== catOf(p), resec = target.section !== p.section;
run(recat || resec ? 'Moving' : 'Saving order', async () => {
const ids = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!A:A'})).map((r) => String(r && r[0] || '').trim());
const at = (x) => (x ? ids.indexOf(x) : -1);
const src = at(id); if (src < 1) throw {code: 'gone', message: 'That photo is no longer in the sheet'};
let dest = at(next) > 0 ? at(next) : at(prev) > 0 ? at(prev) + 1 : -1;
if (dest < 0) { const rows = all.filter((x) => x.section_id === sec && x.id !== id).map((x) => at(x.id)).filter((i) => i > 0); dest = rows.length ? Math.max(...rows) + 1 : src; }
if (dest !== src && dest !== src + 1) await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{moveDimension: {source: {sheetId: WISH_TAB, dimension: 'ROWS', startIndex: src, endIndex: src + 1}, destinationIndex: dest}}]});
if (recat || resec) {
const row = await findRow(id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!B' + row + ':E' + row, values: [[target.section, target.group, target.kind === 'card' ? 'Card' : 'Figure', SUB === 'support' ? (cat || '') : p.tag]]});
}
dash.refresh('wishlist');
say(recat ? 'Moved to ' + (cat ? S.plural[cat] : 'To sort') + '.' : resec ? 'Moved to ' + target.section + '.' : 'Order saved.');
}).then(() => { if (W.msg && W.msg.bad) { W.moving = false; const g = document.getElementById('wish-gallery'); if (g) { g.querySelectorAll('.bk-wsv').forEach((v) => { v._sig = ''; }); galleryDraw(g); } } });
};
function wDrag(root) {
sortables.splice(0).forEach((x) => x.destroy());
if (!W.canEdit || !window.Sortable) return;
root.querySelectorAll('.bk-wgrid').forEach((g) => sortables.push(window.Sortable.create(g, {
group: 'w-' + root.dataset.sub, draggable: '.bk-wtile', disabled: dragOff(), animation: 180, easing: 'cubic-bezier(.2,.7,.2,1)', delay: 180, delayOnTouchOnly: true,
forceFallback: true, fallbackOnBody: true, fallbackTolerance: 4, ghostClass: 'bk-wdrag-ghost', chosenClass: 'bk-wdrag-chosen', dragClass: 'bk-wdrag',
onStart: () => { W.dragging = true; root.classList.add('dragging'); root.querySelectorAll('.bk-wtile').forEach((k) => { k.style.marginLeft = k.style.marginRight = ''; }); root.querySelectorAll('.bk-wgrid').forEach((g) => { g._dirty = true; }); },
onEnd: (ev) => { W.dragging = false; W.dragEnd = Date.now(); root.classList.remove('dragging');
if (ev.from === ev.to && ev.oldIndex === ev.newIndex) { wLayout(root); return; }
if (root.dataset.sub === 'support') { const secs = [...root.querySelectorAll('.bk-wsec')], order = [...S.types, ''].map((c) => 'w-sup-' + catSlug(c));
secs.forEach((x) => x.classList.toggle('bk-wempty', !x.querySelector('.bk-wtile')));
const want = secs.slice().sort((a, b) => (a.classList.contains('bk-wempty') - b.classList.contains('bk-wempty')) || order.indexOf(a.id) - order.indexOf(b.id));
if (want.some((x, i) => x !== secs[i])) want.forEach((x) => root.append(x)); }
wLayout(root);
// Record what's on screen now, so the sheet's reply (same order) doesn't redraw anything.
const blocks = [...root.querySelectorAll('.bk-wsec')].map((x) => x.id + ':' + [...x.querySelectorAll('.bk-wtile')].map((t) => t.dataset.id).join(','));
const old = root._sig || ''; const parts = old.split('#'); if (parts.length === 4) root._sig = [parts[0], parts[1], blocks.sort().join(';'), parts[3]].join('#');
W.moving = true; clearTimeout(W.moveT); W.moveT = setTimeout(() => { if (W.moving) { W.moving = false; root._sig = ''; galleryView(root, root.dataset.sub); } }, 20000);
moveItem(ev); }
})));
}
// Tiles keep the size the grid would give them, but a section's rows are evened out and centred
// (8 photos at 6 across become 4 + 4), so no row trails off with empty space beside it.
function wLayout(root) {
(root || document).querySelectorAll('.bk-wgrid').forEach((g) => {
const W = g.parentElement ? g.parentElement.clientWidth : 0; if (!W) return;
const kids=[...g.children].filter(k=>!k.hidden); if(!kids.length)return;
if (g._lw === W && g._ln === kids.length && !g._dirty) return; g._lw = W; g._ln = kids.length; g._dirty = false;
const cs = getComputedStyle(g), gap = parseFloat(cs.columnGap) || 12, min = parseFloat(cs.getPropertyValue('--min')) || 160;
const cols = Math.max(1, Math.floor((W + gap) / (min + gap))), tw = Math.floor((W - (cols - 1) * gap) / cols * 10) / 10 - 0.5;
const n = kids.length, rows = Math.ceil(n / cols), per = Math.max(1, Math.ceil(n / rows));
g.style.setProperty('--tw', tw + 'px');
g.style.maxWidth = Math.ceil(per * tw + (per - 1) * gap + 2) + 'px';
g.classList.add('bal');
// Spread the photos evenly over the rows (13 at 6 across: 5 + 4 + 4). A short row gets half a gap's worth of margin at each end, so it still breaks there and stays centred.
kids.forEach((k) => { k.style.marginLeft = ''; k.style.marginRight = ''; });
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
window.addEventListener('bk:wopen', (ev) => { Object.assign(st, {cat: undefined}, ev.detail, {fresh: true, mode: 'view', move: 0}); go(); }, {signal: st.ac.signal});
window.addEventListener('bk:wclose', st.close, {signal: st.ac.signal});
// When the planner's filters change, a photo that no longer shows closes; otherwise arrows follow the new order.
window.addEventListener('bk:wrefilter', () => { if (!st.sec) return; const d = dash.data('wishlist'); const p = d.status === 'ok' && d.data.find((x) => x.id === st.id);
if (!p || !matches(p)) st.close(); else dash.draw('wViewer'); }, {signal: st.ac.signal});
window.addEventListener('keydown', (ev) => {
if (!st.sec || st.mode === 'got') return;
if (ev.target && ev.target.closest && ev.target.closest('input,textarea,select')) { if (ev.key === 'Escape') ev.target.blur(); return; }
if (ev.key === 'Escape') st.close(); if (ev.key === 'ArrowRight') st.step(1); if (ev.key === 'ArrowLeft') st.step(-1);
}, {signal: st.ac.signal});
return st;
},
update: (el, st) => {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
const items = st.sec && d.status === 'ok' ? ordered(d.data.filter((p) => p.section_id === st.sec && safeImg(p.image) && (st.cat == null || catOf(p) === st.cat) && matches(p))) : [];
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
const top = mk('div', 'bk-wv-top'); const cap = mk('div'); cap.append(mk('b', null, SUPSEC.test(p.section) ? (catOf(p) ? S.plural[catOf(p)] : 'To sort') : p.section), mk('span', null, (i + 1) + ' / ' + items.length));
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
if (sup) { ac = mk('select'); ac.name = 'accent'; ['', 'Gold', 'Silver', 'Copper'].forEach((a) => ac.append(new Option(a || 'No accent', a))); field('Accent', ac); }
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
// Plan for this photo: priority as symbols, an optional target price. Saved as soon as it changes.
const meta = planOf(p.id), planRow = mk('div', 'bk-wplan-edit');
const prio = mk('div', 'bk-afs'); prio.setAttribute('role', 'group'); prio.setAttribute('aria-label', 'Priority');
const fb = mk('span', 'bk-wplan-feedback'); fb.setAttribute('role', 'status');
const tgt = Object.assign(mk('input'), {type: 'number', min: '0', max: '1000000', step: '1', inputMode: 'decimal', placeholder: 'Target $', value: meta.target === null ? '' : String(meta.target)});
tgt.setAttribute('aria-label', 'Target price in dollars');
const commit = (pr) => { const v = tgt.value === '' ? null : Number(tgt.value);
if (v !== null && (!Number.isFinite(v) || v < 0 || v > 1000000)) { fb.textContent = 'Enter 0 to 1,000,000'; return; }
try { savePlan(p.id, pr, v); fb.textContent = 'Saved in this browser'; } catch (e) { fb.textContent = 'Couldn’t save in this browser'; } };
[['High', '▲'], ['Normal', '●'], ['Low', '▼']].forEach(([v, sym]) => { const b = mk('button', 'bk-af', sym); b.type = 'button'; b.title = v + ' priority'; b.setAttribute('aria-label', v + ' priority');
b.setAttribute('aria-pressed', String(meta.priority === v)); b.addEventListener('click', () => { prio.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); commit(v); }); prio.append(b); });
tgt.addEventListener('change', () => commit((prio.querySelector('[aria-pressed=true]') || {}).title?.split(' ')[0] || 'Normal'));
planRow.append(prio, tgt, fb);
acts.append(planRow);
// A named photo that looks like a piece already in the collection gets a quiet hint. Only exact mold names
// count, attribute words aside; nothing is ever marked got from this.
const hint = ownedLike(p); if (hint) acts.append(mk('p', 'bk-wown', hint));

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
