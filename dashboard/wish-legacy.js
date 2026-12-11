{
// Legacy dashboard connector; local collection edits never call this adapter.
const {say,S} = window.bkWishShared;
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', WISH_TAB = 1118291699, GS = 'Google Sheets';
const SUP_SEASON = window.bkSchema.supportSeasons;
const DEST = {priced: 'B2', b1: 'B1', bakutech: 'BakuTech'};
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
// A piece that made it into the collection but whose wishlist row couldn't be marked is remembered here, so
// pressing Got it again only finishes the marking instead of adding the piece a second time.
const PENDING_KEY = 'bk-wish-got-pending';
const pending = () => { try { const v = JSON.parse(localStorage.getItem(PENDING_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } };
const setPending = (id, v) => { const all = pending(); if (v) all[id] = v; else delete all[id]; try { localStorage.setItem(PENDING_KEY, JSON.stringify(all)); } catch (e) {} };
const markRow = async (p, name) => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row + ':H' + row, values: [['Got', name]]});
};
const markGot = async (p, name) => { const row = await findRow(p.id); await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!G' + row + ':H' + row, values: [['Got', name]]}); };
const addPhotos = async (sec, files, cat, shrink) => {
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
};

const removeItem = async (p) => {
const row = await findRow(p.id);
await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{deleteDimension: {range: {sheetId: WISH_TAB, dimension: 'ROWS', startIndex: row - 1, endIndex: row}}}]});
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist');
say('Removed from ' + p.section + '.');
};

const catItem = async (p, cat) => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!E' + row, values: [[cat]]});
window.dispatchEvent(new CustomEvent('bk:wclose'));
dash.refresh('wishlist');
say(cat ? 'Filed under ' + S.plural[cat] + '.' : 'Moved to Miscellaneous.');
};

const nameItem = async (p, name) => {
const row = await findRow(p.id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!H' + row, values: [[name]]});
dash.refresh('wishlist');
say(name ? 'Named ' + name + '.' : 'Name cleared.');
};

const gotCard = async (p) => {
await markGot(p, p.name || '');
window.dispatchEvent(new CustomEvent('bk:wclose')); dash.refresh('wishlist'); say('Marked as got.');
};

const gotSupport = async (p, f) => {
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
};

const gotItem = async (p, f) => {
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
};
const moveItem = async ({id,next,prev,sec,target,all,p,SUB,cat,recat,resec}) => {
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
};
window.bkWishLegacy = Object.freeze({why,addPhotos,removeItem,catItem,nameItem,gotCard,gotSupport,gotItem,moveItem});
}
