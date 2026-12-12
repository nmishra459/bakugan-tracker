/* Inventory and Showcase filter state and DOM bindings. */
(function(rootWindow){
'use strict';
function createFilterState({attributes,subOf,query=()=>''}) {
const f={attrs:new Set(),seasons:new Set(),size:'',sizes:{}};
f.query=()=>String(query()).toLowerCase().trim();
f.pass=(r)=>{
const qq=f.query();const gp=qq.match(/^(\d+)\s*g$/i);const power=rootWindow.bkPowerReference;
return (!f.attrs.size||[...f.attrs].some(a=>a==='Other'?!attributes.includes(r.group):r.group===a))
&&(!f.seasons.size||f.seasons.has(r.season))
&&(!f.sizes[r.season]||subOf(r)===f.sizes[r.season])
&&(!qq||(gp&&power?power.matches(r,Number(gp[1])):[r.bakugan,r.finish,r.notes,r.attribute,r.season].join(' ').toLowerCase().includes(qq)));
};
f.sig=()=>[[...f.attrs].sort().join(','),[...f.seasons].sort().join(','),f.size,f.query()].join('|');
f.active=()=>!!(f.attrs.size||f.seasons.size||f.size||f.query());
f.updateSize=()=>{f.size=Object.values(f.sizes).filter(Boolean).join(',');};
return f;
}
const filterBar = (root, rerun) => {
const q = root?.querySelector('.bk-tools input[type=search]');
const f=createFilterState({attributes:rootWindow.bkSchema.attributes,subOf:r=>rootWindow.bkSub(r),query:()=>q?q.value:''});
if(!root){f.sig=()=>'';f.reset=()=>{};return f;}
const {C,ballBg,attrBall}=rootWindow.bkBallArt;
// Typing waits for a short pause before redrawing, so each keystroke stays instant.
if (q) { let qt = 0; q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(rerun, 140); }); }
const chips = [...root.querySelectorAll('.bk-af[data-attr]')];
chips.forEach((b) => {
const g = b.dataset.attr === 'Other' ? 'Attribute-less' : b.dataset.attr;
if (g) b.style.setProperty('--c', C[g] || C.Other);
b.querySelectorAll('.bk-aico').forEach((i) => { i.style.background = ballBg(attrBall(g)); });
// Several attributes at once: each chip toggles; All clears them.
b.addEventListener('click', () => { const a = b.dataset.attr; if (!a) f.attrs.clear(); else if (f.attrs.has(a)) f.attrs.delete(a); else f.attrs.add(a);
chips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.attr ? f.attrs.has(c.dataset.attr) : !f.attrs.size))); rerun(); });
});
const schips = [...root.querySelectorAll('.bk-af[data-season]')];
// B1 / B2 is a sub-filter of BB: it only appears while BB is selected. Tap a size again to show both.
const subs = [...root.querySelectorAll('.bk-sub')], zchips = [...root.querySelectorAll('.bk-af[data-size]')];
// Each size bar belongs to its season (B1/B2 to BB, 32mm/36mm+ to BT, Arc 1/Arc 2 to MS) and works alongside any other seasons picked.
zchips.forEach((b) => b.addEventListener('click', () => { const sn = b.closest('.bk-sub').dataset.for; f.sizes[sn] = f.sizes[sn] === b.dataset.size ? '' : b.dataset.size;
zchips.forEach((c) => c.setAttribute('aria-pressed', String(f.sizes[c.closest('.bk-sub').dataset.for] === c.dataset.size))); f.updateSize(); rerun(); }));
schips.forEach((b) => b.addEventListener('click', () => {
const v = b.dataset.season; if (!v) f.seasons.clear(); else if (f.seasons.has(v)) f.seasons.delete(v); else f.seasons.add(v);
schips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.season ? f.seasons.has(c.dataset.season) : !f.seasons.size)));
// The size bars for BB (B1/B2) and BT (32mm/36mm+) slide in while their season is picked, whatever else is picked too.
subs.forEach((g) => { const on = f.seasons.has(g.dataset.for); g.classList.toggle('on', on); g.setAttribute('aria-hidden', String(!on)); g.querySelectorAll('button').forEach((x) => { x.tabIndex = on ? 0 : -1; });
if (!on && f.sizes[g.dataset.for]) { f.sizes[g.dataset.for] = ''; g.querySelectorAll('.bk-af').forEach((c) => c.setAttribute('aria-pressed', 'false')); } });
f.updateSize();
rerun();
}));
f.reset = () => { if (q) q.value = ''; root.querySelectorAll('.bk-af[data-attr=""],.bk-af[data-season=""]').forEach((b) => b.click()); rerun(); };
return f;
};
const api={createFilterState,filterBar};
if(typeof module==='object'&&module.exports)module.exports=api;else rootWindow.bkFilters=api;
})(typeof window==='object'?window:globalThis);
