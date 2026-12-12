// Compare the current UI against a pinned, reviewed revision using the same data, browser and fonts.
// Artifacts include reference, actual, and difference images. Never silently update the reference.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{PNG}=require('pngjs'),pixelmatch=require('pixelmatch');
const ROOT=path.resolve(__dirname,'..'),REF=path.resolve(process.env.BK_VISUAL_REFERENCE||'');
const {webFile}=require('./web-root.cjs');
const OUT=path.resolve(process.env.BK_VISUAL_OUTPUT||'visual-results');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.woff2':'font/woff2','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
function serve(root){
 return new Promise(resolve=>{
 const server=http.createServer((req,res)=>{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,'')||'index.html';
  // Freeze inventory and photos to the reference so regular inventory updates do not invalidate UI baselines.
  const base=rel.startsWith('data/')?REF:root, file=webFile(base,rel);
  if(!file){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
 }).listen(0,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port+'/'}));
 });
}
const captures=new Map();
async function capture(browser,url,kind){
 for(const [label,width,height] of [['desktop',1280,900],['tablet',768,900],['mobile',390,844]]){
 for(const theme of ['dark','light']){
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',locale:'en-US',timezoneId:'UTC'});
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
 await page.addInitScript(t=>{localStorage.setItem('bk-theme',t);let seed=123456;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};},theme);
 await page.goto(url);
 await page.waitForFunction(()=>window.dash&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
 await page.evaluate(()=>document.fonts.ready);
 const settle=async()=>{await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});await page.waitForTimeout(250);};
 const shot=async(name,selector,ready)=>{
  if(selector)await page.locator(selector).first().scrollIntoViewIfNeeded();
  if(ready)await page.locator(ready).first().waitFor({state:'visible'});
  await settle();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+'/'+theme+'/'+name+': horizontal overflow');
  const key=label+'-'+theme+'-'+name, file=path.join(OUT,kind,key+'.png');
  await page.screenshot({path:file,animations:'disabled',caret:'hide'});
  if(kind==='reference')captures.set(key,file);
  else{
   const a=PNG.sync.read(fs.readFileSync(captures.get(key))),b=PNG.sync.read(fs.readFileSync(file));
   assert.equal(a.width,b.width);assert.equal(a.height,b.height);
   const diff=new PNG({width:a.width,height:a.height});
   const pixels=pixelmatch(a.data,b.data,diff.data,a.width,a.height,{threshold:.15,includeAA:false});
   const ratio=pixels/(a.width*a.height);
   fs.writeFileSync(path.join(OUT,'diff',key+'.png'),PNG.sync.write(diff));
   results.push({screen:key,changedPixels:pixels,ratio});
  }
 };
 await page.evaluate(()=>scrollTo(0,0));
 await shot('collection');
 await shot('breakdown','#display-case');
 await shot('showcase','#attribute-champions');
 if(kind==='actual'){
  // New screens have no equivalent in the pinned baseline; capture them separately.
  const extra=async(name,selector)=>{await page.locator(selector).first().scrollIntoViewIfNeeded();await settle();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+'/'+theme+'/'+name+': horizontal overflow');await page.screenshot({path:path.join(OUT,'actual',label+'-'+theme+'-'+name+'.png'),animations:'disabled',caret:'hide'});};
  await page.locator('#display-case [data-mode=power]').click();await page.locator('#display-case [data-v=power].on .bk-donut path').first().waitFor();await extra('power-breakdown','#display-case');await page.locator('#display-case [data-mode=attr]').click();
  await page.locator('[data-metric-scope=showcase] [data-metric=power]').click();await extra('power-showcase','#attribute-champions');await page.locator('[data-metric-scope=showcase] [data-metric=value]').click();
  await page.locator('[data-metric-scope=inventory] [data-metric=power]').click();await page.waitForFunction(()=>document.querySelectorAll('#tier-list .bk-tlrow').length===7);await extra('power-spread','#all-pieces .bk-swarm');await extra('power-tiers','#tier-list');await page.locator('[data-metric-scope=inventory] [data-metric=value]').click();
 }

 await page.locator('#display-case .bk-ksw button:nth-child(2)').click();
 await shot('support-breakdown','#display-case','#display-case .bk-sbox .bk-fb');
 await shot('tiers','#tier-list','#tier-list .bk-chip');
 if(width>600){
 await page.locator('#bk-tier-compact').click();
 await shot('compact','#tier-list','#tier-list .bk-compact-head');
 await page.locator('#bk-tier-compact').click();
 }
 await page.locator('#tier-list .bk-chip').first().click();
 await page.waitForSelector('.bk-cv.open');
 await shot('piece-card');
 await page.keyboard.press('Escape');
 await page.waitForFunction(()=>!document.querySelector('.bk-cv.open'));
 await page.locator('.bk-tab[data-tab=wishlist]').click();
 for(const sub of ['bakugan','support','cards']){
 await page.locator('[data-wsub='+sub+']').click();
 await page.locator('#wish-gallery .bk-wsv.on .bk-wtile').first().waitFor();
 await page.evaluate(()=>scrollTo(0,0));
  // Empty support categories can push every photo below the fold on smaller screens.
  // Require a real gallery photo to load, then check all photos in the screenshot viewport.
  const firstPhoto=page.locator('#wish-gallery .bk-wsv.on .bk-wtile img').first();
  await firstPhoto.evaluate(img=>{img.loading='eager';});
  await page.waitForFunction(()=>{const first=document.querySelector('#wish-gallery .bk-wsv.on .bk-wtile img');return !!first&&first.complete&&first.naturalWidth>0;});
  await settle();
  await page.waitForFunction(()=>{const imgs=[...document.querySelectorAll('#wish-gallery .bk-wsv.on .bk-wtile img')].filter(i=>{const r=i.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.width>0&&r.height>0;});return imgs.every(i=>i.complete&&i.naturalWidth>0);});
 await shot('wishlist-'+sub);
 if(sub==='cards'){
  await page.locator('#wish-gallery .bk-wsv.on .bk-wtile').first().click();
  await page.waitForSelector('.bk-wv.open .bk-wv-stage img.on');
  await shot('wishlist-card-viewer');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>!document.querySelector('.bk-wv.open'));
 }
 }
 await page.locator('.bk-tab[data-tab=config]').click();
 await page.waitForSelector('.bk-ed-t tbody tr');
 await page.evaluate(()=>scrollTo(0,0));
 await shot('edit');
 await page.getByRole('button',{name:'Collection backup'}).click();
 await shot('backup',null,'.bk-backup-dialog[open]');
 await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);
 }finally{await ctx.close();}
 }}
}
const results=[];
(async()=>{
 assert.ok(process.env.BK_VISUAL_REFERENCE&&webFile(REF,'index.html'),'Set BK_VISUAL_REFERENCE to the checked-out reference revision');
 for(const dir of ['reference','actual','diff'])fs.mkdirSync(path.join(OUT,dir),{recursive:true});
 const a=await serve(REF),b=await serve(ROOT);let browser;
 try{
 browser=await chromium.launch();
 await capture(browser,a.url,'reference');await capture(browser,b.url,'actual');
 }finally{if(browser)await browser.close();a.server.close();b.server.close();fs.writeFileSync(path.join(OUT,'report.json'),JSON.stringify(results,null,2));}
 // Pixel changes are advisory by default. Capture failures, missing UI, horizontal overflow
 // and browser exceptions still reject above. Strict comparison remains available for audits.
 const changed=results.filter(r=>r.ratio>.025);
 console.log(JSON.stringify(results,null,2));
 for(const r of changed){
  const message=r.screen+': '+(r.ratio*100).toFixed(2)+'% of pixels changed; review visual-regression artifacts.';
  console.warn(process.env.GITHUB_ACTIONS==='true'?'::warning title=Visual change::'+message:message);
 }
 if(process.env.GITHUB_STEP_SUMMARY){
  const rows=changed.map(r=>'| '+r.screen+' | '+(r.ratio*100).toFixed(2)+'% |').join('\n');
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Visual comparison\n\n'+results.length+' screens compared. '+changed.length+' exceeded the 2.5% review threshold. Pixel differences are advisory; capture and layout checks remain blocking.\n\n'+(changed.length?'| Screen | Changed pixels |\n|---|---:|\n'+rows+'\n\n':'')+'See the visual-regression artifact for reference, actual and difference images.\n');
 }
 if(process.env.BK_VISUAL_STRICT==='1')assert.deepEqual(changed,[],'Strict visual audit: differences above 2.5%.');
})().catch(e=>{console.error(e);process.exitCode=1;});
