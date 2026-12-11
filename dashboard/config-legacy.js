{
// Legacy Google Sheets inventory persistence, independent of the editor DOM.
const SHEET = '1tW6gMBtuxCUBUJb5Q9Kr3jBE32v445xfOGXDDM7T4Iw', GS = 'Google Sheets';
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
const save = async (t,row,k,val,col,cellOut) => {
if (t.season && k === 'season') { const r = (dash.data(t.id).data || []).find((x) => x.row === row); if (!r) throw {code: 'gone'}; await setSeason(r.bakugan, val); }
else await call('update_values', {spreadsheetId: SHEET, range: `'${t.name}'!${col.c}${row}`, values: [[cellOut(k, val)]]});
};
const add = async (t,vals,nm,colsOf,cellOut) => {
const d = dash.data(t.id), next = d3.max(d.status === 'ok' ? d.data : [], (r) => r.num || 0) + 1 || 1;
// One cell per sheet column, by letter; A is the running number.
const row = [String(next)]; colsOf(t).forEach((c) => { row[c.c.charCodeAt(0) - 65] = cellOut(c.k, vals[c.k] == null ? '' : vals[c.k]); });
for (let i = 0; i < row.length; i++) if (row[i] == null) row[i] = '';
if (t.season) { row.length = 6; if (vals.season) await setSeason(nm, vals.season); }
await call('append_values', {spreadsheetId: SHEET, range: `'${t.name}'!A1`, values: [row]});
};
const remove = async (t,r) => {
await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{deleteDimension: {range: {sheetId: t.sheetId, dimension: 'ROWS', startIndex: r.row - 1, endIndex: r.row}}}]});
};
window.bkEditorLegacy = Object.freeze({SHEET,warm,why,enqueue,save,add,remove});
}
