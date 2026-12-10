// The piece card's 3D view: the 2D / 3D tabs switch the ball in place, the model draws and turns, and the
// choice is kept for the next card. Skipped when Playwright isn't installed; CI installs it.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let chromium = null;
try { ({chromium} = require('playwright')); } catch (e) {}
const ROOT = path.join(__dirname, '..');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp'};

const serve = () => new Promise((res) => {
  const s = http.createServer((req, rsp) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { rsp.writeHead(404); rsp.end(); return; }
    rsp.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'}); fs.createReadStream(f).pipe(rsp);
  }).listen(0, '127.0.0.1', () => res(s));
});

// How much of the canvas is drawn, and a coarse fingerprint of what it shows.
const look = (page) => page.evaluate(() => {
  const c = document.querySelector('.bk-cv.open .bk-3d canvas'), n = 48, t = document.createElement('canvas'); t.width = t.height = n;
  const g = t.getContext('2d'); g.drawImage(c, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data;
  let lit = 0; const sig = [];
  for (let i = 0; i < n * n; i++) { if (d[i * 4 + 3] > 200) lit++; if (i % 7 === 0) sig.push(d[i * 4] >> 4, d[i * 4 + 1] >> 4, d[i * 4 + 2] >> 4); }
  return {lit: lit / (n * n), sig: sig.join(',')};
});

test('piece card 3D view', {skip: !chromium && !process.env.CI && 'Playwright is not installed'}, async (t) => {
  const server = await serve(), url = 'http://127.0.0.1:' + server.address().port + '/';
  const browser = await chromium.launch({args: ['--enable-unsafe-swiftshader']});
  t.after(async () => { await browser.close(); server.close(); });
  const ctx = await browser.newContext({viewport: {width: 1280, height: 900}, reducedMotion: 'no-preference'});
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(() => window.dash && window.dash.data('all').status === 'ok', null, {timeout: 20000});
  const webgl = await page.evaluate(() => !!document.createElement('canvas').getContext('webgl'));
  const open = (i) => page.evaluate((i) => { const rows = window.dash.data('all').data.filter((r) => r.value != null).sort((a, b) => b.value - a.value); window.bkOpen(rows[i]); }, i);

  await open(0);
  await page.waitForSelector('.bk-cv.open .bk-tc-view');
  assert.deepEqual(await page.$$eval('.bk-cv.open .bk-tc-view button', bs=>bs.map(b=>[b.getAttribute('aria-label'),!!b.querySelector('svg'),b.textContent.trim()])),[['2D view',true,''],['3D view',true,'']]);
  const pressed = () => page.$$eval('.bk-cv.open .bk-tc-view button', (bs) => bs.map((b) => b.getAttribute('aria-pressed')));
  assert.deepEqual(await pressed(), ['true', 'false']);
  await page.click('.bk-cv.open .bk-tc-view button:nth-child(2)');

  if (!webgl) {
    // Without WebGL the tabs go away and the flat ball stays.
    await page.waitForFunction(() => !document.querySelector('.bk-cv.open .bk-tc-view'));
    assert.equal(await page.$('.bk-cv.open .bk-tc-stage.is3d'), null);
    assert.deepEqual(errors, []);
    return;
  }

  await page.waitForSelector('.bk-cv.open .bk-tc-stage.is3d', {timeout: 15000});
  assert.deepEqual(await pressed(), ['false', 'true']);
  // The canvas is drawn at the screen's pixel density and the flat ball is hidden under it (its entrance too).
  const box = await page.evaluate(() => { const c = document.querySelector('.bk-cv.open .bk-3d canvas'), o = document.querySelector('.bk-cv.open .bk-tc-orb');
    return {w: c.width, css: c.getBoundingClientRect().width, orb: getComputedStyle(o).pointerEvents}; });
  assert.equal(box.w, Math.round(box.css * await page.evaluate(() => Math.min(window.devicePixelRatio || 1, 3))));
  assert.equal(box.orb, 'none');
  // The ball sits in the middle of a larger canvas (room for its pieces to swing out), and it keeps turning.
  await page.waitForTimeout(1000);
  assert.equal(await page.$eval('.bk-cv.open .bk-tc-orb', (o) => getComputedStyle(o).opacity), '0');
  const a = await look(page);
  assert.ok(a.lit > 0.2 && a.lit < 0.4, 'ball coverage ' + a.lit);
  await page.waitForTimeout(1500);
  const b = await look(page);
  assert.notEqual(a.sig, b.sig);
  // Tapping it opens it (the ball shrinks a little so its pieces fit). Tapping again closes it.
  await page.click('.bk-cv.open .bk-3d');
  await page.waitForSelector('.bk-cv.open .bk-3d.open');
  await page.waitForTimeout(800);
  const opened = await look(page);
  assert.notEqual(opened.sig, a.sig);
  assert.ok(Math.abs(opened.lit - a.lit) > 0.01, 'opened coverage ' + opened.lit);
  await page.focus('.bk-cv.open .bk-3d');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.bk-cv.open .bk-3d:not(.open)');
  await page.waitForTimeout(600);
  const shut = await look(page);
  assert.ok(Math.abs(shut.lit - a.lit) < 0.03, 'closed coverage ' + shut.lit);

  // The next card opens straight into 3D, reusing the same canvas.
  await page.click('.bk-cv.open .bk-tc-nav.next');
  await page.waitForSelector('.bk-cv.open .bk-tc-stage.is3d');
  assert.equal(await page.$$eval('.bk-3d canvas', (c) => c.length), 1);

  // 2D brings the flat ball back and is remembered after a reload.
  await page.click('.bk-cv.open .bk-tc-view button:nth-child(1)');
  await page.waitForFunction(() => !document.querySelector('.bk-cv.open .bk-tc-stage.is3d'));
  await page.reload();
  await page.waitForFunction(() => window.dash && window.dash.data('all').status === 'ok', null, {timeout: 20000});
  await open(1);
  await page.waitForSelector('.bk-cv.open .bk-tc-view');
  assert.deepEqual(await pressed(), ['true', 'false']);
  assert.equal(await page.$('.bk-cv.open .bk-tc-stage.is3d'), null);
  assert.deepEqual(errors, []);
  await ctx.close();
});
