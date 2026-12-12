// Browser checks of the standalone site: loads cleanly, and the main switches and zoom behave.
// Skipped when Playwright isn't installed; CI installs it.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let chromium = null;
try { ({chromium} = require('playwright')); } catch (e) {}
const ROOT = path.join(__dirname, '..');
const {webFile}=require('./web-root.cjs');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp'};

const serve = (omitOfflineAssets = []) => new Promise((res) => {
  const s = http.createServer((req, rsp) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = webFile(ROOT,p);
    if (!f) { rsp.writeHead(404); rsp.end(); return; }
    rsp.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
    if (p === '/offline-assets.js' && omitOfflineAssets.length) {
      const manifest=JSON.parse(fs.readFileSync(f,'utf8').replace(/^const BK_OFFLINE = /,'').replace(/;\s*$/,''));
      manifest.assets=manifest.assets.filter(a=>!omitOfflineAssets.includes(a));
      rsp.end('const BK_OFFLINE = '+JSON.stringify(manifest)+';');return;
    }
    fs.createReadStream(f).pipe(rsp);
  }).listen(0, '127.0.0.1', () => res(s));
});

const open = async (browser, url, viewport, reducedMotion = 'reduce', extra = {}) => {
  const ctx = await browser.newContext({viewport, reducedMotion, ...extra});
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => document.querySelector('[data-draw=kSupport]') && /\d/.test(document.querySelector('[data-draw=kSupport]').textContent), null, {timeout: 20000});
  return {ctx, page, errors};
};

