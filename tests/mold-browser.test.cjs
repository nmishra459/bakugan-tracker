// A modelled mold in the piece card's 3D view: it draws closed, part open and open, and switching to and from an
// ordinary mold leaves both drawing correctly.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
let chromium;
try { ({chromium} = require('playwright')); } catch (_) {}
const ROOT = path.resolve(__dirname, '..');
const TYPES = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2'};

test('Neo Dragonoid draws in 3D at every stage, and ordinary molds still draw around it', {skip: !chromium && !process.env.CI, timeout: 180000}, async (t) => {
const server = http.createServer((req, res) => {
let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
if (p.endsWith('/')) p += 'index.html';
const f = path.join(ROOT, p);
if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
res.writeHead(200, {'content-type': TYPES[path.extname(f)] || 'application/octet-stream'});
fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
t.after(async () => { await browser.close(); server.close(); });
const page = await browser.newPage({viewport: {width: 900, height: 1000}});
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.addInitScript(() => { try { localStorage.setItem('bk-card-view', '3d'); } catch (_) {} });
await page.goto('http://127.0.0.1:' + server.address().port + '/');
await page.waitForFunction(() => window.dash && window.dash.data('all').status === 'ok', null, {timeout: 30000});
// Coverage of the drawn ball: the share of the 3D canvas it paints, measured on a screenshot of the canvas (a WebGL
// canvas cannot be read back reliably once its frame has been shown).
const drawn = async (open, turn) => {
await page.evaluate(([open, turn]) => window.bk3dInspect(open, turn), [open, turn]);
await page.waitForTimeout(200);
const png = (await page.locator('.bk-tc .is3d canvas').screenshot()).toString('base64');
return page.evaluate((png) => new Promise((done) => {
const img = new Image();
img.onload = () => {
const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
const g = c.getContext('2d'); g.drawImage(img, 0, 0);
const d = g.getImageData(0, 0, c.width, c.height).data, bg = [d[0], d[1], d[2]];
let n = 0; for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 30) n++;
done(n / (c.width * c.height));
};
img.src = 'data:image/png;base64,' + png;
}), png);
};
const open = async (id) => {
await page.evaluate((id) => window.bkOpen(window.dash.data('all').data.find((r) => r.id === id)), id);
await page.waitForFunction(() => document.querySelector('.bk-tc .is3d') && window.bk3dInspect && window.bk3dInspect(0, 0), null, {timeout: 60000});
};
await open('Priced-266');
assert.equal(await page.evaluate(() => window.bkBallArt.moldProfile(window.dash.data('all').data.find((r) => r.id === 'Priced-266'))), 'neo dragonoid');
const closed = await drawn(0, 0.5), half = await drawn(0.5, 0.5), full = await drawn(1, 0.5);
assert.ok(closed > 0.1, 'closed ball drawn');
assert.ok(half > 0.08 && full > 0.08, 'opening and open model drawn');
assert.notEqual(closed.toFixed(3), full.toFixed(3), 'opening changes the shape');
// An ordinary mold after it, and Neo Dragonoid again after that.
await open('Priced-1');
assert.equal(await page.evaluate(() => window.bkBallArt.moldProfile(window.dash.data('all').data.find((r) => r.id === 'Priced-1'))), null);
assert.ok(await drawn(0, 0.5) > 0.1, 'ordinary mold drawn closed');
assert.ok(await drawn(1, 0.5) > 0.08, 'ordinary mold drawn open');
await open('Priced-266');
assert.ok(await drawn(1, 0.5) > 0.08, 'Neo Dragonoid still draws open after switching');
assert.ok(await drawn(0, 0.5) > 0.1, 'and closed');
assert.deepEqual(errors, []);
});
