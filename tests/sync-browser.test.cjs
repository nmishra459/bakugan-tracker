// Cross-device sync, end to end: two browser profiles talk to a stand-in for the Supabase endpoints the app uses
// (password sign-in, reading the collection row, and the compare-and-swap write function in sync/setup.sql).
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
const serve = () => new Promise((res) => {
  const s = http.createServer((req, rsp) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = webFile(ROOT,p);
    if (!f) { rsp.writeHead(404); rsp.end(); return; }
    rsp.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(rsp);
  }).listen(0, '127.0.0.1', () => res(s));
});

const PROJECT = 'https://bktest.supabase.co', KEY = 'sb_publishable_test';
// The same rules as sync/setup.sql: one row per account, revisions start at 1 and every write names the revision
// it replaces.
function fakeSupabase() {
  const rows = new Map(), tokens = new Map(), refreshTokens=new Map(), state = {race: false,refreshes:0,signins:0};
  let sequence=0;
  function auth(who,email){const token='token-'+(++sequence),refresh='refresh-'+sequence;tokens.set(token,who);refreshTokens.set(refresh,{who,email});return {access_token:token,refresh_token:refresh,expires_in:3600,user:{id:who,email}};}
  const reply = (route, status, body) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(body)});
  const handle = async (route) => {
    const req = route.request(), url = new URL(req.url()), h = req.headers();
    if (h.apikey !== KEY) return reply(route, 401, {message: 'Invalid API key'});
    if (url.pathname === '/auth/v1/token') {
      const body=JSON.parse(req.postData());
      if(url.searchParams.get('grant_type')==='refresh_token'){
        const old=refreshTokens.get(body.refresh_token);
        if(!old)return reply(route,400,{error_code:'refresh_token_not_found'});
        refreshTokens.delete(body.refresh_token);state.refreshes++;
        return reply(route,200,auth(old.who,old.email));
      }
      const {email,password}=body;
      if (password !== 'correct horse') return reply(route, 400, {msg: 'Invalid login credentials'});
      state.signins++;return reply(route,200,auth('user-'+email,email));
    }
    const who = tokens.get((h.authorization || '').replace(/^Bearer /, ''));
    if (!who) return reply(route, 401, {message: 'JWT expired'});
    if(url.pathname==='/auth/v1/logout'){assert.equal(url.searchParams.get('scope'),'local');return route.fulfill({status:204,body:''});}
    if (url.pathname === '/rest/v1/bakugan_collection' && req.method() === 'GET') {
      const row = rows.get(who);
      await reply(route, 200, row ? [row] : []);
      // Another device writing between this read and the next write.
      if (state.race && row) { state.race = false; rows.set(who, {...row, revision: row.revision + 1}); }
      return;
    }
    if (url.pathname === '/rest/v1/rpc/bakugan_sync_write' && req.method() === 'POST') {
      const {expected, next_payload: payload} = JSON.parse(req.postData());
      if (payload?.format !== 'bakugan-sync' || payload.version !== 1) return reply(route, 400, {message: 'Invalid or oversized sync payload'});
      const current = rows.get(who);
      if ((current ? current.revision : 0) !== expected) return reply(route, 409, {code: '40001', message: 'Remote collection changed'});
      rows.set(who, {revision: expected + 1, payload});
      return reply(route, 200, expected + 1);
    }
    return reply(route, 404, {message: 'Not found'});
  };
  return {rows, handle, state};
}

