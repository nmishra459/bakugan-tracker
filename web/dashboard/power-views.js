{
const {mk}=window.bkDom;
const {openCard,tierF}=window.bkCore;
const {C,ballBg}=window.bkBallArt;
const {describe,rankLabel,note,rankNote}=window.bkPowerReference;
const bands=[
 {key:'S',label:'1000+',lo:1000,hi:Infinity,c:'#ff6b6b'},
 {key:'A',label:'800–999',lo:800,hi:1000,c:'#ffa94d'},
 {key:'B',label:'600–799',lo:600,hi:800,c:'#ffd43b'},
 {key:'C',label:'400–599',lo:400,hi:600,c:'#8ce99a'},
 {key:'D',label:'200–399',lo:200,hi:400,c:'#74c0fc'},
 {key:'F',label:'0–199',lo:0,hi:200,c:'#b197fc'}
];
const all=()=>{const d=dash.data('all');return d.status==='ok'?d.data:null;};
const entries=rows=>rows.map(r=>({r,d:describe(r)}));
const ranked=rows=>rows.filter(x=>x.d.score!==null).sort((a,b)=>b.d.score-a.d.score||a.r.bakugan.localeCompare(b.r.bakugan)||String(a.r.id).localeCompare(String(b.r.id)));
const stat=(label,value)=>{const s=mk('div','bk-power-stat');s.append(mk('b',null,String(value)),mk('small',null,label));return s;};
const summary=xs=>{const box=mk('div','bk-power-stats'),rec=xs.filter(x=>x.r.gPowerText&&x.r.gPowerKind!=='unmarked'&&x.r.gPowerKind!=='unreadable').length,prov=xs.filter(x=>x.d.provisional).length,known=ranked(xs),missing=xs.filter(x=>!x.r.gPowerText&&!x.d.provisional).length;
 box.append(stat('Recorded',rec),stat('Provisional',prov),stat('Missing',missing),stat('Comparable',known.length),stat('Median G',known.length?Math.round(d3.median(known,x=>x.d.score)):'—'));return box;};
const disclaimer=()=>mk('p','bk-power-note',note+' '+rankNote);
const rankRow=(x,i)=>{const b=mk('button','bk-power-rankrow');b.type='button';const dot=mk('i','dot');dot.style.background=ballBg(x.r);const n=mk('span','nm',[x.r.attribute,x.r.finish,x.r.bakugan].filter(Boolean).join(' '));n.title=n.textContent;b.append(mk('span','rk',String(i+1)),dot,n,mk('b',null,rankLabel(x.r)));b.title=x.d.detail;b.addEventListener('click',e=>openCard(x.r,e));return b;};
const chip=x=>{const b=mk('button','bk-chip');b.type='button';const dot=mk('i','dot');dot.style.background=ballBg(x.r);b.append(dot,mk('span',null,[x.r.finish,x.r.bakugan].filter(Boolean).join(' ')),mk('b',null,rankLabel(x.r)));b.title=[x.r.attribute,x.d.detail].filter(Boolean).join(' · ');b.addEventListener('click',e=>openCard(x.r,e));return b;};
const signature=rows=>JSON.stringify(rows.map(r=>[r.id,r.bakugan,r.attribute,r.finish,r.notes,r.gPowerText,r.season,r.tab]));
dash.draw('powerInventory',{
 mount:()=>({key:null,open:new Set()}),
 update:(el,st)=>{
 const rows=all();if(!rows){el.textContent='—';return;}
 const filtered=rows.filter(tierF.pass),key=signature(filtered);
 if(st.key===key&&el.childElementCount)return;st.key=key;
 const xs=entries(filtered),rs=ranked(xs),groups=bands.map(b=>({...b,xs:rs.filter(x=>x.d.score>=b.lo&&x.d.score<b.hi)}));
 const chart=mk('div','bk-power-distribution'),mx=Math.max(1,...groups.map(b=>b.xs.length));const list=mk('div','bk-power-tiers');
 for(const group of [...groups].reverse()){
  const bar=mk('button','bk-power-band');bar.type='button';bar.style.setProperty('--c',group.c);bar.title=group.xs.length+' pieces in '+group.label+' G';const graph=mk('span','bar'),fill=mk('i');fill.style.setProperty('--h',group.xs.length/mx*100+'%');graph.append(fill);bar.append(mk('strong',null,String(group.xs.length)),graph,mk('span',null,group.label));chart.append(bar);
  bar.addEventListener('click',()=>{const row=list.querySelector('[data-power-tier="'+group.key+'"]');if(row){row.open=true;row.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}});
 }
 const tier=(key,label,color,members)=>{
  const details=mk('details','bk-power-tier');details.dataset.powerTier=key;details.style.setProperty('--c',color);details.open=st.open.has(key);
  const h=mk('summary');h.append(mk('strong',null,key==='U'?'Unranked':key),mk('span',null,label),mk('b',null,members.length+' pcs'));const c=mk('div','bk-chips');let built=false;
  const render=()=>{if(built)return;built=true;c.append(...members.map(chip));if(!members.length)c.append(mk('span','bk-power-note','No matching pieces'));};
  details.append(h,c);details.addEventListener('toggle',()=>{if(details.open){st.open.add(key);render();}else st.open.delete(key);});if(details.open)render();return details;
 };
 for(const g of groups)list.append(tier(g.key,g.label+' G',g.c,g.xs));
 list.append(tier('U','Conditional, unrecorded or unavailable','#8b96ab',xs.filter(x=>x.d.score===null)));
 el.replaceChildren(summary(xs),chart,list,disclaimer());
 }
});
dash.draw('powerChamps',{
 mount:()=>({key:null}),
 update:(el,st)=>{const rows=all();if(!rows){el.textContent='—';return;}const key=signature(rows);if(st.key===key&&el.childElementCount)return;st.key=key;const xs=ranked(entries(rows)),grid=mk('div','bk-power-ranks');
 for(const a of window.bkSchema.attributes){const g=mk('article','bk-power-rankgroup');g.style.setProperty('--c',C[a]);g.append(mk('h3',null,a));const rs=xs.filter(x=>x.r.attribute===a).slice(0,5);g.append(...rs.map(rankRow));if(!rs.length)g.append(mk('p','bk-power-note','No comparable readings'));grid.append(g);}
 el.replaceChildren(grid,disclaimer());}
});
dash.draw('powerShelf',{
 mount:()=>({key:null,low:false}),
 update:(el,st)=>{const rows=all();if(!rows){el.textContent='—';return;}const key=signature(rows)+'|'+st.low;if(st.key===key&&el.childElementCount)return;st.key=key;let xs=ranked(entries(rows));if(st.low)xs=xs.slice().reverse();const grid=mk('div','bk-power-ranks'),head=mk('div','bk-power-scope'),button=mk('button','bk-btn ghost',st.low?'Lowest first':'Highest first');button.type='button';button.addEventListener('click',()=>{st.low=!st.low;dash.draw('powerShelf');});head.append(button);
 for(let i=0;i<2;i++){const g=mk('div','bk-power-rankgroup');g.append(...xs.slice(i*6,(i+1)*6).map((x,j)=>rankRow(x,i*6+j)));grid.append(g);}el.replaceChildren(head,grid,disclaimer());}
});
dash.draw('powerBreakdown',{
 mount:()=>({key:null,group:'attribute'}),
 update:(el,st)=>{const rows=all();if(!rows){el.textContent='—';return;}const sup=dash.data('support'),key=signature(rows)+'|'+st.group+'|'+(sup.status==='ok'?JSON.stringify(sup.data.map(r=>[r.id,r.gPowerText,r.name,r.accent,r.attribute,r.notes])):'');if(st.key===key&&el.childElementCount)return;st.key=key;
 const xs=entries(rows),groups=d3.group(xs,x=>st.group==='treatment'?x.r.finish||'Standard':x.r[st.group]||'Other'),list=mk('div','bk-power-groups'),chooser=mk('div','bk-power-scope'),sel=mk('select');sel.setAttribute('aria-label','Group G-Power breakdown');
 for(const [v,l] of [['attribute','Attribute'],['season','Season'],['treatment','Treatment']]){const o=mk('option',null,l);o.value=v;sel.append(o);}sel.value=st.group;sel.addEventListener('change',()=>{st.group=sel.value;dash.draw('powerBreakdown');});chooser.append(mk('span',null,'Group by'),sel);
 const data=[...groups].map(([label,rs])=>{const known=ranked(rs);return {label,count:rs.length,known:known.length,median:known.length?Math.round(d3.median(known,x=>x.d.score)):null};}).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
 for(const g of data){const line=mk('div','bk-power-group'),bar=mk('div','bk-bar'),fill=mk('i');fill.style.width=(g.known/g.count*100)+'%';fill.style.background=C[g.label]||'#8295ba';bar.append(fill);line.append(mk('span','name',g.label),bar,mk('small',null,g.known+'/'+g.count),mk('b',null,g.median===null?'—':g.median+'G'));line.title='Comparable readings / owned; median highest candidate';list.append(line);}
 const support=mk('p','bk-power-note');if(sup.status==='ok'){const eligible=sup.data.filter(r=>r.type!=='Trap');support.textContent='Support bonuses: '+eligible.filter(r=>describe(r).score!==null).length+'/'+eligible.length+' comparable; '+(sup.data.length-eligible.length)+' Traps (N/A).';}
 el.replaceChildren(summary(xs),chooser,list,support,disclaimer());
 }
});
}