test('standalone site in a browser', {skip: !chromium && !process.env.CI && 'Playwright is not installed'}, async (t) => {
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); server.close(); });
  const support = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/support.json'), 'utf8')).values.length - 1;

  for (const viewport of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
    await t.test('loads without errors at ' + viewport.width + 'px', async () => {
      const {ctx, page, errors} = await open(browser, url, viewport);
      assert.equal(await page.textContent('[data-draw=kSupport]'), String(support));
      assert.deepEqual(errors, []);
      // No horizontal page scroll.
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
      await ctx.close();
    });
  }

  await t.test('License dialog shares settings entrance motion and respects reduced motion',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    try{
      const button=page.getByRole('button',{name:'License and third-party notices'});
      const dialog=page.getByRole('dialog',{name:'License & notices'});
      await button.click();
      assert.equal(await dialog.evaluate(el=>getComputedStyle(el).animationName),'bk-settings-enter');
      assert.equal(await dialog.evaluate(el=>getComputedStyle(el,'::backdrop').animationName),'bk-settings-backdrop-enter');
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      await page.emulateMedia({reducedMotion:'reduce'});
      await button.click();
      assert.equal(await dialog.evaluate(el=>getComputedStyle(el).animationName),'none');
      assert.equal(await dialog.evaluate(el=>getComputedStyle(el,'::backdrop').animationName),'none');
      await page.keyboard.press('Escape');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('License document swaps retain reader geometry and latest selection',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    try{
      await page.getByRole('button',{name:'License and third-party notices'}).click();
      const dialog=page.getByRole('dialog',{name:'License & notices'}),reader=dialog.locator('pre'),select=dialog.locator('select');
      await reader.filter({hasText:'Personal Use License'}).waitFor();
      await page.waitForFunction(()=>!document.querySelector('.bk-legal-dialog pre').hasAttribute('aria-busy'));
      const size=await reader.evaluate(el=>({w:el.offsetWidth,h:el.offsetHeight}));
      await select.selectOption('vendor/LICENSE-d3.txt');
      await select.selectOption('LICENSE');
      await select.selectOption('vendor/LICENSE-d3.txt');
      await reader.filter({hasText:'Mike Bostock'}).waitFor();
      await page.waitForFunction(()=>!document.querySelector('.bk-legal-dialog pre').hasAttribute('aria-busy'));
      assert.deepEqual(await reader.evaluate(el=>({w:el.offsetWidth,h:el.offsetHeight})),size);
      assert.equal(await reader.evaluate(el=>el.scrollTop),0);
      assert.equal(await reader.locator('span').evaluate(el=>getComputedStyle(el).opacity),'1');
      await page.emulateMedia({reducedMotion:'reduce'});
      await select.selectOption('LICENSE');
      await reader.filter({hasText:'Personal Use License'}).waitFor();
      assert.equal(await reader.locator('span').evaluate(el=>el.getAnimations().length),0);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('License notice is accessible and available offline',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:390,height:844});
    try{
      const button=page.getByRole('button',{name:'License and third-party notices'});
      await button.waitFor({state:'visible'});
      assert.equal(await page.locator('.bk-update-meta > .bk-update-credit + .bk-legal-open').count(),1);
      assert.equal(await button.evaluate(el=>getComputedStyle(el).textDecorationLine),'none');
      assert.equal(await page.locator('.bk').evaluate(el=>getComputedStyle(el).paddingBottom),'12px');
      await button.click();
      const dialog=page.getByRole('dialog',{name:'License & notices'});
      await dialog.locator('pre').filter({hasText:'Personal Use License'}).waitFor();
      await dialog.locator('select').selectOption('vendor/LICENSE-d3.txt');
      await dialog.locator('pre').filter({hasText:'Mike Bostock'}).waitFor();
      await page.keyboard.press('Escape');
      assert.equal(await dialog.isVisible(),false);
      await page.locator('.bk-tab[data-tab=config]').click();
      await page.locator('[data-offline-open]').click();
      await page.waitForFunction(()=>document.querySelector('.bk-offline-dialog [data-shell]')?.textContent==='Available offline');
      await page.locator('.bk-offline-dialog [data-close]').click();
      await ctx.setOffline(true);await page.reload();await button.click();
      await dialog.locator('pre').filter({hasText:'Personal Use License'}).waitFor();
      await dialog.getByRole('button',{name:'Close license'}).click();
      const version=page.getByRole('button',{name:'View changelog'});
      await version.click();
      const history=page.getByRole('dialog',{name:'Changelog'});
      await history.locator('.bk-changelog-list li').first().waitFor();
      assert.equal(await history.getByText('Retrospective milestones',{exact:false}).count(),0);
      assert.equal(await history.locator('.bk-changelog-intro').count(),0);
      assert.equal(await history.locator('.bk-changelog-list li strong').last().textContent(),'v0.1.0');
      assert.equal(await history.locator('.bk-changelog-current').count(),1);
      await page.keyboard.press('Escape');
      assert.equal(await history.isVisible(),false);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Footer Bakugan picker uses six B2 emblems and remembers selection',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(v=>document.querySelector('.bk-web-footer .bk-update-version')?.textContent==='v'+v,require('../package.json').version);
      const trigger=page.getByRole('button',{name:'Choose footer Bakugan'});
      await trigger.click();
      const picker=page.getByRole('group',{name:'Footer Bakugan'});
      assert.equal(await picker.getByRole('button').count(),6);
      await picker.getByRole('button',{name:'Darkus',exact:true}).click();
      await page.waitForFunction(()=>!document.querySelector('.bk-footer-ball-outgoing'));
      assert.equal(await trigger.locator('img').count(),1);
      assert.equal(await page.locator('.bk-update-credit').textContent(),'Developed by Pop459');
      assert.equal(await picker.isVisible(),false);
      assert.equal(await trigger.locator('img').getAttribute('src'),await page.evaluate(()=>bkBallArt.attrUri('Darkus')));
      assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),await page.evaluate(()=>bkBallArt.attrUri('Darkus')));
      await page.reload();
      await page.getByRole('button',{name:'Choose footer Bakugan'}).waitFor();
      assert.equal(await trigger.locator('img').getAttribute('src'),await page.evaluate(()=>bkBallArt.attrUri('Darkus')));
      assert.equal(await page.locator('link[rel=icon]').getAttribute('href'),await page.evaluate(()=>bkBallArt.attrUri('Darkus')));
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Special treatment palettes retain their variant colors and opacity', async () => {
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try {
      const cases=[
        ['Meta Dragonoid','Pyrus','BakuSurge','','surge','#111317','#b91f22',false],
        ['Taylean','Subterra','BakuSurge','','surge','#111317','#b91f22',false],
        ['Bolcanon','Ventus','BakuSurge','','surge','#111317','#b91f22',false],
        ['Helix Dragonoid','Ventus','BakuStealth','','stealth-ventus','#111317','#398e43',false],
        ['Lumino Dragonoid','Pyrus','BakuStealth','','stealth-lumino','#aa9275','#71604c',false],
        ['Ultra Dragonoid','Pyrus','BakuNeon','','neon-pyrus','#ff582c','#232831',true],
        ['Stug','Pyrus','BakuNeon','Pink','neon-pink','#ff4aaa','#232831',true],
        ['Percival','Ventus','BakuNeon','','neon-ventus','#6aff58','#232831',true],
        ['Dual Elfin','Pyrus','BakuLyte','','lyte-pyrus','#ff6240','#e7e9ec',true],
        ['Helix Dragonoid','Pyrus','Evil Twin','','evil-helix','#702631','#456477',false],
        ['Dharak','Haos','Evil Twin','','evil-dharak','#f0efe8','#a4bccf',false],
        ['Coredem','Subterra','Evil Twin','','evil-coredem','#493124','#903b3d',false],
        ['Gif Jinryu','Aquos','Black','','blackgold','#111214','#c79b2d',false],
        ['Blan Shoult','Haos','Black and Gold','','blackgold','#111214','#c79b2d',false],
        ['Beambrak','Pyrus','BakuBlaster','','a-Pyrus','#c42a1c','#c3ccd8',false]
      ];
      const results=await page.evaluate(cases=>cases.map(([bakugan,group,finish,notes,k,b,a,glass])=>{
        const r={bakugan,group,attribute:group,finish,notes,variant:0,season:'Mechtanium Surge'};
        const art=window.bkBallArt, svg=art.ball('test',r,50,50,50), parts=window.bkArmorParts(r,'test');
        const background=art.ballBg(r);
        const payload=background.match(/url\("data:image\/svg\+xml,([^"]+)"\)$/);
        if(!payload)throw new Error('Missing encoded artwork: '+bakugan);
        const uri=decodeURIComponent(payload[1]);
        return {name:bakugan,kind:art.kind(r)===k,opacity:art.clear(r)===glass,
          shell:parts.tl.includes(b),accent:svg.includes(a)&&uri.includes(a),uri};
      }),cases);
      for(const {name,kind,opacity,shell,accent} of results)assert.ok(kind&&opacity&&shell&&accent,name);
      assert.notEqual(results[5].uri,results[6].uri);
      assert.deepEqual(errors,[]);
    } finally {await ctx.close();}
  });

  await t.test('Showcase attribute emblems use opaque canonical artwork', async () => {
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try {
      await page.locator('#attribute-champions').scrollIntoViewIfNeeded();
      await page.locator('#attribute-champions [data-draw="champs"] .bk-champ header .bk-ballc').first().waitFor();
      const emblems=await page.locator('#attribute-champions [data-draw="champs"] .bk-champ header').evaluateAll(headers=>headers.map(h=>{
        const a=h.querySelector('h3').textContent, ball=h.querySelector('.bk-ballc');
        const expected=document.createElement('div');
        expected.style.background=window.bkBallArt.ballBg(window.bkBallArt.attrBall(a));
        return {attribute:a,opaque:!ball.classList.contains('clear'),canonical:ball.style.background===expected.style.background};
      }));
      assert.deepEqual(emblems.map(e=>e.attribute).sort(),['Aquos','Darkus','Haos','Pyrus','Subterra','Ventus']);
      assert.ok(emblems.every(e=>e.opaque&&e.canonical),JSON.stringify(emblems));
      assert.deepEqual(errors,[]);
    } finally {await ctx.close();}
  });

  await t.test('Support donut uses rendered inline category artwork at shared positions',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.locator('.bk-ksw [data-k="support"]').click();
      const chart=page.locator('.bk-scase .bk-donut'),icons=chart.locator('svg.bk-donut-icon');
      await icons.first().waitFor({state:'attached'});
      const checks=await chart.evaluate(el=>[...el.querySelectorAll('svg.bk-donut-icon')].map(im=>{
        const d=im.__data__,arc=d3.arc().innerRadius(114*.64).outerRadius(114),[x,y]=arc.centroid(d);
        const shape=im.querySelector('g'), bounds=shape.getBBox();
        return {size:im.getAttribute('width')==='26'&&im.getAttribute('height')==='26',center:Math.abs(+im.getAttribute('x')+13-x)<.01&&Math.abs(+im.getAttribute('y')+13-y)<.01,visible:+im.getAttribute('opacity')===(d.endAngle-d.startAngle>.3?1:0),art:bounds.width>0&&bounds.height>0&&!!im.querySelector('circle'),passive:getComputedStyle(im).pointerEvents==='none',type:d.data.key};
      }));
      assert.ok(checks.some(c=>c.type==='Trap'),'Trap must be present');
      assert.ok(checks.every(({type,...c})=>Object.values(c).every(Boolean)));
      assert.equal(await icons.count(),await chart.locator('svg > g > path').count()-await icons.locator('g > path').count());
      assert.equal(await chart.locator('image').count(),0);
      const rows=page.locator('.bk-scase .bk-rows .bk-row');
      assert.equal(await rows.locator('.bk-support-row-icon svg').count(),checks.length);
      const disc=chart.locator('.bk-support-badge-disc').first();
      const dark=await disc.evaluate(el=>getComputedStyle(el).fill);
      await page.locator('#bk-theme').click();
      await page.waitForFunction(()=>document.querySelector('.bk').classList.contains('light'));
      assert.notEqual(await disc.evaluate(el=>getComputedStyle(el).fill),dark);
      await page.locator('#bk-theme').click();
      await page.locator('.bk-smodes [data-sm="all"]').click();
      assert.equal(await icons.count(),checks.length);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Donut icons never flash for undersized slices during view switches',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    try{
      await page.evaluate(()=>{
        window.__donutFlashes=[];
        const sample=()=>{
          for(const icon of document.querySelectorAll('.bk-donut-icon')){
            const d=icon.__data__;
            if(d&&d.endAngle-d.startAngle<=.3&&+icon.getAttribute('opacity')>0)window.__donutFlashes.push(d.data.key||d.data.attribute);
          }
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
      for(const kind of ['support','bakugan','support','bakugan']){
        await page.locator('.bk-ksw [data-k="'+kind+'"]').click();
        await page.waitForTimeout(650);
      }
      assert.deepEqual(await page.evaluate(()=>window.__donutFlashes),[]);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Support breakdown zooms into one group and hides the others', async () => {
    const {ctx, page, errors} = await open(browser, url, {width: 1280, height: 900});
    await page.click('#display-case .bk-ksw button:nth-child(2)');
    await page.waitForSelector('#display-case .bk-sbox .bk-fb');
    const groups = await page.$$eval('#display-case .bk-sbox>.bk-fg', (els) => els.map((e) => e.dataset.k));
    assert.ok(groups.length >= 2);
    await page.click(`#display-case .bk-sbox>.bk-fg[data-k="${groups[0]}"]`, {force: true});
    await page.waitForSelector('#display-case .bk-sbox.zoomed');
    const away = await page.$$eval('#display-case .bk-sbox>.bk-fg.away', (els) => els.map((e) => e.dataset.k));
    assert.deepEqual(away.sort(), groups.slice(1).sort());
    await page.keyboard.press('Escape');
    await page.waitForSelector('#display-case .bk-sbox:not(.zoomed)');
    assert.equal(await page.$$eval('#display-case .bk-sbox .away', (e) => e.length), 0);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test('Support Breakdown groups by bonus, retains pieces and restores Type',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.locator('#display-case [data-k=support]').click();
      await page.locator('#display-case .bk-sbox .bk-fb').first().waitFor();
      const expected=await page.evaluate(()=>{
        const rows=dash.data('support').data;
        window.__supportBall=document.querySelector('#display-case .bk-sbox .bk-fb');
        return {total:rows.length,groups:[...new Set(rows.map(bkPowerMetric.supportTier))].sort()};
      });
      const button=page.locator('#display-case button[data-sm=power]');
      assert.equal(await button.textContent(),'G-Power');
      assert.equal(await button.locator('svg').count(),1);
      assert.equal(await button.locator('.bk-icon-label').textContent(),'G-Power');
      assert.equal(await button.locator('svg path').getAttribute('d'),await page.locator('#display-case button[data-mode=power] svg path').getAttribute('d'));
      await button.click();
      await page.waitForFunction(({total,groups})=>{
        const box=document.querySelector('#display-case .bk-sbox');
        return box.querySelectorAll('.bk-fb').length===total &&
          JSON.stringify([...box.querySelectorAll('.bk-fg:not(.leave)')].map(e=>e.dataset.k).sort())===JSON.stringify(groups)
          &&document.querySelector('#display-case .bk-scase .bk-dc .v').textContent===String(total);
      },expected).catch(async e=>{
        const actual=await page.evaluate(()=>({total:document.querySelectorAll('#display-case .bk-sbox .bk-fb').length,groups:[...document.querySelectorAll('#display-case .bk-sbox .bk-fg:not(.leave)')].map(n=>n.dataset.k).sort(),center:document.querySelector('#display-case .bk-scase .bk-dc .v').textContent}));
        throw new Error('Support power render failed: '+JSON.stringify({expected,actual,errors:errors.map(String)})+'; '+e.message);
      });
      assert.equal(await page.evaluate(()=>window.__supportBall.isConnected),true);
      await page.locator('#display-case button[data-sm=type]').click();
      await page.waitForFunction(()=>document.querySelector('#display-case .bk-scase .bk-dc .v').textContent.startsWith('$'));
      assert.equal(await page.evaluate(()=>window.__supportBall.isConnected),true);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Champions and Inventory switch between Bakugan and Support', async () => {
    const {ctx, page, errors} = await open(browser, url, {width: 1280, height: 900});
    await page.click('#attribute-champions .bk-ksw button:nth-child(2)');
    await page.waitForSelector('#attribute-champions .bk-tpv.on .bk-schamp');
    await page.click('#all-pieces [data-iside=support]');
    await page.waitForFunction(() => document.querySelector('#all-pieces').classList.contains('side-sup'));
    // Empty categories keep their filter hidden.
    const hidden = await page.$$eval('#all-pieces .bk-af[data-stype="Mechtogan"]', (els) => els.every((e) => e.hidden));
    const anyMech = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data/support.json'), 'utf8')).values.some((r) => r[2] === 'Mechtogan');
    assert.equal(hidden, !anyMech);
    await page.click('#all-pieces [data-iside=bakugan]');
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test('Wishlist photo size switches resize existing tiles across subpages',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      for(const sub of ['bakugan','support','cards']){
        await page.locator('[data-wsub='+sub+']').click();
        const tile=page.locator('#wish-gallery .bk-wsv.on .bk-wtile').first();
        await tile.waitFor({state:'visible'});
        await tile.evaluate(el=>{window.__sizeTile=el;});
        const widths=[];
        for(const size of ['s','m','l']){
          await page.locator('[data-wsize='+size+']').click();
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          widths.push((await tile.boundingBox()).width);
          assert.equal(await tile.evaluate(el=>el===window.__sizeTile),true);
          assert.equal(await page.locator('[data-wsize='+size+']').getAttribute('aria-pressed'),'true');
        }
        assert.ok(widths[0]<widths[1]&&widths[1]<widths[2],sub+': '+widths.join(','));
      }
      await page.reload();
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      assert.equal(await page.locator('[data-wsize=l]').getAttribute('aria-pressed'),'true');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Wishlist shows its photos and switches subpages; Edit is interactive', async () => {
    const {ctx, page, errors} = await open(browser, url, {width: 1280, height: 900});
    await page.click('.bk-tab[data-tab=wishlist]');
    await page.waitForSelector('#wish-gallery .bk-wsv.on .bk-wtile img');
    await page.waitForFunction(() => [...document.querySelectorAll('#wish-gallery .bk-wsv.on .bk-wtile img')].slice(0, 4).every((i) => i.complete && i.naturalWidth > 0));
    for (const sub of ['support', 'cards', 'bakugan']) {
      await page.click(`[data-wsub=${sub}]`);
      await page.waitForFunction((s) => document.querySelector('#wish-gallery .bk-wsv.on').dataset.sub === s, sub);
    }
    await page.click('.bk-tab[data-tab=config]');
    await page.waitForSelector('.bk-ed-t tbody tr');
    const ed = await page.evaluate(() => ({add: !!(document.querySelector('.bk-ed-add') || {}).offsetParent, del: [...document.querySelectorAll('.bk-ed-del')].some((b) => b.offsetParent), ro: [...document.querySelectorAll('input.bk-ed-in')].every((i) => i.readOnly)}));
    assert.deepEqual(ed, {add: true, del: true, ro: false});
    await page.click('.bk-tab[data-tab=collection]');
    await page.waitForTimeout(400);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  for (const [width, motion] of [[768, 'reduce'], [1280, 'no-preference']]) {
    await t.test('compact tier gallery preserves nodes and preferences at '+width, async () => {
      const {ctx,page,errors} = await open(browser,url,{width,height:900},motion);
      const selector = '#tier-list .bk-chip';
      const toggle = page.locator('#bk-tier-compact');
      await toggle.scrollIntoViewIfNeeded();
      await page.waitForSelector(selector);
      const visibleIds = () => page.locator(selector).evaluateAll(es => es.filter(e=>e.getClientRects().length).map(e=>e.dataset.id));
      const full = await visibleIds();
      const total = await page.locator(selector).count();
      assert.ok(total >= full.length && full.length > 0);
      await page.evaluate(() => { window.__tierNode=document.querySelector('#tier-list .bk-chip'); window.__tierAnimations=[]; const original=Element.prototype.animate; Element.prototype.animate=function(...args){ if(this.closest('#tier-list')) window.__tierAnimations.push(this.className); return original.apply(this,args); }; });
      if(motion==='no-preference')await page.waitForTimeout(500);
      await toggle.click();
      await page.waitForFunction(() => document.querySelector('#tier-list').classList.contains('compact'));
      // Balls move by compositor transforms (FLIP); only on-screen balls are measured and moved.
      const movingDots = () => page.locator('#tier-list .bk-chip .dot').evaluateAll(es => es.filter(e => e.style.transform || getComputedStyle(e).transform !== 'none').length);
      const moving = await movingDots();
      const running = await page.locator('#tier-list .bk-flip-run').count();
      assert.ok(moving <= total, 'Each piece has at most one moving dot');
      if (motion === 'reduce') assert.equal(running,0);
      await page.waitForTimeout(600);
      assert.equal(await movingDots(),0);
      assert.equal(await page.locator('#tier-list .bk-flip,.bk-flip-ghosts').count(),0);
      if(motion==='no-preference'){
        const stats=await page.evaluate(()=>window.bkTierMotionStats);
        assert.ok(stats && stats.tracks>0 && stats.tracks<=total,'The transition must actually move balls');
        assert.equal(stats.mode,'compositor');
        assert.equal(stats.duration,500);
        assert.equal(stats.reason,'completed');
        console.log('Compact motion:',JSON.stringify(stats));
      }
      const compact = await visibleIds();
      assert.equal(compact.length,total);
      assert.equal(new Set(compact).size,total);
      assert.ok(full.every(id=>compact.includes(id)));
      assert.ok(await page.evaluate(()=>window.__tierNode===document.querySelector('#tier-list .bk-chip')));
      assert.equal(await page.locator('#tier-list .bk-tlbadge:visible,#tier-list .bk-chip > span:visible,#tier-list .bk-chip > b:visible,#tier-list .bk-more:visible').count(),0);
      assert.ok(await page.locator('#tier-list .bk-compact-head:visible').count() > 0);
      assert.equal(await page.locator('#tier-list .bk-chip .dot').first().evaluate(e=>getComputedStyle(e).width),'15px');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.evaluate(()=>{window.__opened=null;window.addEventListener('bk:open',e=>window.__opened=e.detail.id,{once:true});});
      await page.locator(selector).first().focus();
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(()=>window.__opened),compact[0]);
      await page.keyboard.press('Escape');
      await page.evaluate(()=>document.getElementById('bk-tier-compact').click());
      await page.waitForTimeout(600);
      assert.deepEqual(await visibleIds(),full);
      const animations=await page.evaluate(()=>window.__tierAnimations);
      assert.equal(animations.length,0,'Do not allocate independent Web Animations per ball');
      await toggle.click();
      await page.waitForTimeout(600);
      await page.locator('#all-pieces .bk-pvsw [data-pv=table]').click();
      assert.equal(await toggle.isVisible(),false);
      await page.locator('#all-pieces .bk-pvsw [data-pv=tiers]').click();
      assert.equal(await toggle.getAttribute('aria-pressed'),'true');
      await page.reload();
      // Wait for the data before scrolling: the page grows as it loads, and the tier list draws only once it is near
      // the viewport, so a scroll made too early can leave it below the fold and never drawn.
      await page.waitForFunction(()=>window.dash&&['priced','b1','bakutech'].every(n=>window.dash.data(n).status==='ok'));
      await page.locator('#tier-list').scrollIntoViewIfNeeded();
      await page.waitForSelector(selector);
      assert.equal(await toggle.getAttribute('aria-pressed'),'true');
      assert.equal((await visibleIds()).length,total);
      assert.deepEqual(errors,[]);
      await ctx.close();
    });
  }

  await t.test('compact preference is suspended on phones and restored on desktop', async () => {
    const {ctx,page,errors}=await open(browser,url,{width:390,height:844});
    await page.evaluate(()=>localStorage.setItem('bk-tier-compact','1'));
    await page.reload();
    await page.locator('#tier-list').scrollIntoViewIfNeeded();
    await page.waitForSelector('#tier-list .bk-chip');
    assert.equal(await page.locator('#bk-tier-compact').isVisible(),false);
    assert.equal(await page.locator('#tier-list').evaluate(e=>e.classList.contains('compact')),false);
    assert.equal(await page.evaluate(()=>localStorage.getItem('bk-tier-compact')),'1');
    await page.setViewportSize({width:1280,height:900});
    await page.waitForFunction(()=>document.querySelector('#tier-list').classList.contains('compact'));
    assert.equal(await page.locator('#bk-tier-compact').isVisible(),true);
    await page.setViewportSize({width:390,height:844});
    await page.waitForFunction(()=>!document.querySelector('#tier-list').classList.contains('compact'));
    assert.equal(await page.locator('#bk-tier-compact').isVisible(),false);
    assert.deepEqual(errors,[]);
    await ctx.close();
  });

  await t.test('favicon resolves and dense Support prices use non-overlapping strips', async () => {
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    const icon=await page.locator('link[rel=icon]').getAttribute('href');
    assert.equal(icon,await page.evaluate(()=>bkBallArt.attrUri('Pyrus')));
    assert.equal(await page.evaluate(async()=>{const img=new Image();img.src=document.querySelector('link[rel=icon]').href;await img.decode();return img.naturalWidth>0;}),true);
    await page.locator('#all-pieces [data-iside=support]').click();
    // Force the narrow strip layout regardless of current market price distribution.
    await page.setViewportSize({width:390,height:844});
    const strips=page.locator('[data-draw=supSwarm] .bk-strips');
    await strips.waitFor();
    const expected=JSON.parse(fs.readFileSync(path.join(ROOT,'web/data/support.json'),'utf8')).values.slice(1).filter(r=>Number(String(r[6]).replace(/[$,]/g,''))>0).length;
    assert.equal(await strips.locator('.bk-sdisc').count(),expected);
    assert.ok(await strips.evaluate(el=>{const bounds=el.getBoundingClientRect();return [...el.querySelectorAll('.bk-sdisc')].every(e=>{const r=e.getBoundingClientRect();return r.left>=bounds.left-1&&r.right<=bounds.right+1&&r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1;});}));
    assert.deepEqual(errors,[]);
    await ctx.close();
  });

  await t.test('light theme and backup export', async () => {
    const {ctx, page, errors} = await open(browser, url, {width: 1280, height: 900});
    await page.click('#bk-theme');
    assert.ok(await page.evaluate(() => document.querySelector('.bk').classList.contains('light')));
    await page.waitForFunction(()=>window.dash.data('wishlist').status==='ok' && ['priced','b1','bakutech','support'].every(n=>window.dash.data(n).status==='ok'));
    const b = await page.evaluate(() => window.bkBackup.export());
    assert.equal(b.format, 'bakugan-tracker');
    assert.equal(b.version,2);
    assert.ok(b.datasets.wishlist.values.length>1);
    assert.equal(b.photos.mode,'published-references');
    assert.equal(b.datasets.support.values.length - 1, support);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
  await t.test('backup preview, cancellation, local restore, legacy migration and reset', async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    await page.waitForFunction(()=>['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
    const original=await page.evaluate(()=>window.bkBackup.export());
    const candidate=JSON.parse(JSON.stringify(original));
    candidate.datasets.wishlist.values[1][6]='Got';
    candidate.datasets.support.values[1][7]='$123';
    const dialog=page.locator('.bk-backup-dialog:not(.bk-offline-dialog):not(.bk-sync-dialog)');
    const show=()=>page.getByRole('button',{name:'Collection backup'}).click();
    const choose=async b=>dialog.locator('input[type=file]').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(b))});
    await show();await choose(candidate);
    await dialog.locator('[data-preview] table').waitFor();
    await dialog.locator('[data-close]').click();
    assert.deepEqual(await page.evaluate(()=>window.bkBackup.export()),original);
    await show();await choose(candidate);
    await dialog.locator('[data-restore]').waitFor();
    await Promise.all([page.waitForEvent('load'),dialog.locator('[data-restore]').click()]);
    await page.waitForFunction(()=>window.bkBackup&&window.dash.data('wishlist').status==='ok');
    assert.deepEqual((await page.evaluate(()=>window.bkBackup.export())).datasets,candidate.datasets);
    const legacy={...original,version:1,datasets:{...original.datasets}};delete legacy.datasets.wishlist;
    await page.evaluate(b=>window.bkBackup.restore(b),legacy);
    assert.equal((await page.evaluate(()=>window.bkBackup.export())).datasets.wishlist.values[1][6],'Got');
    const invalid=JSON.parse(JSON.stringify(candidate));invalid.datasets.wishlist.values.push(invalid.datasets.wishlist.values[1]);
    const before=await page.evaluate(()=>window.bkBackup.export());
    await assert.rejects(page.evaluate(b=>window.bkBackup.restore(b),invalid));
    assert.deepEqual(await page.evaluate(()=>window.bkBackup.export()),before);
    await show();
    page.once('dialog',d=>d.accept());
    await Promise.all([page.waitForEvent('load'),dialog.locator('[data-reset]').click()]);
    await page.waitForFunction(()=>window.bkBackup&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
    assert.deepEqual((await page.evaluate(()=>window.bkBackup.export())).datasets,original.datasets);
    assert.equal(await page.evaluate(()=>window.bkBackup.isRestored()),false);
    assert.deepEqual(errors,[]);await ctx.close();
  });

  await t.test('portable archive: photos restore into this browser and failures change nothing', async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'reduce',{serviceWorkers:'block'});
    const ready=()=>page.waitForFunction(()=>window.bkBackup&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
    await ready();
    const exportNow=()=>page.evaluate(()=>window.bkBackup.export());
    const original=await exportNow();
    // Export: every published photo the Wishlist uses travels in the archive.
    const exported=await page.evaluate(async()=>{const blob=await window.bkBackup.exportArchive();const r=await window.bkBackup.readArchive(new Uint8Array(await blob.arrayBuffer()));return {size:blob.size,photos:r.photos.size,missing:r.missing.length,type:blob.type};});
    assert.equal(exported.type,'application/zip');
    assert.equal(exported.photos+exported.missing,original.photos.ids.length);
    assert.ok(exported.photos>=original.photos.ids.length-2,'nearly every photo is packed');
    // An archive whose first photo is swapped for the second: restoring it serves the local copy.
    const [a,b]=original.photos.ids;
    const prefs={'bk-theme':'light','bk-wsize':'l','bk-tier-compact':'1'};
    const zip=await page.evaluate(async([a,b,prefs])=>{const bk=window.bkBackup.export();bk.settings=prefs;
      const bytes=async id=>new Uint8Array(await (await fetch('data/photos/'+id+'.webp')).arrayBuffer());
      return Array.from(await window.bkArchive.pack(bk,[{id:a,bytes:await bytes(b)},{id:b,bytes:await bytes(b)}]));},[a,b,prefs]);
    const restoreZip=()=>page.evaluate(async z=>{const r=await window.bkBackup.readArchive(new Uint8Array(z));await window.bkBackup.restore(r.backup,r.photos);},zip);
    await restoreZip();
    const local=()=>page.evaluate(([a,b])=>[window.bkPhotoUrl('/_blob/'+a),window.bkPhotoUrl('/_blob/'+b)],[a,b]);
    assert.ok((await local()).every(u=>u.startsWith('blob:')));
    assert.equal(await page.evaluate(()=>localStorage.getItem('bk-wsize')),'l');
    // Restoring the same archive again lands in the same place.
    const once=await exportNow();assert.deepEqual(once.settings,prefs,'restore must preserve exact saved preferences');await restoreZip();assert.deepEqual(await exportNow(),once);
    // Survives a reload, photos included.
    await page.reload();await ready();
    assert.ok((await local()).every(u=>u.startsWith('blob:')));
    assert.deepEqual(await exportNow(),once);
    // Two operations at once: one runs, the other is refused.
    const both=await page.evaluate(async z=>{const r=await window.bkBackup.readArchive(new Uint8Array(z));const s=await Promise.allSettled([window.bkBackup.restore(r.backup,r.photos),window.bkBackup.restore(r.backup,r.photos)]);return s.map(x=>x.status+':'+(x.reason?x.reason.message:''));},zip);
    assert.deepEqual(both.map(x=>x.split(':')[0]).sort(),['fulfilled','rejected']);
    assert.ok(both.some(x=>/already running/.test(x)));
    // Storage full partway through: nothing changes, including which photos are local.
    const stamp=async()=>({data:await exportNow(),store:await page.evaluate(()=>{const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);o[k]=localStorage.getItem(k);}return o;}),photos:await local()});
    const before=await stamp();
    const quota=await page.evaluate(async b=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='bk-theme'&&v==='dark')throw new DOMException('full','QuotaExceededError');return set.call(this,k,v);};
      try{await window.bkBackup.restore(b);return 'restored';}catch(e){return e.name+' '+e.message;}finally{Storage.prototype.setItem=set;}},{...original,settings:{'bk-theme':'dark'}});
    assert.match(quota,/QuotaExceeded/);
    assert.deepEqual(await stamp(),before);
    // Bad settings, a duplicate ID and a missing ID are refused before anything is touched.
    for(const bad of [
      {...original,settings:{'bk-theme':'purple'}},
      {...original,settings:{'bk-collection-restore-v2':'{}'}},
    ])await assert.rejects(page.evaluate(b=>window.bkBackup.restore(b),bad));
    const dupe=JSON.parse(JSON.stringify(original));dupe.datasets.priced.values.push(dupe.datasets.priced.values[1]);
    const noid=JSON.parse(JSON.stringify(original));noid.datasets.wishlist.values[2][0]='';
    for(const bad of [dupe,noid])await assert.rejects(page.evaluate(b=>window.bkBackup.restore(b),bad));
    assert.deepEqual(await stamp(),before);
    // The dialog: a malformed file is reported, a good archive previews, and closing it changes nothing.
    const dialog=page.locator('.bk-backup-dialog:not(.bk-offline-dialog):not(.bk-sync-dialog)');
    await page.getByRole('button',{name:'Collection backup'}).click();
    await dialog.locator('input[type=file]').setInputFiles({name:'broken.zip',mimeType:'application/zip',buffer:Buffer.from('PK\x03\x04 this is not really a zip')});
    await page.waitForFunction(()=>/Damaged archive/.test(document.querySelector('.bk-backup-dialog [data-status]').textContent));
    assert.equal(await dialog.locator('[data-restore]').isHidden(),true);
    await dialog.locator('input[type=file]').setInputFiles({name:'backup.zip',mimeType:'application/zip',buffer:Buffer.from(zip)});
    await page.waitForFunction(()=>/2 photos included/.test(document.querySelector('.bk-backup-dialog [data-status]').textContent));
    await dialog.locator('[data-close]').click();
    assert.deepEqual(await stamp(),before);
    // Back to published data: the fetch fails first and nothing moves; then it works, photos return to the
    // published ones, and preferences stay.
    await page.route('**/data/priced.json',r=>r.fulfill({status:500,body:'down'}));
    await assert.rejects(page.evaluate(()=>window.bkBackup.reset()));
    assert.deepEqual(await stamp(),before);
    await page.unroute('**/data/priced.json');
    await page.evaluate(()=>window.bkBackup.reset());
    assert.equal(await page.evaluate(()=>window.bkBackup.isRestored()),false);
    assert.deepEqual((await exportNow()).datasets,original.datasets);
    assert.deepEqual(await local(),['data/photos/'+a+'.webp','data/photos/'+b+'.webp']);
    for(const [k,v] of Object.entries(prefs))assert.equal(await page.evaluate(k=>localStorage.getItem(k),k),v);
    // A legacy (version 1) backup restored now keeps the current Wishlist.
    const legacy={...original,version:1,datasets:{...original.datasets}};delete legacy.datasets.wishlist;
    await page.evaluate(b=>window.bkBackup.restore(b),legacy);
    assert.deepEqual((await exportNow()).datasets.wishlist,original.datasets.wishlist);
    await page.evaluate(()=>window.bkBackup.reset());
    assert.deepEqual(errors.filter(e=>!/500|priced\.json/.test(e)),[]);await ctx.close();
  });

  await t.test('rapid normal-motion page switching settles one interactive page',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    await page.evaluate(()=>{for(const name of ['wishlist','config','collection','wishlist','config'])document.querySelector('.bk-tab[data-tab="'+name+'"]').click();});
    await page.waitForFunction(()=>{const p=document.querySelector('#config');return p&&!p.hidden&&!p.inert&&[...document.querySelectorAll('.bk-page')].filter(x=>!x.hidden&&!x.inert).length===1&&!document.querySelector('.bk-ghost,.bk-enter,.bk-leave');});
    assert.equal(await page.locator('.bk-tab[data-tab=config]').getAttribute('aria-selected'),'true');
    await page.locator('.bk-tab[data-tab=collection]').click();
    await page.waitForFunction(()=>!document.querySelector('.bk-ghost,.bk-enter,.bk-leave'));
    assert.deepEqual(errors,[]);await ctx.close();
  });

  await t.test('wishlist has no planning controls and keeps its photos in place',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    await page.click('.bk-tab[data-tab=wishlist]');
    const tiles=page.locator('#wish-gallery .bk-wsv.on .bk-wtile');
    await tiles.first().waitFor();
    const a=await tiles.first().getAttribute('data-id');
    await page.evaluate(()=>{window.__nodes=[...document.querySelectorAll('#wish-gallery .bk-wtile')];});
    assert.equal(await page.locator('#bk-wplanner, [data-draw=wPlan], .bk-wplan-tag').count(),0);
    await page.locator(`#wish-gallery .bk-wtile[data-id="${a}"]`).click();
    await page.waitForSelector('.bk-wv.open');
    assert.equal(await page.locator('.bk-wv.open .bk-wplan-edit, .bk-wv.open [aria-label="Target price in dollars"]').count(),0);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('.bk-wv.open'));
    assert.ok(await page.evaluate(()=>window.__nodes.every(t=>t.isConnected)));
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#wish-gallery .bk-wsv:not(.on)')].every(v=>v.inert)));
    assert.deepEqual(errors,[]);await ctx.close();
  });

  await t.test('wishlist fits a phone and the light theme',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:390,height:844});
    await page.click('.bk-tab[data-tab=wishlist]');
    await page.locator('#wish-gallery .bk-wsv.on .bk-wtile').first().waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.click('#bk-theme');
    assert.ok(await page.evaluate(()=>document.querySelector('.bk').classList.contains('light')));
    assert.deepEqual(errors,[]);await ctx.close();
  });

  await t.test('pre-Diecast-removal backup survives preview, restore and reload',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    const ready=()=>page.waitForFunction(()=>window.bkBackup&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
    await ready();
    const original=await page.evaluate(()=>window.bkBackup.export());
    const old=require('./fixtures/support-legacy.json');
    const historical={...original,datasets:{...original.datasets,support:old}};
    const dialog=page.locator('.bk-backup-dialog:not(.bk-offline-dialog):not(.bk-sync-dialog)');
    await page.getByRole('button',{name:'Collection backup'}).click();
    await dialog.locator('input[type=file]').setInputFiles({name:'historical.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(historical))});
    await dialog.locator('[data-preview] table').waitFor();
    await Promise.all([page.waitForEvent('load'),dialog.locator('[data-restore]').click()]);
    await ready();
    const exported=await page.evaluate(()=>window.bkBackup.export());
    assert.deepEqual(exported.datasets.support.values[0],['#','Name','Type','Season','Attribute','Accent','Est. Value (USD)','Notes','G-Power']);
    assert.ok(exported.datasets.support.values.slice(1).every(r=>r[8]===''),'legacy support markings remain blank');
    const falcon=exported.datasets.support.values.find(r=>r[0]==='6');
    assert.equal(falcon[6],'$20');assert.match(falcon[7],/Diecast/);
    assert.equal(await page.evaluate(()=>window.dash.data('support').data.some(r=>r.name==='Falcon Fly'&&r.diecast&&r.value===20)),true);
    await page.evaluate(()=>window.bkBackup.reset());
    // Also exercise a historical backup already persisted by an earlier release.
    await page.evaluate(async b=>{
      await new Promise((resolve,reject)=>{
        const req=indexedDB.open('bk-photos',1);
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{const db=req.result,t=db.transaction('meta','readwrite');t.objectStore('meta').delete('collection');t.oncomplete=()=>{db.close();resolve();};t.onerror=()=>{db.close();reject(t.error);};};
      });
      localStorage.setItem('bk-collection-restore-v2',JSON.stringify(b));
    },historical);
    await page.reload();await ready();
    assert.deepEqual((await page.evaluate(()=>window.bkBackup.export())).datasets.support,exported.datasets.support);
    assert.deepEqual(errors,[]);await ctx.close();
  });

  await t.test('flat Wishlist viewer and labelled icon controls work in both themes',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:390,height:844});
    await page.waitForFunction(()=>window.bkBallArt&&window.bk&&window.dash.data('wishlist').status==='ok');
    const icons=page.locator('button.bk-icon-switch');
    assert.ok(await icons.count()>0,'existing icon controls are present');
    const powerButton=page.locator('#display-case button[data-mode=power]');
    assert.equal(await powerButton.textContent(),'G-Power');
    assert.equal(await powerButton.getAttribute('aria-label'),'G-Power');
    assert.equal(await powerButton.locator('svg').count(),1);
    for(const button of await icons.all()){
      const label=await button.getAttribute('aria-label');
      assert.equal(await button.locator('.bk-icon-label').textContent(),label);
      assert.equal(await button.locator('svg').count(),1);
    }
    assert.equal(await page.locator('#attribute-champions h2').textContent(),'Showcase');
    await page.locator('.bk-tab[data-tab=wishlist]').click();
    const tile=page.locator('#wish-gallery .bk-wsv.on .bk-wtile').first();
    await tile.waitFor();
    for(const theme of ['dark','light']){
      if(theme==='light')await page.locator('#bk-theme').click();
      assert.equal(await tile.evaluate(e=>getComputedStyle(e).boxShadow),'none');
      await tile.click();
      const viewer=page.locator('.bk-wv.open .bk-wv-box');
      await viewer.waitFor();
      assert.equal(await viewer.evaluate(e=>getComputedStyle(e).boxShadow),'none');
      assert.ok(await viewer.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1;}));
      await page.keyboard.press('Escape');
      await viewer.waitFor({state:'hidden'});
    }
    assert.deepEqual(errors,[]);await ctx.close();
  });

  await t.test('Breakdown All packs every piece into one cluster, for Bakugan and Support',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.locator('#display-case').scrollIntoViewIfNeeded();
      await page.click('#display-case .bk-fmode button[data-mode=all]');
      await page.waitForFunction(()=>document.querySelectorAll('#display-case .bk-dcase:not(.bk-scase) .bk-fg').length===1);
      // The attribute panel stays, and hovering an attribute spotlights only its balls.
      assert.equal(await page.$eval('#display-case .bk-dv[data-v=attr]',e=>e.classList.contains('on')),true);
      await page.locator('#display-case .bk-dv.on .bk-row').first().hover();
      const lit=await page.$$eval('#display-case .bk-dcase:not(.bk-scase) .bk-fb',bs=>bs.filter(b=>!b.classList.contains('dim')).length);
      const all=await page.$$eval('#display-case .bk-dcase:not(.bk-scase) .bk-fb',bs=>bs.length);
      assert.ok(lit>0&&lit<all);
      await page.mouse.move(2,2);
      await page.click('#display-case .bk-ksw button[data-k=support]');
      await page.click('#display-case .bk-smodes button[data-sm=all]');
      await page.waitForFunction(()=>document.querySelectorAll('#display-case .bk-sbox>.bk-fg').length===1);
      // The side panel still breaks Support down by type.
      assert.ok(await page.$$eval('#display-case .bk-scase .bk-row',r=>r.length)>1);
      await page.click('#display-case .bk-smodes button[data-sm=type]');
      await page.waitForFunction(()=>document.querySelectorAll('#display-case .bk-sbox>.bk-fg').length>1);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('backup operations cannot overlap across tabs',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      const second=await ctx.newPage();
      await second.goto(url);
      const ready=p=>p.waitForFunction(()=>window.bkBackup&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
      await Promise.all([ready(page),ready(second)]);
      const before=await second.evaluate(()=>window.bkBackup.export());
      // Hold the exact same origin-wide lock while another tab attempts a restore.
      await page.evaluate(async()=>{
        if(!navigator.locks)throw Error('Web Locks unavailable in test browser');
        await new Promise((ok,no)=>{
          navigator.locks.request('bk-collection-backup',()=>new Promise(release=>{window.__releaseBackupLock=release;ok();})).catch(no);
        });
      });
      try{
        await assert.rejects(second.evaluate(b=>window.bkBackup.restore(b),before),/already running in another tab/);
        assert.deepEqual(await second.evaluate(()=>window.bkBackup.export()),before);
        assert.equal(await second.evaluate(()=>window.bkBackup.isRestored()),false);
      }finally{await page.evaluate(()=>window.__releaseBackupLock());}
      await second.waitForFunction(async()=>{const s=await navigator.locks.query();return !s.held.some(l=>l.name==='bk-collection-backup');});
      await second.evaluate(b=>window.bkBackup.restore(b),before);
      assert.equal(await second.evaluate(()=>window.bkBackup.isRestored()),true);
      await second.evaluate(()=>window.bkBackup.reset());
      assert.equal(await second.evaluate(()=>window.bkBackup.isRestored()),false);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('compact tier filters animate keyed survivors and exiting balls',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    try{
      await page.locator('#bk-tier-compact').click();
      const list=page.locator('#tier-list .bk-tl');
      await list.locator('.bk-chip').first().waitFor();
      await list.scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>!document.querySelector('#tier-list .bk-flip'));
      await page.evaluate(()=>{window.bkCompactFilterMotionStats=null;document.querySelector('#all-pieces .bk-af[data-attr="Pyrus"]').click();});
      await page.waitForFunction(()=>window.bkCompactFilterMotionStats!==null);
      const stats=await page.evaluate(()=>window.bkCompactFilterMotionStats);
      assert.ok(stats.moves+stats.exits>0,'filter must move or remove visible balls');
      await page.waitForFunction(()=>!document.querySelector('.bk-flip-ghosts'));
      await page.evaluate(()=>{window.bkCompactFilterMotionStats=null;document.querySelector('#all-pieces .bk-af[data-attr=""]').click();});
      await page.waitForFunction(()=>window.bkCompactFilterMotionStats!==null);
      assert.ok((await page.evaluate(()=>window.bkCompactFilterMotionStats)).entries>0);
      await page.waitForFunction(()=>!document.querySelector('.bk-flip-ghosts'));
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('normal tier filters animate labeled chips and phone cards stay within viewport',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    try{
      const list=page.locator('#tier-list .bk-tl');
      await page.locator('#tier-list').scrollIntoViewIfNeeded();
      await list.locator('.bk-chip:visible').first().waitFor();
      await page.evaluate(()=>{window.bkCompactFilterMotionStats=null;document.querySelector('#all-pieces .bk-af[data-attr="Pyrus"]').click();});
      await page.waitForFunction(()=>window.bkCompactFilterMotionStats?.mode==='normal');
      const stats=await page.evaluate(()=>window.bkCompactFilterMotionStats);
      assert.ok(stats.moves+stats.exits>0);
      await page.waitForFunction(()=>!document.querySelector('.bk-filter-moving'));
      await page.setViewportSize({width:390,height:650});
      await list.locator('.bk-chip:visible').first().click();
      await page.waitForSelector('.bk-cv.open .bk-tc');
      const bounds=await page.locator('.bk-cv.open .bk-tc').evaluate(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight};});
      assert.ok(bounds.top>=0&&bounds.bottom<=bounds.height+1,JSON.stringify(bounds));
      const close=page.locator('.bk-cv.open .bk-tc-x');
      assert.ok((await close.boundingBox()).height>=44);
      await close.click();
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('tier filters reuse every matching chip and restore excluded nodes',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      const list=page.locator('#tier-list .bk-tl');
      await page.locator('#tier-list').scrollIntoViewIfNeeded();
      await list.locator('.bk-chip').first().waitFor();
      const count=await list.locator('.bk-chip').count();
      await page.evaluate(()=>{window.__tierNodes=new Map([...document.querySelectorAll('#tier-list .bk-chip')].map(n=>[n.dataset.id,n]));document.querySelector('#all-pieces .bk-af[data-attr="Pyrus"]').click();});
      await page.waitForFunction(n=>{const c=document.querySelectorAll('#tier-list .bk-chip').length;return c>0&&c<n;},count);
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#tier-list .bk-chip')].every(n=>window.__tierNodes.get(n.dataset.id)===n)));
      assert.equal(await page.evaluate(()=>window.bkTierRenderStats.created),0);
      await page.evaluate(()=>document.querySelector('#all-pieces .bk-af[data-attr=""]').click());
      await page.waitForFunction(n=>document.querySelectorAll('#tier-list .bk-chip').length===n,count);
      assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#tier-list .bk-chip')].every(n=>window.__tierNodes.get(n.dataset.id)===n)));
      assert.equal(await page.evaluate(()=>window.bkTierRenderStats.created),0);
      await list.locator('.bk-chip:visible').first().click();
      await page.waitForSelector('.bk-cv.open');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('universal search opens owned and wishlist entries and supports keyboard navigation',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>['all','support','wishlist'].every(n=>dash.data(n).status==='ok'));
      const palette=page.locator('#bk-find'), input=page.locator('#bk-find-q'), options=palette.locator('[role=option]');
      await page.locator('#bk-findbtn').click();
      await palette.waitFor();
      await input.fill('zzzznoresult');
      assert.equal(await options.count(),0);
      await input.fill('');
      const first=await options.first().getAttribute('id');
      await input.press('ArrowDown');
      assert.notEqual(await input.getAttribute('aria-activedescendant'),first);
      await input.press('Escape');
      await palette.waitFor({state:'hidden'});
      for(const [scope,kind,viewer] of [['collection','collection','.bk-cv.open'],['support','support','.bk-cv.open'],['wishlist','wishlist','.bk-wv.open'],['cards','cards','.bk-wv.open']]){
        await page.locator('#bk-findbtn').click();
        await palette.locator('[data-search-scope='+scope+']').click();
        await options.first().waitFor();
        assert.ok(await options.evaluateAll((els,k)=>els.every(e=>e.dataset.kind===k),kind));
        await options.first().click();
        await page.waitForSelector(viewer);
        await page.keyboard.press('Escape');
        await page.waitForSelector(viewer,{state:'hidden'});
      }
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Support accent changes inline and undo restores it',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('support').status==='ok');
      await page.locator('.bk-tab[data-tab=config]').click();
      await page.locator('.bk-ed [data-tab=support]').click();
      const row=page.locator('.bk-ed tbody tr').nth(3),id=(await row.locator('td.n').textContent()).trim();
      const before=await page.evaluate(id=>bkBackup.export().datasets.support.values.find(r=>r[0]===id),id);
      await row.getByLabel('Accent',{exact:true}).click();
      await page.getByRole('option',{name:before[5]==='Gold'?'Silver':'Gold',exact:true}).click();
      await page.waitForFunction(({id,old})=>bkBackup.export().datasets.support.values.find(r=>r[0]===id)[5]!==old,{id,old:before[5]});
      await page.locator('.bk-ed-bar').getByRole('button',{name:'Undo',exact:true}).click();
      await page.waitForFunction(({id,old})=>bkBackup.export().datasets.support.values.find(r=>r[0]===id)[5]===old,{id,old:before[5]});
      assert.equal(await page.locator('.bk-record-dialog:not(.bk-sync-dialog)').count(),0);
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('record edits persist and refresh other windows without reload',async()=>{
    const {ctx,page}=await open(browser,url,{width:1280,height:900});
    try{
      const other=await ctx.newPage();await other.goto(url);
      const ready=p=>p.waitForFunction(()=>window.bkCollectionPersistence?.ready()&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
      await Promise.all([ready(page),ready(other)]);
      const original=await page.evaluate(()=>bkBackup.export());
      const row=original.datasets.priced.values[1].slice();row[5]='$999';
      const operation={type:'update',dataset:'priced',id:row[0],row};
      await page.evaluate(op=>bkCollectionPersistence.edit([op],0),operation);
      await other.waitForFunction(()=>bkCollectionPersistence.revision()===1);
      assert.equal((await other.evaluate(()=>bkBackup.export())).datasets.priced.values[1][5],'$999');
      await assert.rejects(other.evaluate(op=>bkCollectionPersistence.edit([op],0),operation),/Collection changed/);
      await other.reload();await ready(other);
      assert.equal((await other.evaluate(()=>bkBackup.export())).datasets.priced.values[1][5],'$999');
      await other.evaluate(()=>bkBackup.reset());
      await page.waitForFunction(()=>bkCollectionPersistence.revision()===2);
      assert.deepEqual((await page.evaluate(()=>bkBackup.export())).datasets,original.datasets);
    }finally{await ctx.close();}
  });
  await t.test('Inline price editing persists; Escape cancels; toolbar adds rows',async()=>{
    const {ctx,page}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      const id=await page.evaluate(()=>bkBackup.export().datasets.priced.values[1][0]);
      await page.locator('.bk-tab[data-tab=config]').click();
      const price=page.locator('.bk-ed tbody tr').first().getByLabel('Value',{exact:true});
      await price.fill('987');await price.press('Enter');
      await page.waitForFunction(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id)[5]==='$987',id);
      await price.fill('111');await price.press('Escape');
      assert.equal(await page.evaluate(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id)[5],id),'$987');
      await page.locator('.bk-ed-add').click();
      const row=page.locator('.bk-ed-new');
      await row.getByLabel('Bakugan',{exact:true}).fill('Inline test piece');
      await row.getByLabel('Value',{exact:true}).fill('12');
      await row.getByRole('button',{name:'Save',exact:true}).click();
      await page.waitForFunction(()=>bkBackup.export().datasets.priced.values.some(r=>r[1]==='Inline test piece'));
      await page.reload();
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      assert.equal(await page.evaluate(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id)[5],id),'$987');
      assert.ok(await page.evaluate(()=>bkBackup.export().datasets.priced.values.some(r=>r[1]==='Inline test piece')));
    }finally{await ctx.close();}
  });

  await t.test('G-Power inline edits, missing filter, undo and reload',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      const id=await page.evaluate(()=>bkBackup.export().datasets.priced.values[1][0]);
      await page.locator('.bk-tab[data-tab=config]').click();
      // Check the visible column order across tabs without relying on stored array positions.
      const headers=page.locator('.bk-ed-wrap:not(.bk-ed-ghost) .bk-ed-t thead th:not(.x)');
      for(const [tab,expected] of [
        ['priced',['#','Bakugan','Attribute','Finish / Edition','G-Power','Szn','Value','Notes']],
        ['b1',['#','Bakugan','Attribute','Finish / Edition','G-Power','Value','Notes']],
        ['bakutech',['#','Bakugan','Attribute','Finish / Edition','G-Power','Value','Notes']],
        ['support',['#','Name','Type','Attribute','Accent','G-Power','Szn','Value','Notes']]
      ]){
        await page.locator('.bk-ed-tabs button[data-tab='+tab+']').click();
        await page.waitForFunction(({expected,tab})=>document.querySelector('.bk-ed-tabs button[data-tab='+tab+']').getAttribute('aria-pressed')==='true'&&JSON.stringify([...document.querySelectorAll('.bk-ed-wrap:not(.bk-ed-ghost) .bk-ed-t thead th:not(.x)')].map(e=>e.textContent))===JSON.stringify(expected),{expected,tab});
        assert.deepEqual(await headers.allTextContents(),expected);
      }
      await page.locator('.bk-ed-tabs button[data-tab=priced]').click();
      await page.waitForFunction(()=>document.querySelector('.bk-ed-tabs button[data-tab=priced]').getAttribute('aria-pressed')==='true');
      const power=page.locator('.bk-ed tbody tr').first().getByLabel('G-Power',{exact:true});
      await power.fill('650/700/750');await power.press('Enter');
      await page.waitForFunction(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id).at(-1)==='650/700/750',id);
      await page.waitForFunction(id=>dash.data('all').data.find(r=>r.id==='Priced-'+id)?.gPower===750,id);
      const query=page.locator('.bk-ed-q');await query.fill('g:missing');
      await page.waitForFunction(()=>document.querySelector('.bk-ed tbody tr').hidden);
      await query.fill('');
      await page.locator('.bk-ed-bar').getByRole('button',{name:'Undo',exact:true}).click();
      await page.waitForFunction(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id).at(-1)==='',id);
      await page.locator('.bk-ed-bar').getByRole('button',{name:'Redo',exact:true}).click();
      await page.waitForFunction(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id).at(-1)==='650/700/750',id);
      await page.reload();
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      assert.equal(await page.evaluate(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id).at(-1),id),'650/700/750');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('G-Power uses the native Breakdown, swarm, tiers and Showcase renderers',async()=>{
    for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
      const {ctx,page,errors}=await open(browser,url,viewport);
      try{
        await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
        await page.locator('.bk-tab[data-tab=config]').click();
        const provisional=page.locator('.bk-ed .bk-provisional-input').first();
        await provisional.waitFor();assert.match(await provisional.getAttribute('placeholder'),/\*$/);
        assert.equal(await page.locator('.bk-ed .bk-power-hint').count(),0);
        await page.locator('.bk-tab[data-tab=collection]').click();
        const expected=await page.evaluate(()=>({all:dash.data('all').data.length,ranked:dash.data('all').data.filter(r=>bkPowerMetric.score(r)!==null).length}));
        await page.locator('#display-case [data-mode=power]').click();
        await page.locator('#display-case .bk-dv[data-v=power].on .bk-donut svg path').first().waitFor();
        await page.waitForFunction(()=>document.querySelector('#display-case .bk-dv[data-v=power].on .bk-dc .v').textContent===String(dash.data('all').data.length));
        assert.ok(await page.locator('#display-case .bk-dcase:not(.bk-scase) .bk-fb').count()>0);
        await page.locator('#display-case [data-mode=price]').click();
        await page.locator('#display-case .bk-dv[data-v=price].on').waitFor();
        await page.locator('[data-metric-scope=inventory] [data-metric=power]').click();
        await page.waitForFunction(()=>document.querySelectorAll('#tier-list .bk-tlrow').length===7);
        assert.equal(await page.locator('#tier-list .bk-tlrow[data-tier=U]').count(),1);
        assert.equal(await page.locator('#tier-list .bk-tlrow').evaluateAll(rows=>rows.reduce((n,r)=>n+Number(r.dataset.count),0)),expected.all);
        assert.equal(await page.locator('#all-pieces [data-metric=power]').getAttribute('aria-pressed'),'true');
        if(viewport.width>600){
          await page.waitForFunction(n=>document.querySelectorAll('#all-pieces .bk-swarm .bk-sb:not(.out)').length===n,expected.ranked);
          await page.locator('#bk-tier-compact').click();
          await page.locator('#tier-list .bk-compact-head').first().waitFor();
          await page.locator('#bk-tier-compact').click();
        }else{
          await page.waitForFunction(n=>document.querySelectorAll('#all-pieces .bk-swarm .bk-strips .dots button').length===n,expected.ranked);
        }
        await page.locator('#all-pieces button[data-pv=table]').click();
        await page.waitForFunction(()=>document.querySelector('#all-pieces th[data-field=gPower]').getAttribute('aria-sort')==='descending');
        await page.locator('#all-pieces [data-metric=value]').click();
        await page.waitForFunction(()=>document.querySelector('#all-pieces th[data-field=value]').getAttribute('aria-sort')==='descending');
        await page.locator('#all-pieces button[data-pv=tiers]').click();
        await page.locator('[data-metric-scope=showcase] [data-metric=power]').click();
        await page.locator('#attribute-champions .bk-champs .bk-champ .pr').first().waitFor();
        assert.match(await page.locator('#attribute-champions .bk-champs .bk-champ .pr').first().textContent(),/\d+G\*?$/);
        assert.equal(await page.locator('#attribute-champions .bk-cksw button').count(),2);
        await page.locator('#attribute-champions .bk-cvsw [data-cv=shelf]').click();
        await page.locator('#attribute-champions .bk-tpv.on .bk-shelf .bk-piece').first().waitFor();
        assert.match(await page.locator('#attribute-champions .bk-tpv.on .bk-piece .pr').first().textContent(),/\d+G\*?$/);
        await page.locator('#bk-ssort').click();
        assert.equal(await page.locator('#bk-ssort .lo').textContent(),'Weakest');
        await page.locator('#attribute-champions [data-ck=support]').click();
        await page.locator('#attribute-champions .bk-tpv.on .bk-supshelf .bk-piece').first().waitFor();
        assert.equal(await page.locator('[data-metric-scope=showcase]').isVisible(),false);
        await page.locator('#attribute-champions [data-ck=bakugan]').click();
        assert.equal(await page.locator('[data-metric-scope=showcase] [data-metric=power]').getAttribute('aria-pressed'),'true');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no horizontal page overflow');
        assert.deepEqual(errors,[]);
      }finally{await ctx.close();}
    }
  });

  await t.test('Value and G-Power switches share the sliding indicator and respect motion preferences',async()=>{
    for(const [viewport,motion] of [[{width:1280,height:900},'no-preference'],[{width:390,height:844},'reduce']]){
      const {ctx,page,errors}=await open(browser,url,viewport,motion);
      try{
        await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
        for(const scope of ['inventory','showcase']){
          const selector='[data-metric-scope='+scope+']';
          const group=page.locator(selector);
          await group.scrollIntoViewIfNeeded();
          assert.deepEqual(await group.locator('button').allTextContents(),['Value','G-Power']);
          assert.equal(await group.locator('svg').count(),0);
          const style=await group.evaluate(e=>{
            const s=getComputedStyle(e,'::before');
            return {content:s.content,property:s.transitionProperty,duration:s.transitionDuration,width:parseFloat(s.width)};
          });
          assert.notEqual(style.content,'none');
          assert.ok(style.width>0);
          const duration=style.duration.split(',').some(v=>parseFloat(v)>0);
          assert.equal(duration,motion==='no-preference','respect the motion preference');
          if(duration)assert.ok(style.property.split(',').some(v=>['transform','all'].includes(v.trim())));
          // Verify the selection and the rendered destination, not a particular
          // frame or duration. A busy browser may skip intermediate frames.
          for(const metric of ['power','value']){
            await group.locator('[data-metric='+metric+']').click();
            await page.waitForFunction(({selector,metric})=>{
              const e=document.querySelector(selector),s=getComputedStyle(e,'::before');
              const x=s.transform==='none'?0:new DOMMatrixReadOnly(s.transform).m41;
              const target=metric==='power'?parseFloat(s.width):0;
              return e.querySelector('[data-metric='+metric+']').getAttribute('aria-pressed')==='true'
                && e.querySelectorAll('button[aria-pressed=true]').length===1
                && Math.abs(x-target)<1;
            },{selector,metric});
          }
        }
        await page.locator('#all-pieces button[data-pv=table]').click();
        const cell=page.locator('#all-pieces .bk-table td.bk-power').filter({hasText:/\d+ G/}).first();
        await cell.waitFor();
        assert.equal(await cell.locator('svg').count(),0);
        assert.deepEqual(errors,[]);
      }finally{await ctx.close();}
    }
  });

  await t.test('G-Power switches animate in both directions with native component motion',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900},'no-preference');
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      await page.locator('#all-pieces .bk-power-toolbar').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelectorAll('#all-pieces .bk-sb:not(.out)').length>0&&document.querySelectorAll('#tier-list .bk-tlrow').length===6);
      const shared=await page.evaluate(()=>{
        const ball=[...document.querySelectorAll('#all-pieces .bk-sb')].find(b=>bkPowerMetric.score(b.__r)!==null);
        window.__metricBall=ball;window.__metricLayer=ball.parentElement;return ball.__r.id;
      });
      assert.ok(shared);
      for(const metric of ['power','value']){
        const result=await page.evaluate(metric=>{
          window.bkCompactFilterMotionStats=null;
          document.querySelector('[data-metric-scope=inventory] [data-metric='+metric+']').click();
          return {sameLayer:document.querySelector('#all-pieces .bk-swb')===window.__metricLayer,sameBall:window.__metricBall.isConnected,metric:bkPowerMetric.get('inventory')};
        },metric);
        assert.equal(result.metric,metric);
        await page.waitForFunction(metric=>document.querySelector('#all-pieces .bk-sw svg')?.getAttribute('aria-label')?.includes(metric==='power'?'G-Power':'price'),metric);
        assert.equal(await page.evaluate(()=>document.querySelector('#all-pieces .bk-swb')===window.__metricLayer&&window.__metricBall.isConnected),true,'retain the same artwork and layer');
        assert.ok(await page.locator('#all-pieces .bk-swb.moving').count(),'existing swarm transition');
        await page.waitForFunction(()=>window.bkCompactFilterMotionStats!==null);
        await page.waitForFunction(()=>!document.querySelector('#all-pieces .bk-swb.moving'));
      }
      // Reverse during the native transition, rather than waiting for the old layout to settle.
      await page.evaluate(()=>document.querySelector('[data-metric-scope=inventory] [data-metric=power]').click());
      await page.waitForFunction(()=>document.querySelector('#all-pieces .bk-swb.moving'));
      await page.evaluate(()=>document.querySelector('[data-metric-scope=inventory] [data-metric=value]').click());
      await page.waitForFunction(()=>document.querySelector('#all-pieces .bk-sw svg')?.getAttribute('aria-label')?.includes('price'));
      assert.equal(await page.evaluate(()=>window.__metricBall.isConnected&&window.__metricLayer===document.querySelector('#all-pieces .bk-swb')),true);
      await page.waitForFunction(()=>!document.querySelector('#all-pieces .bk-swb.moving'));
      await page.locator('#attribute-champions').scrollIntoViewIfNeeded();
      for(const metric of ['power','value']){
        await page.evaluate(metric=>document.querySelector('[data-metric-scope=showcase] [data-metric='+metric+']').click(),metric);
        await page.waitForFunction(()=>document.querySelector('#attribute-champions .bk-champs.bk-pop .bk-champ'));
        assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('#attribute-champions .bk-champs .bk-champ')).animationName),'bkpop');
        await page.waitForFunction(()=>!document.querySelector('#attribute-champions .bk-cvs.anim'));
      }
      await page.locator('#attribute-champions button[data-cv=shelf]').click();
      for(const metric of ['power','value']){
        await page.evaluate(metric=>document.querySelector('[data-metric-scope=showcase] [data-metric='+metric+']').click(),metric);
        await page.waitForFunction(()=>document.querySelector('#attribute-champions .bk-tpv.on .bk-shelf.bk-swap'));
      }
      await page.locator('#display-case').scrollIntoViewIfNeeded();
      for(const mode of ['power','price']){
        await page.evaluate(mode=>document.querySelector('#display-case [data-mode='+mode+']').click(),mode);
        await page.waitForFunction(()=>document.querySelector('#display-case .bk-fz.moving'));
      }
      // Brawl is intentionally hidden in the published UI. Expose it only in this test fixture.
      await page.evaluate(()=>{document.getElementById('brawl').hidden=false;dash.draw('brawl');});
      await page.locator('[data-draw=brawl]').scrollIntoViewIfNeeded();
      await page.locator('[data-draw=brawl] .bk-fighter').first().waitFor();
      for(const metric of ['price','power']){
        await page.locator('button[data-brawl='+metric+']').click();
        await page.waitForFunction(()=>document.querySelector('.bk-arena.bk-fadein'));
      }
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });
  await t.test('Mobile metric switches use the strip transition and respect reduced motion',async()=>{
    for(const motion of ['no-preference','reduce']){
      const {ctx,page,errors}=await open(browser,url,{width:390,height:844},motion);
      try{
        await page.locator('[data-metric-scope=inventory]').scrollIntoViewIfNeeded();
        await page.waitForFunction(()=>document.querySelector('#all-pieces .bk-strips'));
        for(const metric of ['power','value']){
          await page.evaluate(metric=>document.querySelector('[data-metric-scope=inventory] [data-metric='+metric+']').click(),metric);
          await page.waitForFunction(metric=>document.querySelector('#all-pieces .bk-strips .bk-band .n')?.textContent.includes(metric==='power'?'G':'$'),metric);
          const animation=await page.locator('#all-pieces .bk-strips').evaluate(e=>getComputedStyle(e).animationName);
          assert.equal(animation,motion==='reduce'?'none':'bkrefade');
        }
        assert.deepEqual(errors,[]);
      }finally{await ctx.close();}
    }
  });

  await t.test('Piece cards retain the three-stat layout and compact power reading',async()=>{
    for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
      const {ctx,page,errors}=await open(browser,url,viewport);
      try{
        await page.waitForFunction(()=>dash.data('all').status==='ok'&&dash.data('facts').status==='ok'&&dash.data('support').status==='ok');
        const id=await page.evaluate(()=>{const r=dash.data('all').data.find(r=>r.bakugan==='Boulderon'&&bkPowerReference.describe(r).text.includes('/'))||dash.data('all').data.find(r=>bkPowerReference.describe(r).text.includes('/'));bkOpen(r);return r.id;});
        assert.ok(id);
        const card=page.locator('.bk-tc');
        await card.waitFor();
        assert.equal(await card.locator('.bk-tc-stat').count(),3);
        assert.deepEqual(await card.locator('.bk-tc-stat .l').allTextContents(),['Rank','Beats','Copies']);
        assert.equal(await card.locator('.bk-tc-power .l').textContent(),'G-Power');
        assert.equal(await card.locator('.bk-tc-power svg,.bk-tc-power-note').count(),0);
        const reading=card.locator('.bk-tc-power .v');
        assert.match(await reading.textContent(),/\d+\/\d+/);
        assert.ok(await card.locator('.bk-tc-power-status').isVisible());
        assert.ok(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'power does not overflow the card');
        assert.equal(await card.locator('.bk-tc-power').evaluate(el=>el.previousElementSibling.classList.contains('bk-tc-val')),true);
        await page.keyboard.press('Escape');
        await card.waitFor({state:'detached'});
        await page.evaluate(()=>bkOpen(dash.data('support').data.find(r=>r.type==='Trap')));
        await page.locator('.bk-cv.open .bk-tc-sup').waitFor();
        assert.equal(await card.locator('.bk-tc-power .v').textContent(),'N/A');
        assert.ok(await card.locator('.bk-tc-stat').count()<=3);
        assert.equal(await card.locator('.bk-tc-power-status').count(),0);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('button[data-metric=power] svg,button[data-brawl=power] svg,th[data-field=gPower] svg,th[data-sk=gPower] svg').count(),0);
        assert.equal(await page.locator('#display-case button[data-mode=power]').textContent(),'G-Power');
        assert.equal(await page.locator('.bk-glyph').count(),0);
        assert.deepEqual(errors,[]);
      }finally{await ctx.close();}
    }
  });

  await t.test('Removing a wishlist photo keeps remaining gallery visible without reload',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('wishlist').status==='ok');
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      const tiles=page.locator('#wish-gallery .bk-wsv.on .bk-wtile');
      await tiles.first().waitFor();
      const before=await tiles.count(),id=await tiles.first().getAttribute('data-id');
      await tiles.nth(1).evaluate(el=>{window.__retainedPhoto=el;window.__retainedSection=el.closest('.bk-wsec');});
      assert.ok(before>1);
      await tiles.first().click();
      await page.locator('.bk-wv.open').getByRole('button',{name:'Remove',exact:true}).click();
      await page.locator('.bk-wv.open').getByRole('button',{name:'Tap again to remove',exact:true}).click();
      await page.waitForFunction(id=>!bkBackup.export().datasets.wishlist.values.some(r=>r[0]===id),id);
      await page.waitForFunction(n=>document.querySelectorAll('#wish-gallery .bk-wsv.on .bk-wtile').length===n,before-1);
      assert.ok(await tiles.first().isVisible());
      assert.ok(await page.evaluate(()=>window.__retainedPhoto.isConnected&&window.__retainedSection.isConnected));
      await page.waitForFunction(()=>!document.querySelector('.bk-wv.open'));
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Support wishlist exposes all category drop targets before dragging',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('wishlist').status==='ok');
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      await page.locator('[data-wsub=support]').click();
      const view=page.locator('#wish-gallery .bk-wsv[data-sub=support]');
      const categories=await page.evaluate(()=>window.BK_SUP.types.map(c=>({type:c,label:window.BK_SUP.plural[c]})));
      for(const category of categories){
        const target=view.locator('.bk-wgrid[data-cat='+JSON.stringify(category.type)+']');
        await target.waitFor({state:'visible'});
        assert.ok(await target.boundingBox().then(b=>b&&b.height>0));
        assert.equal(await target.locator('..').locator('h2').textContent(),category.label);
      }
      assert.equal(await view.locator('#w-sup-to-sort h2').textContent(),'Miscellaneous');
      assert.equal(await view.locator('.bk-wsec').last().getAttribute('id'),'w-sup-to-sort');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Moving a support wishlist photo keeps the gallery mounted and visible',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('wishlist').status==='ok');
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      await page.locator('[data-wsub=support]').click();
      const view=page.locator('#wish-gallery .bk-wsv[data-sub=support]');
      const source=view.locator('#w-sup-to-sort .bk-wtile').last();
      const target=view.locator('#w-sup-trap .bk-wgrid');
      await source.waitFor();await target.waitFor();
      const id=await source.getAttribute('data-id'), count=await view.locator('.bk-wtile').count();
      await page.evaluate(()=>{window.__galleryBefore=document.querySelector('#w-sup-to-sort');});
      await source.scrollIntoViewIfNeeded();
      const a=await source.boundingBox();
      await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
      await page.mouse.down();
      await page.mouse.move(a.x+a.width/2,a.y+a.height/2+12,{steps:5});
      await target.scrollIntoViewIfNeeded();
      const b=await target.boundingBox();
      await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:20});
      await page.mouse.up();
      await page.waitForFunction(id=>bkBackup.export().datasets.wishlist.values.some(r=>r[0]===id&&r[4]==='Trap'),id);
      await page.waitForFunction(()=>!bkW.busy&&!bkW.moving);
      await view.locator('#w-sup-trap .bk-wtile[data-id='+JSON.stringify(id)+']').waitFor({state:'visible'});
      assert.equal(await view.locator('.bk-wtile').count(),count);
      assert.equal(await page.evaluate(()=>window.__galleryBefore===document.querySelector('#w-sup-to-sort')),true);
      assert.ok(await page.locator('.bk-web-footer').isVisible());
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('Wishlist accepts pasted images and persists local photo bytes',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('wishlist').status==='ok');
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      const section=page.locator('#wish-gallery .bk-wsv.on .bk-wsec').first();
      const before=await page.evaluate(()=>bkBackup.export().datasets.wishlist.values.map(r=>r[0]));
      await section.evaluate(el=>{window.__pasteSection=el;window.__pastePhoto=el.querySelector('.bk-wtile');});
      await section.evaluate(async el=>{
        const canvas=document.createElement('canvas');canvas.width=16;canvas.height=16;
        const g=canvas.getContext('2d');g.fillStyle='#a94235';g.fillRect(0,0,16,16);
        const blob=await new Promise(ok=>canvas.toBlob(ok,'image/png'));
        const data=new DataTransfer();data.items.add(new File([blob],'paste.png',{type:'image/png'}));
        el.focus();el.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
      });
      await page.waitForFunction(before=>bkBackup.export().datasets.wishlist.values.some(r=>!before.includes(r[0])),before);
      const added=await page.evaluate(before=>bkBackup.export().datasets.wishlist.values.find(r=>!before.includes(r[0])),before);
      assert.match(added[5],/^\/_blob\/[0-9a-f]{32}$/);
      await page.locator('.bk-wtile[data-id='+JSON.stringify(added[0])+']').waitFor({state:'visible'});
      assert.ok(await page.evaluate(()=>window.__pasteSection.isConnected&&(!window.__pastePhoto||window.__pastePhoto.isConnected)));
      await page.reload();await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('wishlist').status==='ok');
      await page.waitForFunction(ref=>bkPhotoUrl(ref).startsWith('blob:'),added[5]);
      assert.ok(await page.locator('.bk-web-footer').isVisible());
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('undo and redo persist changes and invalidate redo on a new edit',async()=>{
    const {ctx,page}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      await page.locator('.bk-tab[data-tab=config]').click();
      const undo=page.locator('.bk-ed-bar').getByRole('button',{name:'Undo',exact:true}),redo=page.locator('.bk-ed-bar').getByRole('button',{name:'Redo',exact:true});
      await undo.waitFor({state:'visible'});await redo.waitFor({state:'visible'});
      assert.equal(await undo.locator('svg').count(),1);assert.equal(await redo.locator('svg').count(),1);
      assert.equal(await undo.isDisabled(),true);assert.equal(await redo.isDisabled(),true);
      const original=await page.evaluate(()=>bkBackup.export());
      const row=original.datasets.priced.values[1].slice();row[5]='$987';
      const op={type:'update',dataset:'priced',id:row[0],row};
      await page.evaluate(op=>bkCollectionPersistence.edit([op]),op);
      await undo.click();await page.waitForFunction(()=>bkCollectionPersistence.canRedo());
      assert.deepEqual((await page.evaluate(()=>bkBackup.export())).datasets,original.datasets);
      await redo.click();await page.waitForFunction(()=>bkCollectionPersistence.canUndo()&&!bkCollectionPersistence.canRedo());
      assert.equal((await page.evaluate(()=>bkBackup.export())).datasets.priced.values[1][5],'$987');
      await page.evaluate(()=>bkCollectionPersistence.undo());
      await page.evaluate(op=>bkCollectionPersistence.edit([op]),op);
      assert.equal(await page.evaluate(()=>bkCollectionPersistence.canRedo()),false);
      await page.reload();await page.waitForFunction(()=>bkCollectionPersistence.ready()&&dash.data('all').status==='ok');
      assert.equal((await page.evaluate(()=>bkBackup.export())).datasets.priced.values[1][5],'$987');
      assert.equal(await page.evaluate(()=>bkCollectionPersistence.canUndo()),false);
    }finally{await ctx.close();}
  });
  await t.test('offline app reloads with collection and downloaded photos',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    try{
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
      const before=await page.evaluate(()=>bkBackup.export());
      await page.locator('.bk-tab[data-tab=config]').click();
      await page.locator('[data-offline-open]').click();
      const dialog=page.locator('.bk-offline-dialog');
      await page.waitForFunction(()=>document.querySelector('.bk-offline-dialog [data-shell]')?.textContent==='Available offline');
      await dialog.locator('[data-download]').click();
      await page.waitForFunction(()=>{const el=document.querySelector('.bk-offline-dialog [data-photos]');const m=/^(\d+) \/ (\d+)/.exec(el?.textContent||'');return m&&Number(m[1])>0&&m[1]===m[2];},null,{timeout:90000});
      await dialog.locator('[data-close]').click();
      await page.locator('.bk-tab[data-tab=collection]').click();
      await ctx.setOffline(true);
      await page.reload();
      await page.waitForFunction(()=>['all','support','wishlist'].every(n=>window.dash?.data(n).status==='ok'));
      assert.deepEqual(await page.evaluate(()=>bkBackup.export()),before);
      await page.locator('#bk-findbtn').click();
      await page.locator('#bk-find-q').fill('dragonoid');
      await page.locator('#bk-find-list [role=option]').first().waitFor();
      await page.keyboard.press('Escape');
      await page.locator('.bk-tab[data-tab=wishlist]').click();
      await page.waitForSelector('#wish-gallery .bk-wsv.on .bk-wtile img');
      await page.waitForFunction(()=>[...document.querySelectorAll('#wish-gallery .bk-wsv.on .bk-wtile img')].slice(0,4).every(i=>i.complete&&i.naturalWidth>0));
      await page.locator('.bk-tab[data-tab=config]').click();
      await page.locator('[data-offline-open]').click();
      assert.equal(await dialog.locator('[data-connection]').textContent(),'Offline');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

  await t.test('first visit repairs an incomplete offline manifest before reporting ready',async()=>{
    const omitted=['runtime/collection-store.js','runtime/web-footer.js','dashboard/wish.js'];
    const stale=await serve(omitted);
    const address='http://127.0.0.1:'+stale.address().port+'/';
    let ctx;
    try{
      const opened=await open(browser,address,{width:1280,height:900});ctx=opened.ctx;
      const {page,errors}=opened;
      await page.locator('.bk-tab[data-tab=config]').click();
      await page.locator('[data-offline-open]').click();
      await page.waitForFunction(()=>document.querySelector('.bk-offline-dialog [data-shell]')?.textContent==='Available offline');
      assert.ok(await page.evaluate(async omitted=>{
        const keys=await caches.keys(), shell=keys.find(k=>k.includes(':shell:')), cache=await caches.open(shell);
        return (await Promise.all(omitted.map(p=>cache.match(new URL(p,location.href).href)))).every(Boolean);
      },omitted));
      await page.locator('.bk-offline-dialog [data-close]').click();
      await ctx.setOffline(true);
      await page.reload();
      await page.waitForFunction(()=>window.bkCollectionPersistence?.ready()&&window.bkStartupStats&&['all','support','wishlist'].every(n=>dash.data(n).status==='ok'));
      await page.getByRole('button',{name:'Choose footer Bakugan'}).waitFor();
      assert.deepEqual(errors,[]);
      // A missing critical cached script must not be reported as offline-ready.
      const status=await page.evaluate(async()=>{
        const key=(await caches.keys()).find(k=>k.includes(':shell:'));
        await (await caches.open(key)).delete(new URL('runtime/collection-store.js',location.href).href);
        return new Promise(resolve=>{
          const channel=new MessageChannel();
          channel.port1.onmessage=e=>{channel.port1.close();resolve(e.data);};
          navigator.serviceWorker.controller.postMessage({type:'status'},[channel.port2]);
        });
      });
      assert.equal(status.ready,false);
      assert.ok(status.missing>0);
    }finally{if(ctx)await ctx.close();stale.close();}
  });

  await t.test('offline collection edits persist across reload',async()=>{
    const {ctx,page,errors}=await open(browser,url,{width:1280,height:900});
    const ready=()=>page.waitForFunction(()=>window.bkCollectionPersistence?.ready()&&['priced','b1','bakutech','support','wishlist'].every(n=>window.dash.data(n).status==='ok'));
    try{
      await ready();
      await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
      await page.locator('.bk-tab[data-tab=config]').click();
      await page.locator('[data-offline-open]').click();
      await page.waitForFunction(()=>document.querySelector('.bk-offline-dialog [data-shell]')?.textContent==='Available offline');
      await page.locator('.bk-offline-dialog [data-close]').click();
      await ctx.setOffline(true);
      const id=await page.evaluate(async()=>{
        const row=bkBackup.export().datasets.priced.values[1].slice();
        row[5]='$1234';
        await bkCollectionPersistence.edit([{type:'update',dataset:'priced',id:row[0],row}]);
        return row[0];
      });
      await page.reload();await ready();
      assert.equal(await page.evaluate(id=>bkBackup.export().datasets.priced.values.find(r=>r[0]===id)[5],id),'$1234');
      assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
  });

});
