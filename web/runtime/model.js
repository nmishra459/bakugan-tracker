/* Shared snapshot model for the standalone collection. */
(function(root){
'use strict';
const names = ['priced','b1','bakutech','support'];
const allNames = [...names,'wishlist'];
const schema = typeof module==='object'&&module.exports ? require('../dashboard/schema.js') : root.bkSchema;
const headers = Object.fromEntries(names.map(n=>[n,schema.headers[n]]));
const attributes = new Set(schema.attributes);
const seasons = new Set(schema.seasons);
const accents = new Set(['',...schema.accents]);
const types = new Set(schema.support.map(x=>x[0]));
const price = /^\$?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?$/;
const clone = (x) => JSON.parse(JSON.stringify(x));
// Wishlist and Cards share the same snapshot; IDs are opaque strings.
const extra = {wishlist: schema.headers.wishlist};
function validate(name, snapshot) {
if (extra[name]) {
const rows = snapshot && snapshot.values;
if (!Array.isArray(rows) || !Array.isArray(rows[0]) || JSON.stringify(rows[0].map(x => String(x).trim())) !== JSON.stringify(extra[name])) throw Error(name + ': invalid header');
if (rows.slice(1).some(r => !Array.isArray(r) || r.length > extra[name].length || r.some(x => typeof x !== 'string'))) throw Error(name + ': invalid row');
const seen = new Set();
for (const raw of rows.slice(1)) {
  if (!raw.some(x=>x.trim())) continue;
  const [id,section,group,kind,tag,photo,status] = raw.map(x=>x.trim());
  if (!id || !section || seen.has(id)) throw Error('wishlist: missing or duplicate ID/section');
  seen.add(id);
  if (!schema.wishlistKinds.includes(kind) || !schema.wishlistStatuses.includes(status)) throw Error('wishlist: invalid kind or status');
  if (!Object.hasOwn(schema.wishlistGroups, group)) throw Error('wishlist: unknown group');
  if (schema.wishlistGroups[group] !== kind) throw Error('wishlist: kind does not match group');
  if (photo && !/^\/_blob\/[0-9a-f]{32}$/.test(photo)) throw Error('wishlist: unsupported photo reference');
}
return clone(snapshot);
}
const h = headers[name];
let rows = snapshot && snapshot.values;
// Older snapshots have no G-Power column. Append it without shifting existing fields.
if (h?.at(-1) === 'G-Power' && Array.isArray(rows?.[0]) &&
    JSON.stringify(rows[0].map(x => String(x).trim())) === JSON.stringify(h.slice(0,-1))) {
  rows = [h.slice(), ...rows.slice(1).map(raw => {
    if (!Array.isArray(raw) || raw.length > h.length-1 || raw.some(x => typeof x !== 'string')) throw Error(name + ': invalid legacy row');
    return [...raw, ...Array(h.length-raw.length).fill('')];
  })];
  snapshot = {...snapshot, values:rows};
}
if (!h || !Array.isArray(rows) || !Array.isArray(rows[0]) || JSON.stringify(rows[0].map(x => String(x).trim())) !== JSON.stringify(h)) throw Error(name + ': invalid header');
const seen = new Set(), support = name === 'support';
rows.slice(1).forEach((raw,i) => {
const fail = (s) => { throw Error(name + ' row ' + (i+2) + ': ' + s); };
if (!Array.isArray(raw) || raw.length > h.length || raw.some(x => typeof x !== 'string')) fail('invalid row');
const r = raw.map(x => x.trim()); while(r.length<h.length) r.push('');
if (!r.some(Boolean)) return;
if (!/^\d+$/.test(r[0]) || !Number.isSafeInteger(Number(r[0])) || Number(r[0])<1 || seen.has(Number(r[0]))) fail('invalid or duplicate ID');
seen.add(Number(r[0]));
if (!r[1]) fail('missing name');
const a=r[support?4:2], p=r[support?6:5];
if(a && a.split('/').some(x=>!attributes.has(x.trim()))) fail('invalid attribute');
if(p && (!price.test(p) || !Number.isFinite(Number(p.replace(/[$,]/g,''))))) fail('invalid price');
if(h.at(-1)==='G-Power' && !schema.parseGPower(r.at(-1))) fail('invalid G-Power');
if(support && r[2]==='Trap' && r.at(-1)) fail('Traps do not have G-Power markings');
if(name==='priced' && r[6] && !seasons.has(r[6])) fail('invalid season');
if(support && (!types.has(r[2]) || (r[3] && !seasons.has(r[3])) || !accents.has(r[5]))) fail('invalid support classification');
});
return clone(snapshot);
}
// A v1 backup intentionally omits Wishlist. Never interpret that as deletion.
const reserved = new Set(['bk-collection-restore-v1','bk-collection-restore-v2','__proto__','constructor','prototype']);
// Dashboard preferences a backup may carry, each with the only values the dashboard writes.
const prefs = {
'bk-theme':['light','dark'], 'bk-pview':['tiers','table','power'], 'bk-inventory-metric':['value','power'], 'bk-showcase-metric':['value','power'], 'bk-spview':['tiers','table'], 'bk-iside':['bakugan','support'],
'bk-cview':['champs','shelf'], 'bk-ckind':['bakugan','support','power'], 'bk-bkind':['bakugan','support'],
'bk-wsub':['bakugan','support','cards'], 'bk-wsize':['s','m','l'], 'bk-tier-compact':['0','1']
};
// Caches and in-flight state that only mean something in the browser that wrote them. Keys from retired
// features (wishlist planning) are skipped like any other unknown key.
const local = new Set(['bk-swarm','bk-wish-got-pending']);
const plainObject = x => !!x && typeof x === 'object' && !Array.isArray(x) && Object.getPrototypeOf(x) === Object.prototype;
// Returns the settings worth restoring and the keys left out. Anything malformed throws.
function checkSettings(settings) {
if (settings === undefined) settings = {};
if (!plainObject(settings)) throw Error('Invalid dashboard settings');
const kept = {}, ignored = [];
for (const [k,v] of Object.entries(settings)) {
  if (reserved.has(k) || !k.startsWith('bk-') || typeof v !== 'string' || v.length > 1e6) throw Error('Invalid dashboard setting: ' + k.slice(0,40));
  if (local.has(k)) { ignored.push(k); continue; }
  if (prefs[k]) { if (!prefs[k].includes(v)) throw Error('Invalid value for ' + k); kept[k] = v; continue; }
  ignored.push(k);
}
return {settings: kept, ignored};
}
const settingKeys = Object.keys(prefs);
// The Support sheet used to contain a Diecast checkbox between Accent and Value.
const oldSupportHeader = [...headers.support.slice(0,6),'Diecast',...headers.support.slice(6,-1)];
function migrateSupport(snapshot) {
  const rows=snapshot?.values;
  if(!Array.isArray(rows)||!Array.isArray(rows[0])||JSON.stringify(rows[0].map(x=>String(x).trim()))!==JSON.stringify(oldSupportHeader))return snapshot;
  return {...snapshot,values:[headers.support.slice(),...rows.slice(1).map((raw,i)=>{
    const fail=msg=>{throw Error('support row '+(i+2)+': '+msg);};
    if(!Array.isArray(raw)||raw.length>oldSupportHeader.length||raw.some(x=>typeof x!=='string'))fail('invalid legacy row');
    const r=raw.slice();while(r.length<oldSupportHeader.length)r.push('');
    const flag=r[6].trim().toLowerCase();
    if(!['','true','false'].includes(flag))fail('invalid legacy diecast flag');
    let notes=r[8];
    if(flag==='true'&&!/\bdiecast\b/i.test(notes))notes=notes.trim()?'Diecast; '+notes:'Diecast';
    return [...r.slice(0,6),r[7],notes,''];
  })]};
}
function validateBackup(b) {
if (!b || b.format !== 'bakugan-tracker' || ![1,2].includes(b.version) || !b.datasets || typeof b.datasets !== 'object' || Array.isArray(b.datasets)) throw Error('Unsupported backup format or version');
const expected=b.version===1?names:allNames;
if(Object.keys(b.datasets).sort().join('|')!==expected.slice().sort().join('|')) throw Error('Backup has missing or unexpected datasets');
const datasets = Object.fromEntries(expected.map(n=>[n,validate(n,n==='support'?migrateSupport(b.datasets[n]):b.datasets[n])]));
const {settings} = checkSettings(b.settings);
const out={format:'bakugan-tracker',version:b.version,datasets,settings};
if(b.version===2) out.photos={mode:'published-references',ids:photoIds(datasets.wishlist)};
return out;
}
function photoIds(wishlist) {
return [...new Set(wishlist.values.slice(1).map(r=>r[5]||'').filter(p=>/^\/_blob\/[0-9a-f]{32}$/.test(p)).map(p=>p.slice(7)))].sort();
}
function migrate(b,current) {
const checked=validateBackup(b);
if(checked.version===2)return checked;
return validateBackup({...checked,version:2,datasets:{...checked.datasets,wishlist:validate('wishlist',current.wishlist)}});
}
function diff(before,after) {
return allNames.filter(n=>Object.hasOwn(after,n)).map(n=>{
const rows = s => new Map((s?.values||[]).slice(1).filter(r=>r[0]&&r[1]).map(r=>[n==='wishlist'?r[0].trim():Number(r[0]),JSON.stringify(r)]));
const a=rows(before[n]), b=rows(after[n]);
return {dataset:n,added:[...b.keys()].filter(k=>!a.has(k)).length,removed:[...a.keys()].filter(k=>!b.has(k)).length,changed:[...b.keys()].filter(k=>a.has(k)&&a.get(k)!==b.get(k)).length};
});
}
function createStore() {
const sources=Object.create(null), snapshots=Object.create(null);
const state=id=>sources[id]||(sources[id]={status:'loading',data:null,refreshing:false});
const set=(id,snapshot,data)=>{snapshots[id]=validate(id,snapshot);Object.assign(state(id),{status:'ok',data,error:undefined});};
const fail=(id,error)=>Object.assign(state(id),{status:'error',data:null,error:String(error)});
return {state,set,fail,snapshots:()=>clone(snapshots),get:(id)=>state(id)};
}
const api={names,allNames,supportTypes:Object.freeze([...types]),settingKeys:Object.freeze(settingKeys),validate,validateBackup,checkSettings,migrate,photoIds,diff,createStore};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkModel=api;
})(typeof window==='object'?window:globalThis);
