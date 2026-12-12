/* Universal search: normalized index, ranking and command palette. */
(function(root){
'use strict';
const power=typeof module==='object'&&module.exports?require('./g-power-reference.js'):root.bkPowerReference;
const powerText=r=>{const d=power.describe(r);return d.text==='—'||d.text==='N/A'?'':'G-Power: '+d.text+(d.provisional?'*':'');};
const normalize=v=>String(v??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const seasons={'Battle Brawlers':'BB','New Vestroia':'NV','Gundalian Invaders':'GI','Mechtanium Surge':'MS',BakuTech:'BT'};
const category=p=>p.kind==='card'?'cards':/traps|combiners|gears|vehicles|support/i.test(p.section)?'support':'bakugan';
const build=(all=[],support=[],wishlist=[])=>{
 const make=(r,kind,title,details,extra)=>({r,kind,title,details:details.filter(Boolean).join(' · '),name:normalize(title),hay:normalize([title,...details,...extra].join(' '))});
 return [
 ...all.map(r=>make(r,'collection',r.bakugan,[r.attribute||'Attribute-less',r.finish,r.season,powerText(r)],['owned bakugan collection',r.id,r.notes,r.tab,seasons[r.season],root.bkSubName?.[root.bkSub?.(r)]])),
 ...support.map(r=>make(r,'support',r.name,[r.attribute,r.type,r.accent,r.season,powerText(r)],['owned support collection',r.id,r.notes,seasons[r.season],r.diecast?'diecast':''])),
 ...wishlist.map(r=>make(r,r.kind==='card'?'cards':'wishlist',r.name||r.tag||r.section,[r.name||r.tag?r.section:'',r.status,r.id],['wishlist',r.group,r.tag,r.kind,category(r),r.name,r.section,seasons[r.section]]))
 ];
};
const search=(index,query,scope='all',limit=40)=>{
 const powers=[]; const rest=String(query??'').replace(/\b(\d+)\s*g\b/gi,(_,n)=>{powers.push(Number(n));return ' ';});
 const q=normalize(rest),words=q.split(' ').filter(Boolean);
 const filtered=index.filter(x=>(scope==='all'||x.kind===scope)&&words.every(w=>x.hay.includes(w))&&powers.every(n=>(x.kind==='collection'||x.kind==='support')&&power.matches(x.r,n)));
 const scored=filtered.map((x,i)=>({x,i,score:q?(x.name===q?100:0)+(x.name.startsWith(q)?35:0)+words.reduce((s,w)=>s+(x.name.startsWith(w)?8:0)+(x.name.split(' ').some(t=>t.startsWith(w))?5:0)+(x.name.includes(w)?2:0),0):0}));
 scored.sort((a,b)=>b.score-a.score||(!q?(b.x.r.value??-1)-(a.x.r.value??-1):0)||a.i-b.i);
 return {total:scored.length,hits:scored.slice(0,limit).map(x=>x.x)};
};
const api={normalize,build,search,category};
if(typeof module==='object'&&module.exports){module.exports=api;return;}
root.bkSearch=api;
const box=document.getElementById('bk-find'), input=document.getElementById('bk-find-q'), list=document.getElementById('bk-find-list'), status=document.getElementById('bk-find-status');
if(!box||!input||!list)return;
const scopes=[...box.querySelectorAll('[data-search-scope]')];
let scope='all',hits=[],selected=0,limit=40,last=null,cache=[],sources=[],open=false;
const rows=id=>{const d=dash.data(id);return d.status==='ok'&&Array.isArray(d.data)?d.data:null;};
function index(){
 const next=['all','support','wishlist'].map(rows);
 if(next.some((v,i)=>v!==sources[i])){sources=next;cache=build(...next.map(x=>x||[]));}
 return cache;
}
function mark(scroll=true){
 list.querySelectorAll('[role=option]').forEach((el,i)=>el.setAttribute('aria-selected',String(i===selected)));
 const el=list.querySelectorAll('[role=option]')[selected];
 if(el){input.setAttribute('aria-activedescendant',el.id);if(scroll)el.scrollIntoView({block:'nearest'});}
 else input.removeAttribute('aria-activedescendant');
}
const labels={collection:'Bakugan',support:'Support',wishlist:'Wishlist',cards:'Card'};
function thumbnail(x){
 const el=document.createElement('span');el.className='bk-find-thumb';el.setAttribute('aria-hidden','true');
 if(x.kind==='collection'){
  const b=root.bkBallArt.cssBall(x.r);el.classList.add('bk-ballc');el.style.setProperty('--c',b.c);el.style.background=root.bkBallArt.ballBg(x.r);
 }else if(x.kind==='support'&&root.bkSupportArt){el.classList.add('support');el.innerHTML=root.bkSupportArt(x.r);}
 else if(/^\/_blob\/[a-f0-9]{32}$/.test(x.r.image||'')||/^data:image\//.test(x.r.image||'')){
  const im=document.createElement('img');im.alt='';im.loading='lazy';im.src=root.bkPhotoUrl?root.bkPhotoUrl(x.r.image):x.r.image;el.append(im);
 }else el.textContent=x.kind==='cards'?'▤':'◇';
 return el;
}
function render(reset=true){
 if(!open)return;
 const result=search(index(),input.value,scope,limit);hits=result.hits;
 selected=reset?0:Math.min(selected,Math.max(0,hits.length-1));
 status.textContent=result.total+' result'+(result.total===1?'':'s')+(result.total>hits.length?' · '+hits.length+' shown':'');
 const nodes=hits.map((x,i)=>{
  const o=document.createElement('button');o.type='button';o.className='bk-find-it';o.id='bk-find-option-'+i;o.setAttribute('role','option');o.dataset.kind=x.kind;o.dataset.id=x.r.id;o.tabIndex=-1;
  const tx=document.createElement('span');tx.className='t';const title=document.createElement('b');title.textContent=x.title;const sub=document.createElement('small');sub.textContent=x.details;tx.append(title,sub);
  const meta=document.createElement('span');meta.className='bk-find-meta';const tag=document.createElement('small');tag.textContent=labels[x.kind];meta.append(tag);
  if(x.r.value!=null){const price=document.createElement('span');price.className='p';price.textContent=root.bk.money(x.r.value);meta.append(price);}
  o.append(thumbnail(x),tx,meta);o.addEventListener('click',()=>pick(x));o.addEventListener('pointermove',()=>{if(selected!==i){selected=i;mark(false);}});return o;
 });
 if(!nodes.length){const empty=document.createElement('p');empty.className='bk-find-empty';empty.textContent=sources.some(v=>v===null)?'Loading…':'No matches.';nodes.push(empty);}
 if(result.total>hits.length){const more=document.createElement('button');more.type='button';more.className='bk-find-more';more.textContent='Show more';more.addEventListener('click',()=>{limit+=40;render(false);input.focus({preventScroll:true});});nodes.push(more);}
 const top=list.scrollTop;list.replaceChildren(...nodes);list.scrollTop=reset?0:top;mark(false);
}
function setScope(next){scope=next;limit=40;scopes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.searchScope===scope)));render();input.focus({preventScroll:true});}
function show(){if(open)return;last=document.activeElement;open=true;box.hidden=false;box.classList.add('on');input.setAttribute('aria-expanded','true');input.value='';setScope('all');}
function close(refocus=true){if(!open)return;open=false;box.classList.remove('on');box.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');if(refocus)last?.focus?.({preventScroll:true});}
function pick(x){
 close(false);
 if(x.kind==='collection'||x.kind==='support'){
  document.querySelector('.bk-tab[data-tab=collection]')?.click();root.bkOpen(x.r,null);
 }else{
  document.querySelector('.bk-tab[data-tab=wishlist]')?.click();
  document.querySelector('[data-wsub='+category(x.r)+']')?.click();
  requestAnimationFrame(()=>requestAnimationFrame(()=>root.dispatchEvent(new CustomEvent('bk:wopen',{detail:{sec:x.r.section_id,id:x.r.id,y:null}}))));
 }
}
scopes.forEach(b=>b.addEventListener('click',()=>setScope(b.dataset.searchScope)));
input.addEventListener('input',()=>{limit=40;render();});
box.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();return;}
 if(e.key==='Tab'){
  const focusable=[input,...scopes,...box.querySelectorAll('.bk-find-close,.bk-find-more')];const i=focusable.indexOf(document.activeElement);
  e.preventDefault();focusable[(i+(e.shiftKey?-1:1)+focusable.length)%focusable.length].focus();return;
 }
 if(e.target!==input)return;
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(hits.length){selected=(selected+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;mark();}}
 else if(e.key==='Enter'&&hits[selected]){e.preventDefault();pick(hits[selected]);}
});
box.querySelector('.bk-find-close')?.addEventListener('click',()=>close());
box.addEventListener('pointerdown',e=>{if(e.target===box)close();});
root.addEventListener('keydown',e=>{const t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));if((e.key==='/'&&!typing&&!e.metaKey&&!e.ctrlKey&&!e.altKey)||((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()==='k')){e.preventDefault();open?close():show();}});
document.getElementById('bk-findbtn')?.addEventListener('click',show);
dash.onData(()=>{if(open)render(false);});
})(typeof window==='object'?window:globalThis);
