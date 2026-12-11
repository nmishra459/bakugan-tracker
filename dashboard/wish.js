
{
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', WISH_TAB = 1118291699, GS = 'Google Sheets';
const SIX = [...window.bkSchema.attributes];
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
// Photos can't be dragged while a save is running.
const dragOff = () => !!W.busy;
const syncDrag = () => (window.bkWSorts || []).forEach((x) => {if(x.el?.isConnected)x.option('disabled', dragOff());});
const say = (text, bad) => { W.msg = text ? {text, bad: !!bad, at: Date.now()} : null; dash.draw('wToast'); };
// Photos can't be dragged while a save is running.
const redrawAll = () => { syncDrag(); dash.draw('wGallery'); dash.draw('wChips'); dash.draw('wViewer'); };
const local=window.bkCollectionPersistence;
if(local){
 const ready=()=>{const ok=local.ready();if(W.canEdit!==ok){W.canEdit=ok;redrawAll();}};
 dash.onData(ready);ready();
}else runtime.use('user').then((u) => (u ? u.canEdit() : false)).then((ok) => { W.canEdit = !!ok; redrawAll(); }).catch(() => {});
const localRows=dataset=>bkBackup.export().datasets[dataset].values.slice(1);
const localWish=(p,changes={})=>{
 const row=localRows('wishlist').find(r=>r[0]===p.id);
 if(!row)throw Error('Photo no longer exists');
 const next=row.slice();for(const [i,v] of Object.entries(changes))next[i]=v;
 return {dataset:'wishlist',type:'update',id:p.id,row:next};
};
const localGot=async(p,f)=>{
 const revision=local.revision(),wish=localWish(p,{6:'Got',7:f.bakugan});
 if(localRows('wishlist').find(r=>r[0]===p.id)[6]==='Got')throw Error('Already acquired');
 const dataset=SUPSEC.test(p.section)?'support':f.dest;
 const rows=localRows(dataset),id=String(Math.max(0,...rows.map(r=>Number(r[0])||0))+1);
 const row=dataset==='support'?[id,f.bakugan,f.type,SUP_SEASON[f.type]||'',f.attr,f.accent,'$'+f.price,f.notes]:[id,f.bakugan,f.attr,f.treatment,f.notes,'$'+f.price];
 if(dataset==='priced')row.push(window.bkSchema.seasons.includes(p.section)?p.section:/Battle Brawlers/.test(p.section)?'Battle Brawlers':(rows.find(r=>r[1]===f.bakugan)?.[6]||''));
 await local.edit([{dataset,type:'insert',id,row},wish],revision);
 window.dispatchEvent(new CustomEvent('bk:wclose'));say('Added '+f.bakugan+' to collection.');
};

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
if(local){
 const revision=local.revision(),ops=[],photos=new Map();
 for(const f of files){
  const blob=await shrink(f,900),bytes=new Uint8Array(await blob.arrayBuffer()),type=blob.type;
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  const id=crypto.randomUUID(),photoId=crypto.randomUUID().replaceAll('-','');
  photos.set(photoId,{sha256,type,bytes});
  ops.push({dataset:'wishlist',type:'insert',id,row:[id,sec.section,sec.group,sec.kind==='card'?'Card':'Figure',cat||'','/_blob/'+photoId,'Wanted','']});
 }
 await local.edit(ops,revision,photos);say('Added '+ops.length+' to '+sec.section+'.');return;
}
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
if(local){await local.edit([{dataset:'wishlist',type:'delete',id:p.id}],local.revision());window.dispatchEvent(new CustomEvent('bk:wclose'));say('Removed from '+p.section+'.');return;}
const row = await findRow(p.id);
await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{deleteDimension: {range: {sheetId: WISH_TAB, dimension: 'ROWS', startIndex: row - 1, endIndex: row}}}]});
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist');
say('Removed from ' + p.section + '.');
});

const catItem = (p, cat) => run('Saving category', async () => {
if(local){await local.edit([localWish(p,{4:cat})],local.revision());window.dispatchEvent(new CustomEvent('bk:wclose'));say('Category saved.');return;}
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!E' + row, values: [[cat]]});
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist');
say(cat ? 'Filed under ' + S.plural[cat] + '.' : 'Moved to Miscellaneous.');
});

