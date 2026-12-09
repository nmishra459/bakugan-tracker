/* Shared snapshot model for the standalone collection. */
(function(root){
'use strict';
const names = ['priced','b1','bakutech','support'];
const allNames = [...names,'wishlist'];
const headers = {
priced: ['#','Bakugan','Attribute','Finish / Edition','Notes','Est. Value (USD)','Season'],
b1: ['#','Bakugan','Attribute','Finish / Edition','Notes','Value (USD)'],
bakutech: ['#','Bakugan','Attribute','Finish / Edition','Notes','Value (USD)'],
support: ['#','Name','Type','Season','Attribute','Accent','Diecast','Est. Value (USD)','Notes']
};
const attributes = new Set(['Pyrus','Aquos','Darkus','Haos','Subterra','Ventus']);
const seasons = new Set(['Battle Brawlers','New Vestroia','Gundalian Invaders','Mechtanium Surge','BakuTech']);
const types = new Set((typeof module==='object'&&module.exports?require('../dashboard/schema.js'):root.bkSchema).support.map(x=>x[0]));
const price = /^\$?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?$/;
const clone = (x) => JSON.parse(JSON.stringify(x));
// Wishlist and Cards share the same snapshot; IDs are opaque strings.
const extra = {wishlist: ['ID','Section','Group','Kind','Tag','Photo','Status','Name']};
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
  if (!['Figure','Card'].includes(kind) || !['Wanted','Got'].includes(status)) throw Error('wishlist: invalid kind or status');
  if (photo && !/^\/_blob\/[0-9a-f]{32}$/.test(photo)) throw Error('wishlist: unsupported photo reference');
}
return clone(snapshot);
}
const rows = snapshot && snapshot.values, h = headers[name];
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
const a=r[support?4:2], p=r[support?7:5];
if(a && a.split('/').some(x=>!attributes.has(x.trim()))) fail('invalid attribute');
if(p && (!price.test(p) || !Number.isFinite(Number(p.replace(/[$,]/g,''))))) fail('invalid price');
if(name==='priced' && r[6] && !seasons.has(r[6])) fail('invalid season');
if(support && (!types.has(r[2]) || (r[3] && !seasons.has(r[3])) || !['','Copper','Gold','Silver'].includes(r[5]) || !['','true','false'].includes(r[6].toLowerCase()))) fail('invalid support classification');
});
return clone(snapshot);
}
// A v1 backup intentionally omits Wishlist. Never interpret that as deletion.
const reserved = new Set(['bk-collection-restore-v1','bk-collection-restore-v2','__proto__','constructor','prototype']);
function validateBackup(b) {
if (!b || b.format !== 'bakugan-tracker' || ![1,2].includes(b.version) || !b.datasets || typeof b.datasets !== 'object' || Array.isArray(b.datasets)) throw Error('Unsupported backup format or version');
const expected=b.version===1?names:allNames;
if(Object.keys(b.datasets).sort().join('|')!==expected.slice().sort().join('|')) throw Error('Backup has missing or unexpected datasets');
const datasets = Object.fromEntries(expected.map(n=>[n,validate(n,b.datasets[n])]));
const settings = b.settings === undefined ? {} : b.settings;
if(!settings || typeof settings !== 'object' || Array.isArray(settings) || Object.entries(settings).some(([k,v])=>!k.startsWith('bk-') || reserved.has(k) || typeof v !== 'string')) throw Error('Invalid dashboard settings');
const out={format:'bakugan-tracker',version:b.version,datasets,settings:clone(settings)};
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
const api={names,allNames,supportTypes:Object.freeze([...types]),validate,validateBackup,migrate,photoIds,diff,createStore};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkModel=api;
})(typeof window==='object'?window:globalThis);
