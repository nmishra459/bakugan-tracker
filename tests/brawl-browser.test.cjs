// Brawl in the page: on-demand loading, random fighters, battles, settings, framing and releasing the GPU.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let chromium;
try { ({chromium} = require('playwright')); } catch (_) {}
const ROOT = path.resolve(__dirname, '..');
const TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};

const serve = async (requests, blocked = () => false) => {
const server = http.createServer((req, res) => {
let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
requests.push(p);
if (p.endsWith('/')) p += 'index.html';
const f = path.join(ROOT, p);
if (blocked(p) || !f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
return server;
};
const ready = (page) => page.waitForFunction(() => window.bkBrawlUI && window.bkBrawlUI.active && window.bkBrawlStats.builds >= 2 &&
!document.querySelector('.bk-brawl-canvas.loading'), null, {timeout: 90000});
const opts = {skip: !chromium && !process.env.CI, timeout: 240000};
const launch = () => chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
const open = async (browser, url, viewport = {width: 1280, height: 900}, init) => {
const page = await browser.newPage({viewport, reducedMotion: 'no-preference'});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
if (init) await page.addInitScript(init);
await page.goto(url);
await page.waitForFunction(() => window.dash && window.dash.data('all').status === 'ok', null, {timeout: 30000});
return {page, errors};
};

test('Brawl loads on demand, battles to a result, replays, keeps its models and releases the GPU', opts, async (t) => {
const requests = [], server = await serve(requests), browser = await launch();
t.after(async () => { await browser.close(); server.close(); });
const url = 'http://127.0.0.1:' + server.address().port + '/';
const {page, errors} = await open(browser, url);
const lazy = ['brawl.css', 'brawl-contact.js', 'brawl-sim.js', 'brawl-arena.js', 'brawl-ui.js'];
const fetched = (f) => requests.filter((r) => r.endsWith('/' + f)).length;
assert.equal(fetched('brawl.js'), 1, 'the small loader comes with the page');
for (const f of lazy) assert.equal(fetched(f), 0, f + ' waits until Brawl opens');
assert.equal(await page.evaluate(() => typeof window.bkBrawlUI), 'undefined');
assert.equal(await page.locator('.bk-brawl-canvas').count(), 0);

await page.locator('#brawl summary').click();
await ready(page);
for (const f of lazy) assert.equal(fetched(f), 1, f + ' loads once');

// Default view: two fighters, the arena, one Brawl button, shuffle and settings; nothing else.
assert.equal(await page.locator('.bk-bw-sel').count(), 2);
assert.equal(await page.locator('.bk-bw-replay').isHidden(), true, 'no replay before a battle');
assert.equal(await page.locator('.bk-bw-settings').isHidden(), true, 'settings start closed');
assert.equal(await page.locator('.bk-bw-result').innerText(), '');
const picks = await page.$$eval('.bk-bw-sel', (s) => s.map((x) => x.value));
assert.notEqual(picks[0], picks[1]);

// Battles: each ends with a plain result and does not rebuild the models.
for (let i = 0; i < 2; i++) {
await page.locator('.bk-bw-go').click();
await page.waitForFunction((n) => window.bkBrawlStats.battles > n, i, {timeout: 60000});
const text = await page.locator('.bk-bw-result').innerText();
assert.match(text, /^(.+ wins .+|Draw .+|No contest .+)$/);
assert.doesNotMatch(text, /contact|impulse|collider|anchor/i, 'no engine terms by default');
}
assert.equal(await page.evaluate(() => window.bkBrawlStats.builds), 2, 'models are reused between battles');
assert.equal(await page.locator('.bk-bw-replay').isVisible(), true);
await page.locator('.bk-bw-replay').click();
await page.waitForFunction(() => window.bkBrawlUI.active.state.mode === 'replay');

// Settings: the gear opens the advanced panel; diagnostics only appear when asked for.
const gear = page.locator('.bk-bw-gear');
await gear.press('Enter');
assert.equal(await gear.getAttribute('aria-expanded'), 'true');
assert.equal(await page.locator('.bk-bw-settings').isVisible(), true);
assert.equal(await page.locator('.bk-bw-diag').isHidden(), true);
await page.getByLabel('Diagnostics').check();
assert.match(await page.locator('.bk-bw-diag').innerText(), /contacts \d+/);
// Moving a launch slider takes manual control and returns the balls to the start.
await page.getByLabel('Left speed').fill('7');
assert.equal(await page.getByLabel('Vary each launch').isChecked(), false);
assert.equal(await page.locator('.bk-bw-result').innerText(), '');
await gear.click();
assert.equal(await page.locator('.bk-bw-settings').isHidden(), true);

// Switching back to a fighter used recently reuses its model.
const pool = await page.$$eval('.bk-bw-sel.side-a option', (o) => o.map((x) => x.value));
const other = pool.find((id) => !picks.includes(id));
await page.selectOption('.bk-bw-sel.side-a', other);
await ready(page);
await page.waitForFunction((n) => window.bkBrawlStats.builds === n, 3);
await page.selectOption('.bk-bw-sel.side-a', picks[0]);
await page.waitForFunction(() => !document.querySelector('.bk-brawl-canvas.loading'));
assert.equal(await page.evaluate(() => window.bkBrawlStats.builds), 3);

// Closing Brawl stops drawing and, after a while closed, gives back every GPU resource.
assert.ok(await page.evaluate(() => window.bkBrawlStats.live) > 0);
await page.evaluate(() => { window.bkBrawlUI.RELEASE_MS = 50; });
await page.locator('#brawl summary').click();
await page.waitForFunction(() => window.bkBrawlStats.released === 1);
assert.equal(await page.evaluate(() => window.bkBrawlStats.live), 0);
// Reopening uses the files already loaded and rebuilds the arena.
await page.locator('#brawl summary').click();
await page.waitForFunction(() => window.bkBrawlStats.live > 0 && !document.querySelector('.bk-brawl-canvas.loading'), null, {timeout: 60000});
for (const f of lazy) assert.equal(fetched(f), 1, f + ' is not fetched again');
assert.deepEqual(errors, []);
});

test('Brawl starts with random fighters, not the first two in the collection', opts, async (t) => {
const requests = [], server = await serve(requests), browser = await launch();
t.after(async () => { await browser.close(); server.close(); });
const url = 'http://127.0.0.1:' + server.address().port + '/';
const pairs = [];
for (const seed of [0.11, 0.53, 0.87]) {
const {page} = await open(browser, url, undefined, `Math.random = (() => { let s = ${seed}; return () => (s = (s * 997 + 0.137) % 1); })();`);
await page.evaluate(() => window.bkLoadBrawl());
await page.locator('#brawl summary').click();
await page.waitForFunction(() => window.bkBrawlUI.active);
pairs.push(await page.$$eval('.bk-bw-sel', (s) => s.map((x) => x.value).join('|')));
const first = await page.$$eval('.bk-bw-sel.side-a option', (o) => o.slice(0, 2).map((x) => x.value).join('|'));
assert.notEqual(pairs.at(-1), first);
await page.close();
}
assert.ok(new Set(pairs).size > 1);
});

test('the arena frames both fighters on desktop and phone, and reduced motion settles at once', opts, async (t) => {
const requests = [], server = await serve(requests), browser = await launch();
t.after(async () => { await browser.close(); server.close(); });
const url = 'http://127.0.0.1:' + server.address().port + '/';
for (const viewport of [{width: 1280, height: 900}, {width: 390, height: 844}]) {
const {page, errors} = await open(browser, url, viewport);
await page.locator('#brawl summary').click();
await ready(page);
const box = await page.locator('.bk-brawl-canvas').boundingBox();
assert.ok(box.width <= viewport.width && box.height >= 200 && box.height <= 440, 'compact canvas');
const spots = await page.evaluate(() => window.bkBrawlUI.active.onScreen());
for (const [x, y] of spots) assert.ok(Math.abs(x) < 0.97 && Math.abs(y) < 0.97, 'both fighters in view');
// The fighters are spread across most of the width: the arena fills its canvas.
assert.ok(Math.abs(spots[0][0] - spots[1][0]) > 0.9);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no sideways scroll');
assert.deepEqual(errors, []);
await page.close();
}
const page = await browser.newPage({viewport: {width: 1280, height: 900}, reducedMotion: 'reduce'});
await page.goto(url);
await page.waitForFunction(() => window.dash && window.dash.data('all').status === 'ok');
await page.locator('#brawl summary').click();
await ready(page);
await page.locator('.bk-bw-go').click();
assert.notEqual(await page.locator('.bk-bw-result').innerText(), '', 'result shown without animation');
});

test('the collection still works when Brawl cannot load', opts, async (t) => {
const requests = [], server = await serve(requests, (p) => p.endsWith('/brawl-ui.js')), browser = await launch();
t.after(async () => { await browser.close(); server.close(); });
const {page} = await open(browser, 'http://127.0.0.1:' + server.address().port + '/');
await page.locator('#brawl summary').click();
await page.waitForFunction(() => /could not load/.test(document.querySelector('#brawl [data-draw=brawl]').textContent));
await page.waitForFunction(() => document.querySelectorAll('#tier-list .bk-chip').length > 0, null, {timeout: 20000});
assert.equal(await page.evaluate(() => typeof window.bkBrawlUI), 'undefined');
});
