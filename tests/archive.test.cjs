const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const model = require('../web/runtime/model.js');
const archive = require('../web/runtime/archive.js');

const ROOT = path.join(__dirname, '../web');
const data = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', n + '.json'), 'utf8'));
const backup = () => model.validateBackup({format: 'bakugan-tracker', version: 2, datasets: Object.fromEntries(model.allNames.map((n) => [n, data(n)])),
  settings: {'bk-theme': 'light', 'bk-tier-compact': '1'}});
const photo = (id) => new Uint8Array(fs.readFileSync(path.join(ROOT, 'data/photos', id + '.webp')));
const enc = (s) => new TextEncoder().encode(s);
const json = (x) => enc(JSON.stringify(x));
const small = {...archive.LIMITS, photo: 1024, entries: 20};

// A real archive to tamper with: three photos, two of them identical.
const sample = async () => {
  const b = backup(), [a, c, d] = b.photos.ids;
  const bytes = await archive.pack(b, [{id: a, bytes: photo(a)}, {id: c, bytes: photo(c)}, {id: d, bytes: photo(a)}]);
  return {b, a, c, d, bytes};
};
const entries = async (bytes) => archive.read(bytes);
const rebuild = (map) => archive.write([...map].map(([name, d]) => ({name, data: d})));

test('an archive round-trips the backup and its photos, storing identical photos once', async () => {
  const {b, a, c, d, bytes} = await sample();
  assert.ok(archive.isZip(bytes));
  const files = await entries(bytes);
  assert.deepEqual([...files.keys()].filter((n) => n.startsWith('photos/')).length, 2);
  const out = await archive.unpack(bytes);
  assert.deepEqual(out.backup, b);
  assert.deepEqual([...out.photos.keys()].sort(), [a, c, d].sort());
  assert.deepEqual(Buffer.from(out.photos.get(d).bytes), Buffer.from(photo(a)));
  assert.equal(out.photos.get(a).sha256, out.photos.get(d).sha256);
  assert.equal(out.missing.length, b.photos.ids.length - 3);
  assert.equal(out.photos.get(a).type, 'image/webp');
});

