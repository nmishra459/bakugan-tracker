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
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png'};

const serve = () => new Promise((res) => {
  const s = http.createServer((req, rsp) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
    rsp.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(rsp);
  }).listen(0, '127.0.0.1', () => res(s));
});

const open = async (browser, url, viewport) => {
  const ctx = await browser.newContext({viewport, reducedMotion: 'reduce'});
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
  const support = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/support.json'), 'utf8')).values.length - 1;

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

  await t.test('Champions and Inventory switch between Bakugan and Support', async () => {
    const {ctx, page, errors} = await open(browser, url, {width: 1280, height: 900});
    await page.click('#attribute-champions .bk-ksw button:nth-child(2)');
    await page.waitForSelector('#attribute-champions .bk-tpv.on .bk-schamp');
    await page.click('#all-pieces [data-iside=support]');
    await page.waitForFunction(() => document.querySelector('#all-pieces').classList.contains('side-sup'));
    // Empty categories keep their filter hidden.
    const hidden = await page.$$eval('#all-pieces .bk-af[data-stype="Mechtogan"]', (els) => els.every((e) => e.hidden));
    const anyMech = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/support.json'), 'utf8')).values.some((r) => r[2] === 'Mechtogan');
    assert.equal(hidden, !anyMech);
    await page.click('#all-pieces [data-iside=bakugan]');
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test('Wishlist shows its photos and switches subpages; Edit is look-only', async () => {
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
    assert.deepEqual(ed, {add: false, del: false, ro: true});
    await page.click('.bk-tab[data-tab=collection]');
    await page.waitForTimeout(400);
    assert.deepEqual(errors, []);
    await ctx.close();
  });

  await t.test('light theme and backup export', async () => {
    const {ctx, page, errors} = await open(browser, url, {width: 1280, height: 900});
    await page.click('#bk-theme');
    assert.ok(await page.evaluate(() => document.querySelector('.bk').classList.contains('light')));
    const b = await page.evaluate(() => window.bkBackup.export());
    assert.equal(b.format, 'bakugan-tracker');
    assert.equal(b.datasets.support.values.length - 1, support);
    assert.deepEqual(errors, []);
    await ctx.close();
  });
});
