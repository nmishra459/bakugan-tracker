/* Shared snapshot model for the standalone collection. */
(function(root){
'use strict';
const names = ['priced','b1','bakutech','support'];
const headers = {
priced: ['#','Bakugan','Attribute','Finish / Edition','Notes','Est. Value (USD)','Season'],
b1: ['#','Bakugan','Attribute','Finish / Edition','Notes','Value (USD)'],
bakutech: ['#','Bakugan','Attribute','Finish / Edition','Notes','Value (USD)'],
support: ['#','Name','Type','Season','Attribute','Accent','Diecast','Est. Value (USD)','Notes']
};
const attributes = new Set(['Pyrus','Aquos','Darkus','Haos','Subterra','Ventus']);
const seasons = new Set(['Battle Brawlers','New Vestroia','Gundalian Invaders','Mechtanium Surge','BakuTech']);
const types = new Set(['Trap','Battle Gear','Mobile Assault','BakuNano','Battle Suit','Mechtogan']);
const price = /^\$?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?$/;
const clone = (x) => JSON.parse(JSON.stringify(x));
// The wishlist only needs its header and plain text rows: it is shown, never edited, in this copy.
const extra = {wishlist: ['ID','Section','Group','Kind','Tag','Photo','Status','Name']};
function validate(name, snapshot) {
if (extra[name]) {
const rows = snapshot && snapshot.values;
if (!Array.isArray(rows) || !Array.isArray(rows[0]) || JSON.stringify(rows[0].map(x => String(x).trim())) !== JSON.stringify(extra[name])) throw Error(name + ': invalid header');
if (rows.slice(1).some(r => !Array.isArray(r) || r.length > extra[name].length || r.some(x => typeof x !== 'string'))) throw Error(name + ': invalid row');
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
function validateBackup(b) {
if (!b || b.format !== 'bakugan-tracker' || b.version !== 1 || !b.datasets || typeof b.datasets !== 'object') throw Error('Unsupported backup format or version');
if(Object.keys(b.datasets).sort().join('|')!==names.slice().sort().join('|')) throw Error('Backup must include all four datasets');
const datasets = Object.fromEntries(names.map(n=>[n,validate(n,b.datasets[n])]));
const settings = b.settings || {};
if(typeof settings !== 'object' || Array.isArray(settings) || Object.entries(settings).some(([k,v])=>!k.startsWith('bk-') || typeof v !== 'string')) throw Error('Invalid dashboard settings');
return {format:'bakugan-tracker',version:1,datasets,settings:clone(settings)};
}
function diff(before,after) {
return names.map(n=>{
const rows = s => new Map((s?.values||[]).slice(1).filter(r=>r[0]&&r[1]).map(r=>[Number(r[0]),JSON.stringify(r)]));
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
const api={names,validate,validateBackup,diff,createStore};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkModel=api;
})(typeof window==='object'?window:globalThis);