test('an archive re-zipped with compression still restores', async () => {
  const {bytes} = await sample();
  const files = await entries(bytes), parts = [], central = [];
  let offset = 0;
  for (const [name, d] of files) {
    const n = enc(name), c = zlib.deflateRawSync(d), crc = archive.crc32(d);
    const l = Buffer.alloc(30); l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(20, 4); l.writeUInt16LE(8, 8); l.writeUInt32LE(crc, 14); l.writeUInt32LE(c.length, 18); l.writeUInt32LE(d.length, 22); l.writeUInt16LE(n.length, 26);
    const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(20, 6); h.writeUInt16LE(8, 10); h.writeUInt32LE(crc, 16); h.writeUInt32LE(c.length, 20); h.writeUInt32LE(d.length, 24); h.writeUInt16LE(n.length, 28); h.writeUInt32LE(offset, 42);
    parts.push(l, n, c); central.push(h, n); offset += 30 + n.length + c.length;
  }
  const cd = Buffer.concat(central), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(files.size, 8); e.writeUInt16LE(files.size, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(offset, 16);
  const out = await archive.unpack(new Uint8Array(Buffer.concat([...parts, cd, e])));
  assert.equal(out.photos.size, 3);
});

test('unsafe paths and unexpected files are refused', async () => {
  for (const name of ['../backup.json', '/etc/passwd', 'photos/../backup.json', 'photos\\x.webp', 'C:/x.json', 'notes.txt', 'photos/abc.webp', 'photos/' + 'a'.repeat(64) + '.exe', 'backup.json/']) {
    const bytes = archive.write([{name: 'backup.json', data: json(backup())}, {name, data: enc('x')}]);
    await assert.rejects(archive.unpack(bytes), undefined, name);
  }
});

test('damaged, duplicated, oversized and crowded archives are refused', async () => {
  const {bytes} = await sample();
  const flip = bytes.slice(); flip[200] ^= 0xff;
  await assert.rejects(archive.unpack(flip), /checksum|Damaged|not valid/);
  await assert.rejects(archive.unpack(bytes.slice(0, bytes.length - 30)), /Damaged/);
  await assert.rejects(archive.unpack(enc('not a zip at all')), /Damaged/);
  const files = await entries(bytes);
  const dup = archive.write([...[...files].map(([name, d]) => ({name, data: d})), {name: 'backup.json', data: files.get('backup.json')}]);
  await assert.rejects(archive.unpack(dup), /twice/);
  await assert.rejects(archive.unpack(bytes, small), /too large/);
  const many = archive.write(Array.from({length: 25}, (_, i) => ({name: i ? 'photos/' + String(i).padStart(64, '0') + '.webp' : 'backup.json', data: enc('x')})));
  await assert.rejects(archive.unpack(many, small), /too many/);
  await assert.rejects(archive.unpack(bytes, {...archive.LIMITS, archive: 1000}), /too large/);
  // Mark the first directory entry as encrypted.
  const locked = bytes.slice(), v = new DataView(locked.buffer); v.setUint16(v.getUint32(locked.length - 6, true) + 8, 1, true);
  await assert.rejects(archive.unpack(locked), /Encrypted/);
});

test('photos must be the images the manifest describes', async () => {
  const {a, bytes} = await sample();
  const files = await entries(bytes), manifest = JSON.parse(new TextDecoder().decode(files.get('photos.json')));
  const variant = async (fn) => { const m = JSON.parse(JSON.stringify(manifest)), f = new Map(files); fn(m, f); f.set('photos.json', json(m)); return archive.unpack(rebuild(f)); };
  // A text file posing as a photo.
  await assert.rejects(variant((m, f) => { f.set(m.files[a].path, enc('<script>alert(1)</script>')); }), /not the image/);
  // Right type, wrong content.
  await assert.rejects(variant((m, f) => { const d = f.get(m.files[a].path).slice(); d[d.length - 1] ^= 1; f.set(m.files[a].path, d); }), /checksum/);
  // A photo the backup never uses, a file nothing lists, a path that points elsewhere, a missing file.
  await assert.rejects(variant((m) => { m.files['f'.repeat(32)] = m.files[a]; }), /does not use/);
  await assert.rejects(variant((m, f) => { f.set('photos/' + 'e'.repeat(64) + '.webp', photo(a)); }), /does not list/);
  await assert.rejects(variant((m) => { m.files[a] = {...m.files[a], path: '../' + m.files[a].path}; }), /bad entry/);
  await assert.rejects(variant((m, f) => { f.delete(m.files[a].path); for (const id of Object.keys(m.files)) if (m.files[id].path === manifest.files[a].path) delete m.files[id]; m.files[a] = manifest.files[a]; }), /missing/);
  await assert.rejects(variant((m) => { m.format = 'other'; }), /manifest/);
  await assert.rejects(variant((m) => { m.missing = ['nope']; }), /missing list/);
  // Photos without a manifest, and a backup that does not validate.
  const f = new Map(files); f.delete('photos.json');
  await assert.rejects(archive.unpack(rebuild(f)), /no photos.json/);
  const bad = new Map(files), b = JSON.parse(new TextDecoder().decode(files.get('backup.json'))); b.datasets.wishlist.values.push(b.datasets.wishlist.values[1]); bad.set('backup.json', json(b));
  await assert.rejects(archive.unpack(rebuild(bad)), /duplicate/);
  const nojson = new Map(files); nojson.delete('backup.json');
  await assert.rejects(archive.unpack(rebuild(nojson)), /no backup.json/);
});

test('an archive with no photos is still a valid backup', async () => {
  const b = backup(), bytes = await archive.pack(b, []);
  const out = await archive.unpack(bytes);
  assert.equal(out.photos.size, 0);
  assert.deepEqual(out.missing, b.photos.ids);
});

test('type sniffing reads magic bytes, not names', () => {
  assert.equal(archive.sniff(photo(backup().photos.ids[0])), 'webp');
  assert.equal(archive.sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'png');
  assert.equal(archive.sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'jpg');
  assert.equal(archive.sniff(enc('GIF89a')), null);
});

test('historical ZIP with nine-column Support data restores photos and migrates rows',async()=>{
const {b,bytes,a}=await sample();const files=await entries(bytes);
const legacy=require('./fixtures/support-legacy.json');
files.set('backup.json',json({...b,datasets:{...b.datasets,support:legacy}}));
const out=await archive.unpack(rebuild(files));
assert.deepEqual(out.backup.datasets.support,model.validateBackup({...b,datasets:{...b.datasets,support:legacy}}).datasets.support);
assert.deepEqual(Buffer.from(out.photos.get(a).bytes),Buffer.from(photo(a)));
assert.equal(out.backup.datasets.support.values.find(r=>r[0]==='6')[7],'Diecast; Owner valuation');
});
