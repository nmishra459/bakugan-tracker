// Full-fidelity benchmark. No animation-count budgets or collection truncation.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.webp':'image/webp','.svg':'image/svg+xml'};
const serve=()=>new Promise(resolve=>{
 const s=http.createServer((req,res)=>{
  let p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(p.endsWith('/'))p+='index.html';
  const file=path.resolve(root,'.'+p);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
 }).listen(0,'127.0.0.1',()=>resolve(s));
});
const summary=xs=>{const s=xs.slice().sort((a,b)=>a-b);return {n:s.length,median:s[Math.floor(s.length/2)],p95:s[Math.max(0,Math.ceil(s.length*.95)-1)],max:s.at(-1)};};
(async()=>{
 const server=await serve(),browser=await chromium.launch();
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:'no-preference'});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url='http://127.0.0.1:'+server.address().port+'/';
  await page.goto(url);
  await page.waitForFunction(()=>window.bkStartupStats&&['all','support','wishlist'].every(n=>dash.data(n).status==='ok'));
  const startup=await page.evaluate(()=>window.bkStartupStats);
  await page.locator('#bk-tier-compact').scrollIntoViewIfNeeded();
  await page.waitForSelector('#tier-list .bk-chip');
  // Measure both directions over repeated warm toggles. Report actual setup/paint latency,
  // not just the nominal animation duration. Keep all pieces and their original nodes.
  const toggles=[];
  for(let i=0;i<5;i++){
   const sample=await page.evaluate(async()=>{
    const button=document.getElementById('bk-tier-compact'), list=document.getElementById('tier-list');
    const direction=list.classList.contains('compact')?'full':'compact';
    window.bkTierMotionStats=null;
    const start=performance.now();
    button.click();
    const handlerMs=performance.now()-start;
    await new Promise(requestAnimationFrame);
    const firstFrameMs=performance.now()-start;
    const deadline=start+3000;
    while(!window.bkTierMotionStats&&performance.now()<deadline)await new Promise(requestAnimationFrame);
    if(!window.bkTierMotionStats)throw Error('Tier toggle did not finish');
    return {direction,handlerMs,firstFrameMs,...window.bkTierMotionStats};
   });
   assert.equal(sample.reason,'completed');assert.equal(sample.duration,500);assert.ok(sample.tracks>0);
   toggles.push(sample);
  }
  await page.waitForFunction(()=>document.querySelector('#tier-list.compact')&&!document.querySelector('#tier-list .bk-flip-run'));
  await page.locator('#tier-list .bk-tl').scrollIntoViewIfNeeded();
  const fullCount=await page.locator('#tier-list .bk-chip').count();
  const initialArt=await page.evaluate(()=>bkBallArtStats());
  const samples=[];
  for(let i=0;i<8;i++){
   const sample=await page.evaluate(async attr=>{
    const list=document.querySelector('#tier-list .bk-tl');
    const before=list.querySelectorAll('.bk-chip').length;
    window.bkCompactFilterMotionStats=null;
    const frames=[];let last=performance.now(),running=true;
    const tick=now=>{frames.push(now-last);last=now;if(running)requestAnimationFrame(tick);};
    requestAnimationFrame(tick);
    const t=performance.now();
    document.querySelector('#all-pieces .bk-af[data-attr="'+attr+'"]').click();
    const deadline=t+10000;
    while(!window.bkCompactFilterMotionStats&&performance.now()<deadline)await new Promise(requestAnimationFrame);
    const redrawMs=performance.now()-t;
    if(!window.bkCompactFilterMotionStats){running=false;throw Error('Filter motion did not run');}
    const motion={...bkCompactFilterMotionStats},render={...bkTierRenderStats};
    // Observe the entire transition, not only the synchronous setup.
    await new Promise(resolve=>setTimeout(resolve,450));
    running=false;
    return {attr,before,after:list.querySelectorAll('.bk-chip').length,redrawMs,motion,render,frames};
   },i%2?'':'Pyrus');
   assert.ok(sample.after>0);
   assert.equal(sample.render.created,0,'Warm filters must reuse all original chip nodes');
   assert.equal(sample.render.rendered,sample.after);
   if(!sample.attr)assert.equal(sample.after,fullCount,'Clearing filters must restore the full collection');
   else assert.ok(sample.after<fullCount);
   samples.push(sample);
  }
  const search=await page.evaluate(()=>{
   const index=bkSearch.build(dash.data('all').data,dash.data('support').data,dash.data('wishlist').data);
   const queries=['dragonoid','pyrus','gear','copper gate','translucent',''];
   const times=[];
   for(let i=0;i<30;i++){const start=performance.now();bkSearch.search(index,queries[i%queries.length]);times.push(performance.now()-start);}
   return {indexed:index.length,times};
  });
  assert.deepEqual(errors,[]);
  const report={toggles,toggleFullSetupMs:summary(toggles.filter(s=>s.direction==='full').map(s=>s.setupMs)),toggleCompactSetupMs:summary(toggles.filter(s=>s.direction==='compact').map(s=>s.setupMs)),commit:process.env.GITHUB_SHA||null,viewport:'1280x900',fullCount,startup,initialArt,finalArt:await page.evaluate(()=>bkBallArtStats()),filterRedrawMs:summary(samples.map(s=>s.redrawMs)),filterSetupMs:summary(samples.map(s=>s.motion.setupMs)),frameGapMs:summary(samples.flatMap(s=>s.frames)),searchMs:summary(search.times),searchIndexSize:search.indexed,samples};
  fs.mkdirSync(path.join(root,'performance-results'),{recursive:true});
  fs.writeFileSync(path.join(root,'performance-results/report.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify({...report,samples:undefined},null,2));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
