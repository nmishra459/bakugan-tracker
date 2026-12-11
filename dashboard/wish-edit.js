{
const {W,local,say,redrawAll,SUPSEC,S} = window.bkWishShared;
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', WISH_TAB = 1118291699, GS = 'Google Sheets';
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
window.bkWishEdit = Object.freeze({SHEET,WISH_TAB,localRows,localWish,call,vals,findRow,run,addPhotos,removeItem,catItem,nameItem,gotCard,gotSupport,gotItem,DEST,destOf});
}