const nameItem = (p, name) => run('Saving name', async () => {
if(local){await local.edit([localWish(p,{7:name})],local.revision());say('Name saved.');return;}
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!H' + row, values: [[name]]});
dash.refresh('wishlist');
say(name ? 'Named ' + name + '.' : 'Name cleared.');
});

const SUP_SEASON = window.bkSchema.supportSeasons;
const markGot = async (p, name) => { const row = await findRow(p.id); await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row + ':H' + row, values: [['Got', name]]}); };
const gotCard = (p) => run('Marking as got', async () => {
if(local){await local.edit([localWish(p,{6:'Got'})],local.revision());window.dispatchEvent(new CustomEvent('bk:wclose'));say('Marked as got.');return;}
await markGot(p, p.name || '');
window.dispatchEvent(new CustomEvent('bk:wclose')); dash.refresh('wishlist'); say('Marked as got.');
});
const gotSupport = (p, f) => run('Adding to your collection', async () => {
if(local){await localGot(p,f);return;}
const was = pending()[p.id];
if (!was) {
const row = await findRow(p.id);
const g = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row}));
if (g[0] && String(g[0][0]).trim() === 'Got') { dash.refresh('wishlist'); throw {code: 'gone', message: 'This photo is already marked got, so nothing was added'}; }
const nums = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Support!A:A'})).map((r) => Number(r && r[0])).filter(Number.isFinite);
const next = (nums.length ? Math.max(...nums) : 0) + 1;
await call('append_values', {spreadsheetId: SHEET, range: 'Support!A1', values: [[next, f.bakugan, f.type, SUP_SEASON[f.type] || '', f.attr, f.accent, '$' + f.price, f.notes]]});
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
if(local){await localGot(p,f);return;}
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
showSub(); dash.draw('wJump');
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
const n = items.filter((p) => catOf(p) === c).length; if (!n && !W.canEdit) return;
const label = c ? S.plural[c] : 'Miscellaneous';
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
if (el._sig === sig && el.childElementCount) {el.querySelectorAll('.bk-wadd input').forEach(input=>{input.disabled=W.busy;});return;}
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
if(local){
 sec.tabIndex=0;sec.setAttribute('aria-label',title+'; paste images here');
 sec.addEventListener('pointerdown',ev=>{if(!ev.target.closest('button,input,label'))sec.focus({preventScroll:true});});
 sec.addEventListener('paste',ev=>{
  if(ev.target.closest('input,textarea,[contenteditable=true]'))return;
  const files=[...(ev.clipboardData?.items||[])].filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);
  if(files.length){ev.preventDefault();addPhotos(s,files,cat);}
 });
}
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
t.addEventListener('click', (ev) => { if (Date.now() - W.dragEnd < 350) return; const parent = t.closest('.bk-wgrid'); if (!parent) return; window.dispatchEvent(new CustomEvent('bk:wopen', {detail: {sec: parent.dataset.sec, cat: parent.dataset.cat, id: p.id, y: ev.clientY}})); });
grid.append(t);
});
sec.append(head, grid.childElementCount || W.canEdit ? grid : mk('p', 'bk-wnone', 'No photos'));
return sec;
};
secs.forEach((s) => {
const items = d.data.filter((p) => p.section_id === s.section_id);
if (SUB === 'support') {
// Support photos are grouped by their set category; ones without one appear under Miscellaneous.
// Keep empty support categories visible as permanent drop targets.
[...S.types, ''].forEach((c) => {
const its = items.filter((p) => catOf(p) === c);
const b = () => block(s, 'w-sup-' + catSlug(c), c ? S.plural[c] : 'Miscellaneous', c ? S.color[c] : 'var(--mut)', its, c, c ? typeIcon(c) : null);
if (its.length || W.canEdit) { const e = b(); e.classList.toggle('bk-wempty', !its.length); out.push(e); }
});
return;
}
if (s.group !== lastGroup) { lastGroup = s.group; if (s.group !== 'Figures') out.push(mk('h2', 'bk-wgroup', s.group)); }
out.push(block(s, 'w-' + s.section_id, s.section, col.get(s.section_id), items));
});
if (!out.length) out.push(mk('p', 'bk-wnone', 'Nothing on this list yet'));
// Reconcile by section and photo id. Keep existing grids (and their Sortable instances)
// mounted across local edits; only insert/remove/reorder the affected nodes.
const existing = new Map([...el.children].filter(n=>n.id).map(n=>[n.id,n]));
const tiles = new Map([...el.querySelectorAll('.bk-wtile')].map(n=>[n.dataset.id,n]));
const desired = out.map(fresh=>{
 const current=existing.get(fresh.id);
 if(!current || !!current.querySelector('.bk-wadd')!==!!fresh.querySelector('.bk-wadd')) return fresh;
 const nextGrid=fresh.querySelector('.bk-wgrid'), grid=current.querySelector('.bk-wgrid');
 if(!nextGrid || !grid) return fresh;
 current.classList.toggle('bk-wempty',fresh.classList.contains('bk-wempty'));
 const input=current.querySelector('.bk-wadd input');if(input){input.disabled=W.busy;input.value='';}
 const nextTiles=[...nextGrid.children].map(next=>{
  const tile=tiles.get(next.dataset.id);
  if(!tile)return next;
  tile.className=next.className;
  tile.setAttribute('aria-label',next.getAttribute('aria-label'));
  const image=tile.querySelector('img'), nextImage=next.querySelector('img');
  if(image&&nextImage&&image.getAttribute('src')!==nextImage.getAttribute('src'))image.src=nextImage.src;
  const caption=tile.querySelector('span'), nextCaption=next.querySelector('span');
  if(caption&&nextCaption){caption.className=nextCaption.className;if(caption.textContent!==nextCaption.textContent)caption.textContent=nextCaption.textContent;}
  else if(caption)caption.remove();else if(nextCaption)tile.append(nextCaption);
  return tile;
 });
 reconcileChildren(grid,nextTiles);grid._dirty=true;
 return current;
});
reconcileChildren(el,desired);
clearSortables(null);
el._sig = sig;
wLayout(el);
wDrag(el);
if(local)requestAnimationFrame(()=>wLayout(el));
}
function galleryDraw(el) {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
if (d.status === 'loading' || ss.status === 'loading' || W.dragging) return;
el.classList.remove('dash-skeleton');
if (d.status !== 'ok' || ss.status !== 'ok') { el.textContent = d.status === 'error' ? 'The wishlist could not load.' : '—'; return; }
[...el.children].forEach((c) => { if (!c.classList.contains('bk-wsv')) c.remove(); });
viewsOf(el).forEach((v) => galleryView(v, v.dataset.sub));
syncDrag();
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
if (!p || !target) { W.moving = false; clearTimeout(W.moveT); const root=to.closest('.bk-wsv'); if(root)root._sig=''; dash.draw('wGallery'); return; }
const SUB = to.closest('.bk-wsv').dataset.sub;
const recat = SUB === 'support' && cat !== undefined && (cat || '') !== catOf(p), resec = target.section !== p.section;
run(recat || resec ? 'Moving' : 'Saving order', async () => {
if(local){
 const rows=localRows('wishlist').filter(r=>r[0]!==id);
 const after=prev?rows.findIndex(r=>r[0]===prev):-1;
 const before=next||(after>=0?rows[after+1]?.[0]:null)||null;
 try{
  await local.edit([localWish(p,{1:target.section,2:target.group,3:target.kind==='card'?'Card':'Figure',4:SUB==='support'?(cat||''):p.tag}),{dataset:'wishlist',type:'move',id,before}],W.dragRevision);
  say('Order saved.');
 }catch(e){const root=to.closest('.bk-wsv');if(root)root._sig='';throw e;}
 finally{W.moving=false;clearTimeout(W.moveT);}
 return;
}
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
say(recat ? 'Moved to ' + (cat ? S.plural[cat] : 'Miscellaneous') + '.' : resec ? 'Moved to ' + target.section + '.' : 'Order saved.');
}).then(() => { if (!local && !(W.msg && W.msg.bad)) { W.moving=false; clearTimeout(W.moveT); dash.draw('wGallery'); } if (W.msg && W.msg.bad) { W.moving = false; const g = document.getElementById('wish-gallery'); if (g) { g.querySelectorAll('.bk-wsv').forEach((v) => { v._sig = ''; }); galleryDraw(g); } } });
};
// Avoid detaching nodes already at the correct position.
function reconcileChildren(parent, desired){
 const keep=new Set(desired);
 for(const child of [...parent.children])if(!keep.has(child))child.remove();
 for(let i=0;i<desired.length;i++){const node=desired[i];if(parent.children[i]!==node)parent.insertBefore(node,parent.children[i]||null);}
}
function clearSortables(root){
for(let i=sortables.length-1;i>=0;i--){const x=sortables[i];if(!x.el?.isConnected||root?.contains(x.el)){sortables.splice(i,1);if(x.el)try{x.destroy();}catch(e){console.warn('Wishlist drag cleanup',e);}}}
}
function wDrag(root) {
if (!W.canEdit || !window.Sortable) return;
root.querySelectorAll('.bk-wgrid').forEach((g) => {if(sortables.some(x=>x.el===g))return;sortables.push(window.Sortable.create(g, {
group: 'w-' + root.dataset.sub, draggable: '.bk-wtile', disabled: dragOff(), animation: 180, easing: 'cubic-bezier(.2,.7,.2,1)', delay: 180, delayOnTouchOnly: true,
forceFallback: true, fallbackOnBody: true, fallbackTolerance: 4, ghostClass: 'bk-wdrag-ghost', chosenClass: 'bk-wdrag-chosen', dragClass: 'bk-wdrag',
onStart: () => { if(local)W.dragRevision=local.revision(); W.dragging = true; root.classList.add('dragging'); root.querySelectorAll('.bk-wtile').forEach((k) => { k.style.marginLeft = k.style.marginRight = ''; }); root.querySelectorAll('.bk-wgrid').forEach((g) => { g._dirty = true; }); },
onEnd: (ev) => { W.dragging = false; W.dragEnd = Date.now(); root.classList.remove('dragging');
if (ev.from === ev.to && ev.oldIndex === ev.newIndex) { wLayout(root); dash.draw('wGallery'); return; }
if (root.dataset.sub === 'support') { const secs = [...root.querySelectorAll('.bk-wsec')], order = [...S.types, ''].map((c) => 'w-sup-' + catSlug(c));
secs.forEach((x) => x.classList.toggle('bk-wempty', !x.querySelector('.bk-wtile')));
const want = secs.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
if (want.some((x, i) => x !== secs[i])) want.forEach((x) => root.append(x)); }
wLayout(root);
// Record what's on screen now, so the sheet's reply (same order) doesn't redraw anything.
const blocks = [...root.querySelectorAll('.bk-wsec')].map((x) => x.id + ':' + [...x.querySelectorAll('.bk-wtile')].map((t) => t.dataset.id).join(','));
const old = root._sig || ''; const parts = old.split('#'); if (parts.length === 4) root._sig = [parts[0], parts[1], blocks.sort().join(';'), parts[3]].join('#');
W.moving = true; clearTimeout(W.moveT); W.moveT = setTimeout(() => { if (W.moving) { W.moving = false; root._sig = ''; galleryView(root, root.dataset.sub); } }, 20000);
// Let Sortable finish its own drop cleanup before saving or scheduling redraws.
queueMicrotask(() => moveItem(ev)); }
}));});
}
// Tiles keep the size the grid would give them, but a section's rows are evened out and centred
// (8 photos at 6 across become 4 + 4), so no row trails off with empty space beside it.
function wLayout(root) {
(root || document).querySelectorAll('.bk-wgrid').forEach((g) => {
const W = g.parentElement ? g.parentElement.clientWidth : 0; if (!W) return;
const kids=[...g.children].filter(k=>!k.hidden); if(!kids.length){g.style.maxWidth='';g.classList.remove('bal');g._ln=0;return;}
const cs = getComputedStyle(g), gap = parseFloat(cs.columnGap) || 12, min = parseFloat(cs.getPropertyValue('--min')) || 160;
// Photo-size switches change the grid metrics without changing its parent width or item count.
if (g._lw === W && g._ln === kids.length && g._lmin === min && g._lgap === gap && !g._dirty) return;
g._lw = W; g._ln = kids.length; g._lmin = min; g._lgap = gap; g._dirty = false;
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
