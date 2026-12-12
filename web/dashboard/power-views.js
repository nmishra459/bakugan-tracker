/* Metric definitions shared by the existing charts, tiers and Showcase. */
(function(root){
'use strict';
const ref=typeof module==='object'&&module.exports?require('./g-power-reference.js'):root.bkPowerReference;
const tiers=Object.freeze({
 S:['#ff6b6b','1000+ G',1000,Infinity], A:['#ffa94d','800–999 G',800,1000],
 B:['#ffd43b','600–799 G',600,800], C:['#8ce99a','400–599 G',400,600],
 D:['#74c0fc','200–399 G',200,400], F:['#b197fc','0–199 G',0,200],
 U:['#8b96ab','Unranked',null,null]
});
const keys=Object.keys(tiers);
const tier=r=>{const v=ref.powerScore(r);return v===null?'U':keys.find(k=>k!=='U'&&v>=tiers[k][2]&&v<tiers[k][3])||'U';};
const score=r=>ref.powerScore(r);
const label=r=>ref.rankLabel(r);
const median=rows=>{const ns=rows.map(score).filter(v=>v!==null).sort((a,b)=>a-b);if(!ns.length)return null;const m=Math.floor(ns.length/2);return ns.length%2?ns[m]:(ns[m-1]+ns[m])/2;};
const fmt=v=>v===null||!Number.isFinite(v)?'—':Math.round(v)+' G';
const counts=rows=>{let recorded=0,provisional=0,comparable=0;for(const r of rows){const d=ref.describe(r);if(d.provisional)provisional++;else if(d.markings.length)recorded++;if(d.score!==null)comparable++;}return {recorded,provisional,comparable,missing:rows.length-recorded-provisional};};
const metric={inventory:'value',showcase:'value'};
const get=scope=>metric[scope]||'value';
const set=(scope,v)=>{metric[scope]=v==='power'?'power':'value';};
const bind=(scope,onChange)=>{const group=document.querySelector('[data-metric-scope="'+scope+'"]');if(!group)return;
 const buttons=[...group.querySelectorAll('button[data-metric]')];
 const paint=()=>buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.metric===get(scope))));
 const choose=(v,notify=true)=>{set(scope,v);paint();try{localStorage.setItem('bk-'+scope+'-metric',get(scope));}catch(e){}if(notify)onChange();};
 let saved;try{saved=localStorage.getItem('bk-'+scope+'-metric');if(!saved&&localStorage.getItem(scope==='inventory'?'bk-pview':'bk-ckind')==='power')saved='power';}catch(e){}
 // Initial rendering must not mutate restored preferences. Persist only explicit choices.
 set(scope,saved);paint();buttons.forEach(b=>b.addEventListener('click',()=>{if(get(scope)!==b.dataset.metric)choose(b.dataset.metric);}));
 return {paint,choose};
};
const api={tiers,keys,tier,score,label,median,fmt,counts,get,set,bind};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkPowerMetric=api;
})(typeof window==='object'?window:globalThis);
