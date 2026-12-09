
// Pieces: one filter bar, the price chart, then Tiers / Shelf / Table views of the same pieces.
(() => {
const sec = document.getElementById('all-pieces'); if (!sec) return;
const btns = [...sec.querySelectorAll('.bk-pvsw button')], views = [...sec.querySelectorAll('.bk-pv')];
const toggle = sec.querySelector('#bk-tier-compact'), tier = sec.querySelector('#tier-list');
let compact = false; try { compact = localStorage.getItem('bk-tier-compact') === '1'; } catch (e) {}
const phone = window.matchMedia('(max-width:600px)');
// Rasterize each distinct ball once, outside the click path. The transition paints
// one viewport-sized overlay from cached bitmaps; live DOM receives no per-frame writes.
const art = new Map(), DURATION = 450, MAX_TRACKS = 240;
let animation = null, warmTimer = 0;
const uri = dot => (dot.style.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)||[])[1];
const warm = () => {
  if (!tier || phone.matches) return;
  for (const dot of tier.querySelectorAll('.bk-chip .dot')) {
    const key=uri(dot); if(!key || art.has(key))continue;
    const entry={bitmap:null}; art.set(key,entry);
    const img=new Image();
    img.onload=()=>{
      try {
        const c=document.createElement('canvas'); c.width=c.height=64;
        const ctx=c.getContext('2d'); if(!ctx)return;
        ctx.drawImage(img,0,0,64,64);entry.bitmap=c;
      }catch(e){art.delete(key);}
    };
    img.onerror=()=>art.delete(key);img.src=key;
  }
};
const queueWarm=()=>{clearTimeout(warmTimer);warmTimer=setTimeout(warm,120);};
const cancelAnimation = (reason='cancelled') => {
  if (!animation) return;
  const st=animation;animation=null;
  cancelAnimationFrame(st.frame);
  st.canvas.remove();st.list.classList.remove('bk-motion-active');
  for(const dot of st.hidden)dot.classList.remove('bk-motion-hidden');
  const gaps=st.gaps.slice().sort((a,b)=>a-b);
  window.bkTierMotionStats={duration:DURATION,setupMs:st.setup,tracks:st.tracks.length,frames:gaps.length,
    p95FrameMs:gaps.length?gaps[Math.ceil(gaps.length*.95)-1]:null,maxFrameMs:gaps.at(-1)??null,
    framesOver25ms:gaps.filter(x=>x>25).length,reason};
};
const setCompact = (next, animate = false) => {
  if (!tier || !toggle) return;
  cancelAnimation();
  const started=performance.now(),list=tier.querySelector('.bk-tl');
  const active=next&&!phone.matches;
  const motion=animate&&list&&!phone.matches&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const before=new Map(),after=new Map();
  const vw=innerWidth,vh=innerHeight;
  const snapshot=out=>{
    // Skip whole offscreen rows before reading individual icons.
    for(const row of list.querySelectorAll('.bk-tlrow')){
      const rr=row.getBoundingClientRect();
      if(rr.bottom<-80||rr.top>vh+80)continue;
      for(const dot of row.querySelectorAll('.bk-chip .dot')){
        const r=dot.getBoundingClientRect();
        if(r.width&&r.height&&r.bottom>=-80&&r.top<=vh+80&&r.right>=0&&r.left<=vw){
          const bitmap=art.get(uri(dot))?.bitmap;
          if(bitmap)out.set(dot,{x:r.left,y:r.top,w:r.width,h:r.height,bitmap,alpha:dot.classList.contains('clear')?.6:1});
        }
      }
    }
  };
  if(motion)snapshot(before);
  compact=next;
  tier.classList.toggle('compact',active);
  toggle.setAttribute('aria-pressed',String(active));
  toggle.title=active?'Show full tier view':'Compact tier view';
  if(!list)return;
  list.classList.remove('bk-pop');
  if(!motion)return;
  snapshot(after);queueWarm();
  const tracks=[];
  for(const [dot,to] of after){
    const from=before.get(dot);
    if(from)tracks.push({dot,from,to,a:1,b:1});
  }
  for(const [dot,from] of before)if(!after.has(dot))tracks.push({dot:null,from,to:{...from,w:from.w*.85,h:from.h*.85},a:1,b:0});
  for(const [dot,to] of after)if(!before.has(dot))tracks.push({dot,from:{...to,w:to.w*.85,h:to.h*.85},to,a:0,b:1});
  tracks.length=Math.min(MAX_TRACKS,tracks.length);
  if(!tracks.length)return;
  const canvas=document.createElement('canvas'),dpr=Math.min(devicePixelRatio||1,2);
  canvas.className='bk-tier-motion-canvas';canvas.setAttribute('aria-hidden','true');
  canvas.width=Math.ceil(vw*dpr);canvas.height=Math.ceil(vh*dpr);
  const ctx=canvas.getContext('2d');if(!ctx)return;
  ctx.scale(dpr,dpr);
  const hidden=tracks.filter(t=>t.dot).map(t=>t.dot);
  document.body.append(canvas);
  for(const dot of hidden)dot.classList.add('bk-motion-hidden');
  list.classList.add('bk-motion-active');
  const st={canvas,list,tracks,hidden,frame:0,gaps:[],setup:performance.now()-started};
  animation=st;
  // Start timing on the first rendered frame, not during layout/bitmap preparation.
  let start=null,last=null;
  const draw=p=>{
    const ease=p*p*(3-2*p);
    ctx.clearRect(0,0,vw,vh);
    for(const t of tracks){
      const f=t.from,g=t.to;
      ctx.globalAlpha=(t.a+(t.b-t.a)*ease)*f.alpha;
      ctx.drawImage(f.bitmap,f.x+(g.x-f.x)*ease,f.y+(g.y-f.y)*ease,f.w+(g.w-f.w)*ease,f.h+(g.h-f.h)*ease);
    }
    ctx.globalAlpha=1;
  };
  const tick=now=>{
    if(animation!==st)return;
    if(start===null)start=now;
    if(last!==null)st.gaps.push(now-last);last=now;
    const p=Math.min(1,(now-start)/DURATION);draw(p);
    if(p<1)st.frame=requestAnimationFrame(tick);else cancelAnimation('completed');
  };
  draw(0);st.frame=requestAnimationFrame(tick);
};
if (toggle && tier) {
  setCompact(compact);
  new MutationObserver(queueWarm).observe(tier,{childList:true,subtree:true});
  queueWarm();
  toggle.addEventListener('click', () => { if (phone.matches) return; setCompact(!compact, true); try { localStorage.setItem('bk-tier-compact', compact ? '1' : '0'); } catch(e) {} });
  window.addEventListener('resize', ()=>{cancelAnimation('resize');queueWarm();});
  window.addEventListener('scroll', ()=>cancelAnimation('scroll'), {passive:true});
  sec.addEventListener('input', cancelAnimation);
  sec.addEventListener('click', e => { if(e.target.closest('[data-iside],.bk-af,.bk-more')) cancelAnimation(); });
  phone.addEventListener('change', () => setCompact(compact));
}
const show = (v, quiet) => {
cancelAnimation(); 
if (toggle) toggle.hidden = v !== 'tiers';
btns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pv === v)));
views.forEach((x) => { x.hidden = x.dataset.pv !== v; });
if (!quiet) { try { localStorage.setItem('bk-pview', v); } catch (e) {} }
// Views laid out while hidden get redrawn at their real width.
try { if (typeof dash !== 'undefined') dash.draw(v === 'tiers' ? 'tierlist' : 'table'); } catch (e) {}
if (!quiet && window.bkCascade && !(v === 'tiers' && compact)) window.bkCascade(v === 'tiers' ? sec.querySelector('.bk-tl[data-draw=tierlist]') : sec.querySelector('tbody[data-draw=table]'));
};
btns.forEach((b) => b.addEventListener('click', () => show(b.dataset.pv)));
let saved = null; try { saved = localStorage.getItem('bk-pview'); } catch (e) {}
if (saved && btns.some((b) => b.dataset.pv === saved) && saved !== 'tiers') show(saved, true);
})();
