// The desktop app serves the staged desktop-dist folder inside a webview, under the content security policy in
// src-tauri/tauri.conf.json, with no network. This runs the same staged files in Chromium under that policy, with
// every request outside the app refused, and walks through the backup flows.
// It does not replace a check in the real Windows webview; it catches missing assets, policy violations and broken
// flows before an installer is built.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
let chromium = null;
try { ({chromium} = require('playwright')); } catch (e) {}

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'desktop-dist');
const conf = JSON.parse(fs.readFileSync(path.join(ROOT, 'src-tauri/tauri.conf.json'), 'utf8'));
const CSP = conf.app.security.csp;
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp'};

test('the staged desktop build lists every runtime asset and nothing else', () => {
  execFileSync(process.execPath, [path.join(ROOT, 'tools/desktop-build.cjs')], {stdio: 'pipe'});
  assert.equal((fs.readFileSync(path.join(ROOT,'desktop-dist/index.html'),'utf8').match(/href="runtime\/desktop-update\.css"/g)||[]).length,1);
  for (const p of ['runtime/runtime.js', 'runtime/runtime-data.js', 'runtime/runtime-draw.js', 'runtime/runtime-page.js', 'runtime/settings-dialogs.css','CHANGELOG.md','LICENSE', 'legal/THIRD-PARTY-NOTICES.md', 'vendor/LICENSE-d3.txt', 'dashboard/LICENSE-html-to-image.txt', 'dashboard/fonts/OFL-ChakraPetch.txt', 'dashboard/fonts/OFL-RussoOne.txt', 'index.html', 'favicon.svg', 'dashboard/index.html', 'dashboard/schema.js', 'desktop-scripts/breakdown-field.js', 'desktop-scripts/breakdown-summary.js', 'desktop-scripts/price-spread.js', 'desktop-scripts/inventory-tiers.js', 'desktop-scripts/inventory-table.js', 'desktop-scripts/showcase.js', 'desktop-scripts/support-inventory.js', 'desktop-scripts/support-showcase.js', 'desktop-scripts/support-breakdown.js', 'desktop-scripts/wish.js', 'desktop-scripts/wish-legacy.js', 'desktop-scripts/wish-edit.js', 'desktop-scripts/wish-gallery.js', 'desktop-scripts/wish-viewer.js', 'desktop-scripts/wish-data.js', 'desktop-scripts/champions.js', 'desktop-scripts/snapshot-export.js', 'desktop-scripts/dom.js', 'desktop-scripts/card-motion.js', 'desktop-scripts/card.js', 'desktop-scripts/card-extras.js', 'desktop-scripts/config-fields.js', 'desktop-scripts/config-legacy.js', 'desktop-scripts/config.js', 'desktop-scripts/mode.js', 'runtime/archive.js', 'vendor', 'data/wishlist.json']) {
    assert.ok(fs.existsSync(path.join(DIST, p)), p);
  }
  for (const p of ['tests', 'tools', 'src-tauri', 'node_modules', '.github']) assert.ok(!fs.existsSync(path.join(DIST, p)), p + ' is not shipped');
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  assert.match(html, /<title>Bakugan Tracker<\/title>/);
  assert.equal(fs.readFileSync(path.join(DIST,'favicon.svg'),'utf8'),fs.readFileSync(path.join(ROOT,'src-tauri/app-icon.svg'),'utf8'));
  assert.doesNotMatch(html, /runtime\/desktop\.(?:js|css)/);
  assert.match(html, /desktop-scripts\/mode\.js/);
  const dashboard=fs.readFileSync(path.join(DIST,'dashboard/index.html'),'utf8');
  for(const [,name] of dashboard.matchAll(/<script src="([^"]+)"><\/script>/g)) assert.ok(fs.existsSync(path.join(DIST,'desktop-scripts',name)),name);
  // Every local script and stylesheet the page names is in the build.
  for (const [, ref] of html.matchAll(/(?:src|href)="([^"#?:]+)"/g)) assert.ok(fs.existsSync(path.join(DIST, ref)), 'missing ' + ref);
  const photos = JSON.parse(fs.readFileSync(path.join(DIST, 'data/wishlist.json'), 'utf8')).values.slice(1).map((r) => r[5]).filter(Boolean);
  const missing = photos.filter((u) => !fs.existsSync(path.join(DIST, 'data/photos', u.slice(7) + '.webp')));
  assert.ok(missing.length <= 2, missing.length + ' Wishlist photos missing from the build');
});

test('desktop build in a webview-like browser', {skip: !chromium && !process.env.CI && 'Playwright is not installed'}, async (t) => {
  if (!fs.existsSync(DIST)) execFileSync(process.execPath, [path.join(ROOT, 'tools/desktop-build.cjs')], {stdio: 'pipe'});
  const server = await new Promise((res) => {
    const s = http.createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
      const f = path.join(DIST, p);
      if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
      rsp.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'content-security-policy': CSP});
      fs.createReadStream(f).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(s));
  });
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch();
  t.after(async () => { await browser.close(); server.close(); });
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, reducedMotion: 'reduce', acceptDownloads: true});
  // Offline: anything that is not the app itself fails, as it would on a computer with no connection.
  const outside = [];
  await ctx.route('**/*', (r) => { if (r.request().url().startsWith(origin)) return r.continue(); outside.push(r.request().url()); return r.abort(); });
  await ctx.addInitScript(() => {
    window.__violations = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__violations.push(e.violatedDirective + ' ' + e.blockedURI));
  });
  const page = await ctx.newPage(), errors = [];
  // waitForFunction evaluates a string inside the page, which the app's policy rightly refuses, so poll from outside.
  const until = async (fn, arg, timeout = 30000) => {
    const end = Date.now() + timeout;
    for (;;) {
      try { if (await page.evaluate(fn, arg)) return; } catch (e) { if (!/context was destroyed|navigation/i.test(String(e))) throw e; }
      if (Date.now() > end) throw Error('Timed out waiting for ' + String(fn).slice(0, 80));
      await page.waitForTimeout(100);
    }
  };
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const ready = () => until(() => window.bkBackup && window.dash && ['priced', 'b1', 'bakutech', 'support', 'wishlist'].every((n) => window.dash.data(n).status === 'ok'));
  await page.goto(origin + '/');
  await ready();

  await t.test('loads offline under the app policy with no errors', async () => {
    assert.deepEqual(await page.evaluate(() => window.__violations), []);
    assert.deepEqual(errors, []);
    assert.deepEqual(outside, []);
    // Photos and procedural art draw from local files only.
    await page.click('.bk-tab[data-tab=wishlist]');
    await until(() => [...document.querySelectorAll('#wish-gallery img')].some((i) => i.complete && i.naturalWidth > 0));
    await page.click('.bk-tab[data-tab=collection]');
  });

  await t.test('stalled photo storage cannot block inventory startup', async () => {
    const stalled = await browser.newContext();
    try {
      await stalled.addInitScript(() => {
        Object.defineProperty(window, 'indexedDB', {value:{open:()=>({})}});
      });
      const p=await stalled.newPage();
      await p.goto(origin+'/');
      // Poll from the test process: waitForFunction uses eval, prohibited by the desktop CSP.
      const deadline=Date.now()+10000;
      while(!(await p.evaluate(()=>!!window.bkStartupStats && window.dash?.data('all').status==='ok'))){
        if(Date.now()>deadline) throw Error('Inventory startup stalled with blocked photo storage');
        await p.waitForTimeout(100);
      }
      assert.equal(await p.evaluate(()=>window.bkPackagedDesktop),true);
    } finally { await stalled.close(); }
  });

  await t.test('legacy desktop backup and photos migrate through the native bridge', async () => {
    // Simulated IPC, not the Windows webview: seed the previous format in this origin,
    // then let the actual packaged adapter migrate it and reopen the new envelope.
    const migration=await browser.newContext({viewport:{width:1280,height:900}});
    const native={envelope:null,photos:new Map(),fail:false,icons:[],session:null};
    try {
      const seed=await migration.newPage();
      await seed.goto(origin+'/');
      const deadline=Date.now()+30000;
      while(!(await seed.evaluate(()=>window.bkCollectionPersistence?.ready()&&window.dash?.data('all').status==='ok'))){
        if(Date.now()>deadline)throw Error('Seed startup timed out');
        await seed.waitForTimeout(100);
      }
      const fixture=await seed.evaluate(async()=>{
        const b=bkBackup.export(),id=b.photos.ids[0];b.datasets.priced.values[1][5]='$4321';
        const blob=await (await fetch('data/photos/'+id+'.webp')).blob();
        const bytes=await blob.arrayBuffer();
        const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
        const db=await new Promise((ok,no)=>{const q=indexedDB.open('bk-photos',1);q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error);});
        await new Promise((ok,no)=>{const tx=db.transaction(['meta','blobs'],'readwrite');tx.objectStore('meta').put({[id]:{sha256:sha,type:'image/webp'}},'map');tx.objectStore('blobs').put(new Blob([bytes],{type:'image/webp'}),sha);tx.oncomplete=ok;tx.onerror=()=>no(tx.error);});
        db.close();localStorage.setItem('bk-collection-restore-v2',JSON.stringify(b));
        return {id,sha,bytes:Array.from(new Uint8Array(bytes))};
      });
      await seed.close();
      await migration.exposeFunction('testNativeInvoke',async(cmd,args={})=>{
        if(cmd==='sync_session_read')return native.session;
        if(cmd==='sync_session_write'){native.session=args.value;return null;}
        if(cmd==='collection_read')return native.envelope;
        if(cmd==='collection_put_photo'){native.photos.set(args.sha,[args.mime,args.data]);return null;}
        if(cmd==='collection_get_photo')return native.photos.get(args.sha)||null;
        if(cmd==='collection_cas'){
          if(native.fail)throw Error('Simulated native write failure');
          if((native.envelope?.revision||0)!==args.expected)return false;
          native.envelope=args.next;return true;
        }
        if(cmd==='desktop_set_icon'){assert.equal(args.rgba.length,64*64*4);native.icons.push(args.rgba);return null;}
        if(cmd==='desktop_version')return require('../package.json').version;
        if(cmd==='desktop_updates_enabled')return true;
        if(cmd==='desktop_check_update')return null;
        throw Error('Unexpected IPC: '+cmd);
      });
      await migration.addInitScript(()=>{window.__TAURI__={core:{invoke:(cmd,args)=>window.testNativeInvoke(cmd,args)}};});
      const p=await migration.newPage();
      const wait=async fn=>{const deadline=Date.now()+30000;while(!(await p.evaluate(fn))){if(Date.now()>deadline)throw Error('Migration startup timed out');await p.waitForTimeout(100);}};
      native.fail=true;
      await p.goto(origin+'/');await wait(()=>window.dash?.data('all').status==='ok');
      assert.equal(await p.locator('.bk-storage-warning').count(),1);
      assert.equal(await p.evaluate(()=>bkCollectionPersistence.ready()),false);
      assert.equal(await p.evaluate(()=>!!localStorage.getItem('bk-collection-restore-v2')),true);
      assert.equal(native.envelope,null);
      native.fail=false;
      await p.reload();await wait(()=>window.bkCollectionPersistence?.ready()&&window.dash?.data('all').status==='ok');
      assert.equal(native.envelope.revision,1);
      assert.equal(native.envelope.backup.datasets.priced.values[1][5],'$4321');
      assert.deepEqual(native.photos.get(fixture.sha),['image/webp',fixture.bytes]);
      assert.equal(await p.evaluate(()=>localStorage.getItem('bk-collection-restore-v2')),null);
      await p.reload();await wait(()=>window.bkCollectionPersistence?.ready()&&window.dash?.data('all').status==='ok');
      assert.equal(await p.evaluate(()=>bkBackup.export().datasets.priced.values[1][5]),'$4321');
      assert.equal(await p.evaluate(()=>bkCollectionPersistence.revision()),1);
      await wait(()=>bkPhotoUrl('/_blob/'+bkBackup.export().photos.ids[0]).startsWith('blob:'));
      const trigger=p.getByRole('button',{name:'Choose footer Bakugan'});
      await trigger.click();
      const picker=p.getByRole('group',{name:'Footer Bakugan'});
      assert.equal(await picker.getByRole('button').count(),6);
      const initialIcons=native.icons.length;
      await picker.getByRole('button',{name:'Ventus',exact:true}).click();
      for(let i=0;i<100&&native.icons.length===initialIcons;i++)await p.waitForTimeout(50);
      assert.ok(native.icons.length>initialIcons);
      const ventusIcon=native.icons.at(-1);
      await wait(()=>!document.querySelector('.bk-footer-ball-outgoing'));
      assert.equal(await trigger.locator('img').count(),1);
      assert.equal(await trigger.locator('img:not(.bk-footer-ball-outgoing)').getAttribute('src'),await p.evaluate(()=>bkBallArt.attrUri('Ventus')));
      assert.equal(await p.getByRole('button',{name:'Check for updates'}).isVisible(),true);
      assert.equal(await p.locator('.bk-update-meta > .bk-update-credit + .bk-legal-open').count(),1);
      // Exercise real scroll bounds, not just CSS visibility (which includes off-screen controls).
      const originalViewport=p.viewportSize();
      for(const size of [{width:1534,height:874},{width:1000,height:600},originalViewport]){
        await p.setViewportSize(size);
        const deadline=Date.now()+10000;
        let bounds;
        do {
          bounds=await p.evaluate(()=>{
            const root=document.scrollingElement;
            root.scrollTop=root.scrollHeight;
            const footer=document.querySelector('.bk-native-footer');
            const rect=footer.getBoundingClientRect();
            const check=footer.querySelector('.bk-update-actions button:not([hidden])').getBoundingClientRect();
            return {top:rect.top,bottom:rect.bottom,checkBottom:check.bottom,height:root.clientHeight};
          });
          if(bounds.top>=-1&&bounds.bottom<=bounds.height-48&&bounds.checkBottom<=bounds.height-48)break;
          await p.waitForTimeout(100);
        }while(Date.now()<deadline);
        assert.ok(bounds.top>=-1&&bounds.bottom<=bounds.height-48&&bounds.checkBottom<=bounds.height-48,'Native footer must fit above the bottom edge: '+JSON.stringify(bounds));
      }
      await p.getByRole('button',{name:'License and third-party notices'}).click();
      const legal=p.getByRole('dialog',{name:'License & notices'});
      await legal.locator('pre').filter({hasText:'Personal Use License'}).waitFor();
      await legal.getByRole('button',{name:'Close license'}).click();
      await p.getByRole('button',{name:'View changelog'}).click();
      const history=p.getByRole('dialog',{name:'Changelog'});
      await history.locator('.bk-changelog-list li').first().waitFor();
      await history.getByRole('button',{name:'Close changelog'}).click();
      await migration.route('https://bktest.supabase.co/**',async route=>{
        const u=new URL(route.request().url());
        if(u.pathname==='/auth/v1/token')return route.fulfill({status:200,json:{access_token:'desktop-test-access',refresh_token:'desktop-test-refresh',expires_in:3600,user:{id:'desktop-test-account',email:'desktop@example.com'}}});
        if(u.pathname==='/auth/v1/logout')return route.fulfill({status:204});
        return route.fulfill({status:404});
      });
      await p.locator('.bk-tab[data-tab=config]').click();
      await p.getByRole('button',{name:'Sync settings'}).click();
      const syncDialog=p.locator('.bk-sync-dialog');
      await syncDialog.locator('[name=url]').fill('https://bktest.supabase.co');
      await syncDialog.locator('[name=key]').fill('sb_publishable_test');
      await syncDialog.locator('[name=email]').fill('desktop@example.com');
      await syncDialog.locator('[name=password]').fill('not-stored-password');
      await syncDialog.getByRole('button',{name:'Sign in'}).click();
      await syncDialog.locator('.bk-sync-account').waitFor();
      assert.equal(native.session.refreshToken,'desktop-test-refresh');
      assert.ok(!JSON.stringify(native.session).includes('not-stored-password'));
      assert.equal(await p.evaluate(()=>localStorage.getItem('bakugan-sync-session:v1')),null);
      await syncDialog.getByRole('button',{name:'Close sync'}).click();

      const beforeReload=native.icons.length;
      await p.reload();await wait(()=>window.bkCollectionPersistence?.ready()&&window.dash?.data('all').status==='ok');
      await trigger.waitFor({state:'visible'});
      for(let i=0;i<100&&native.icons.length===beforeReload;i++)await p.waitForTimeout(50);
      assert.ok(native.icons.length>beforeReload);assert.deepEqual(native.icons.at(-1),ventusIcon);
      assert.equal(await trigger.locator('img:not(.bk-footer-ball-outgoing)').getAttribute('src'),await p.evaluate(()=>bkBallArt.attrUri('Ventus')));
      await p.locator('.bk-tab[data-tab=config]').click();
      await p.getByRole('button',{name:'Sync settings'}).click();
      await syncDialog.locator('.bk-sync-account').waitFor();
      assert.equal(await syncDialog.locator('[data-account]').textContent(),'desktop@example.com');
      await syncDialog.getByRole('button',{name:'Sign out'}).click();
      await syncDialog.locator('form').waitFor({state:'visible'});
      assert.equal(native.session,null);


    } finally {await migration.close();}
  });

  await t.test('Edit has no redundant desktop backup panel', async () => {
    await page.click('.bk-tab[data-tab=config]');
    assert.equal(await page.locator('.bk-desktop-settings').count(),0);
    assert.equal(await page.getByRole('button',{name:'Save snapshot'}).count(),0);
    await page.click('.bk-tab[data-tab=collection]');
  });

  const dialog = page.locator('.bk-backup-dialog:not(.bk-sync-dialog):not(.bk-offline-dialog)');
  const openDialog = async () => { if (!(await dialog.isVisible())) await page.getByRole('button', {name: 'Collection backup'}).click(); };
  const exportNow = () => page.evaluate(() => window.bkBackup.export());
  const original = await exportNow();
  const save = async (selector) => { await openDialog(); const [d] = await Promise.all([page.waitForEvent('download'), dialog.locator(selector).click()]); return fs.readFileSync(await d.path()); };

  await t.test('JSON backup exports and restores through the dialog', async () => {
    const json = await save('[data-export]');
    const b = JSON.parse(json.toString('utf8'));
    b.datasets.priced.values[1][5] = '$1';
    await dialog.locator('input[type=file]').setInputFiles({name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(b))});
    await dialog.locator('[data-restore]').waitFor({state: 'visible'});
    // A restore reloads the window, as it does in the app.
    await Promise.all([page.waitForEvent('load'), dialog.locator('[data-restore]').click()]);
    await ready();
    assert.equal(await page.evaluate(() => window.bkBackup.isRestored()), true);
    assert.equal((await exportNow()).datasets.priced.values[1][5], '$1');
  });

  await t.test('ZIP backup carries photos, restores them locally and survives a reload', async () => {
    const zip = await save('[data-export-zip]');
    const read = await page.evaluate(async (z) => { const r = await window.bkBackup.readArchive(new Uint8Array(z)); return {photos: r.photos.size, missing: r.missing.length}; }, [...zip]);
    assert.ok(read.photos >= original.photos.ids.length - 2, read.photos + ' photos packed');
    await dialog.locator('input[type=file]').setInputFiles({name: 'backup.zip', mimeType: 'application/zip', buffer: zip});
    await dialog.locator('[data-restore]').waitFor({state: 'visible'});
    await Promise.all([page.waitForEvent('load'), dialog.locator('[data-restore]').click()]);
    await ready();
    assert.match(await page.evaluate(() => window.bkPhotoUrl('/_blob/' + window.bkBackup.export().photos.ids[0])), /^blob:/);
    // Closing and reopening the app keeps the restored data and photos.
    await page.reload(); await ready();
    assert.match(await page.evaluate(() => window.bkPhotoUrl('/_blob/' + window.bkBackup.export().photos.ids[0])), /^blob:/);
    assert.equal((await exportNow()).datasets.priced.values[1][5], '$1');
  });

  await t.test('returning to published data clears the local collection and photos', async () => {
    await page.evaluate(() => window.bkBackup.reset());
    assert.equal(await page.evaluate(() => window.bkBackup.isRestored()), false);
    assert.deepEqual((await exportNow()).datasets, original.datasets);
    assert.match(await page.evaluate(() => window.bkPhotoUrl('/_blob/' + window.bkBackup.export().photos.ids[0])), /^data\/photos\//);
    assert.deepEqual(await page.evaluate(() => window.__violations), []);
    assert.deepEqual(outside, []);
    assert.deepEqual(errors.filter((e) => !/Failed to load resource/.test(e)), []);
  });
});