test('collection sync between two devices', {skip: !chromium && !process.env.CI && 'Playwright is not installed'}, async (t) => {
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch(), cloud = fakeSupabase();
  const device = async () => {
    const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'});
    await ctx.route(PROJECT + '/**', cloud.handle);
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('dialog', (d) => d.accept());
    await page.goto(url);
    await page.waitForFunction(() => window.bkCollectionPersistence?.ready() && ['priced', 'b1', 'bakutech', 'support', 'wishlist'].every((n) => window.dash.data(n).status === 'ok'), null, {timeout: 30000});
    await page.locator('.bk-tab[data-tab=config]').click();
    await page.getByRole('button', {name: 'Sync settings'}).click();
    const dialog = page.locator('.bk-sync-dialog');
    await dialog.locator('[name=url]').fill(PROJECT);
    await dialog.locator('[name=key]').fill(KEY);
    await dialog.locator('[name=email]').fill('nish@example.com');
    await dialog.locator('[name=password]').fill('correct horse');
    const close = await dialog.getByRole('button',{name:'Close sync'}).evaluate(el=>{const a=el.getBoundingClientRect(),b=el.querySelector('svg').getBoundingClientRect();return Math.abs(a.x+a.width/2-b.x-b.width/2)<1&&Math.abs(a.y+a.height/2-b.y-b.height/2)<1;});
    assert.ok(close,'close icon is centered');
    const primary = dialog.getByRole('button', {name: 'Sign in'});
    for (const light of [false,true]) {
      await page.evaluate(light=>document.querySelector('.bk').classList.toggle('light',light),light);
      const colors=await primary.evaluate(el=>{const s=getComputedStyle(el);return {bg:s.backgroundColor,fg:s.color};});
      assert.notEqual(colors.bg,'rgba(0, 0, 0, 0)','primary action must have a visible background');
      assert.notEqual(colors.bg,'transparent');
      assert.notEqual(colors.bg,colors.fg,'primary action text must contrast with its background');
    }
    await page.evaluate(()=>document.querySelector('.bk').classList.remove('light'));
    await primary.click();
    await page.waitForFunction(() => /Signed in/.test(document.querySelector('.bk-sync-dialog [role=status]').textContent));
    assert.equal(await dialog.locator('form').isVisible(),false);
    assert.equal(await dialog.locator('.bk-sync-account').isVisible(),true);
    assert.equal(await dialog.locator('[data-account]').textContent(),'nish@example.com');
    const status = () => dialog.locator('[role=status]').textContent();
    const sync = async (expect) => {
      await dialog.locator('[data-sync]').click();
      await page.waitForFunction((re) => new RegExp(re).test(document.querySelector('.bk-sync-dialog [role=status]').textContent) && !document.querySelector('.bk-sync-dialog [data-sync]').disabled, expect.source);
      return status();
    };
    const value = (id) => page.evaluate((id) => bkBackup.export().datasets.priced.values.find((r) => r[0] === id)[5], id);
    const setValue = (id, v) => page.evaluate(async ([id, v]) => {
      const row = bkBackup.export().datasets.priced.values.find((r) => r[0] === id).slice(); row[5] = v;
      await bkCollectionPersistence.edit([{type: 'update', dataset: 'priced', id, row}], bkCollectionPersistence.revision());
    }, [id, v]);
    return {ctx, page, errors, dialog, sync, value, setValue};
  };
  try {
    const a = await device(), b = await device();
    const first = await a.page.evaluate(() => bkBackup.export().datasets.priced.values[1][0]);
    const second = await a.page.evaluate(() => bkBackup.export().datasets.priced.values[2][0]);
    const published = await a.value(first);

    await t.test('the first device uploads its collection', async () => {
      await a.setValue(first, '$1234');
      assert.match(await a.sync(/uploaded|up to date|conflict/i), /uploaded/);
      assert.equal(cloud.rows.size, 1);
      assert.match(await a.sync(/up to date|uploaded|conflict/i), /up to date/);
    });

    await t.test('a second device with its own copy must choose, and nothing is overwritten until it does', async () => {
      assert.equal(await b.value(first), published);
      assert.match(await b.sync(/conflict|uploaded|downloaded|up to date/i), /conflict/i);
      assert.equal(await b.value(first), published);
      assert.equal(cloud.rows.values().next().value.revision, 1);
      await b.dialog.locator('[data-pull]').click();
      await b.page.waitForFunction(() => /downloaded/.test(document.querySelector('.bk-sync-dialog [role=status]').textContent));
      assert.equal(await b.value(first), '$1234');
      // After downloading, both copies count as the same, so the next sync has nothing to do.
      assert.match(await b.sync(/up to date|uploaded|downloaded|conflict/i), /up to date/);
    });

    await t.test('one-sided changes travel in either direction', async () => {
      await b.setValue(second, '$77');
      assert.match(await b.sync(/uploaded|downloaded|up to date|conflict/i), /uploaded/);
      assert.match(await a.sync(/uploaded|downloaded|up to date|conflict/i), /downloaded/);
      assert.equal(await a.value(second), '$77');
      assert.match(await a.sync(/uploaded|downloaded|up to date|conflict/i), /up to date/);
    });

    await t.test('changes on both devices are a conflict, resolved only by an explicit choice', async () => {
      await a.setValue(first, '$1');
      await b.setValue(first, '$2');
      assert.match(await a.sync(/uploaded|downloaded|up to date|conflict/i), /uploaded/);
      assert.match(await b.sync(/uploaded|downloaded|up to date|conflict/i), /conflict/i);
      assert.equal(await b.value(first), '$2');
      await b.dialog.locator('[data-push]').click();
      await b.page.waitForFunction(() => /uploaded/.test(document.querySelector('.bk-sync-dialog [role=status]').textContent));
      assert.match(await a.sync(/uploaded|downloaded|up to date|conflict/i), /downloaded/);
      assert.equal(await a.value(first), '$2');
    });

    await t.test('a write against a stale cloud revision is refused', async () => {
      cloud.state.race = true;
      await a.setValue(second, '$5');
      assert.match(await a.sync(/uploaded|downloaded|up to date|conflict|changed|failed/i), /Another device changed the cloud collection/);
      assert.notEqual(cloud.rows.values().next().value.payload.backup.datasets.priced.values.find((r) => r[0] === second)[5], '$5');
    });

    await t.test('reload and a new tab restore login, refresh once, and share local sign-out',async()=>{
      const key='bakugan-sync-session:v1',before=cloud.state.signins;
      const saved=await a.page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      assert.ok(saved.refreshToken);assert.ok(!JSON.stringify(saved).includes('correct horse'));
      assert.ok(!(await a.page.evaluate(()=>JSON.stringify(bkBackup.export()))).includes(saved.refreshToken));
      assert.ok(!(await a.page.evaluate(async()=>JSON.stringify(await bkCollectionPersistence.syncSnapshot()))).includes(saved.refreshToken));
      await a.page.evaluate(key=>{const s=JSON.parse(localStorage.getItem(key));s.expiresAt=0;localStorage.setItem(key,JSON.stringify(s));},key);
      await a.page.reload();
      await a.page.locator('.bk-tab[data-tab=config]').click();
      await a.page.getByRole('button',{name:'Sync settings'}).click();
      await a.dialog.locator('.bk-sync-account').waitFor();
      assert.equal(await a.dialog.locator('[data-account]').textContent(),'nish@example.com');
      const tab=await a.ctx.newPage();
      try{
        await tab.goto(url);
        await tab.locator('.bk-tab[data-tab=config]').click();
        await tab.getByRole('button',{name:'Sync settings'}).click();
        await tab.locator('.bk-sync-account').waitFor();
        const refreshes=cloud.state.refreshes;
        await a.dialog.locator('[data-sync]').click();
        await tab.locator('[data-sync]').click();
        await a.page.waitForFunction(()=>!document.querySelector('[data-sync]').disabled);
        await tab.waitForFunction(()=>!document.querySelector('[data-sync]').disabled);
        assert.equal(cloud.state.refreshes,refreshes+1);
        assert.equal(cloud.state.signins,before);
        await tab.locator('[data-signout]').click();
        await a.dialog.locator('form').waitFor({state:'visible'});
        assert.equal(await a.page.evaluate(key=>localStorage.getItem(key),key),null);
        await a.page.reload();
        await a.page.locator('.bk-tab[data-tab=config]').click();
        await a.page.getByRole('button',{name:'Sync settings'}).click();
        await a.dialog.locator('form').waitFor({state:'visible'});
        assert.equal(await a.dialog.locator('[name=password]').inputValue(),'');
        assert.equal(await b.dialog.locator('.bk-sync-account').isVisible(),true);
      }finally{await tab.close();}
    });
    assert.deepEqual([...a.errors, ...b.errors], []);
  } finally {
    await browser.close(); server.close();
  }
});
