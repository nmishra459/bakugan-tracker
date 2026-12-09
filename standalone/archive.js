/* Portable backups: a ZIP holding backup.json, photos.json and the Wishlist photo files.

   The writer stores files uncompressed (photos are already compressed). The reader also accepts deflated entries,
   so an archive re-zipped by the operating system still restores. Everything in an archive is checked before any
   of it is used: paths, sizes, counts, checksums, file types and the photo manifest. */
(function (root) {
'use strict';
const model = typeof module === 'object' && module.exports ? require('./model.js') : root.bkModel;
const LIMITS = Object.freeze({archive: 300 * 2 ** 20, json: 20 * 2 ** 20, photo: 15 * 2 ** 20, total: 400 * 2 ** 20, entries: 5000});
const PHOTO_ID = /^[0-9a-f]{32}$/, SHA = /^[0-9a-f]{64}$/;
const TYPES = {webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg'};
const enc = new TextEncoder(), dec = new TextDecoder('utf-8', {fatal: true});

const CRC = new Uint32Array(256);
for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; }
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const hex = (buf) => [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (bytes) => hex(await (root.crypto || globalThis.crypto).subtle.digest('SHA-256', bytes));

// What a file's first bytes say it is. The extension has to agree.
function sniff(b) {
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  return null;
}

// Only these names may appear. Nothing absolute, nothing with .. or backslashes, nothing in other folders.
const allowedName = (name) => name === 'backup.json' || name === 'photos.json' || /^photos\/[0-9a-f]{64}\.(webp|png|jpg)$/.test(name);

function write(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const {name, data} of files) {
    const n = enc.encode(name), crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true); local.setUint16(10, 0, true); local.setUint16(12, 0x21, true);
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, n.length, true); local.setUint16(28, 0, true);
    const head = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x02014b50, true); head.setUint16(4, 20, true); head.setUint16(6, 20, true); head.setUint16(8, 0x0800, true);
    head.setUint16(10, 0, true); head.setUint16(12, 0, true); head.setUint16(14, 0x21, true);
    head.setUint32(16, crc, true); head.setUint32(20, data.length, true); head.setUint32(24, data.length, true);
    head.setUint16(28, n.length, true); head.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), n, data);
    central.push(new Uint8Array(head.buffer), n);
    offset += 30 + n.length + data.length;
  }
  const size = central.reduce((s, p) => s + p.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, size, true); end.setUint32(16, offset, true);
  const all = [...parts, ...central, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
  return out;
}

async function inflate(data, size) {
  if (typeof DecompressionStream !== 'function') throw Error('This browser cannot read compressed archives; export a new one from the dashboard.');
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const out = new Uint8Array(size); let at = 0;
  for (;;) {
    const {done, value} = await reader.read();
    if (done) break;
    if (at + value.length > size) { reader.cancel(); throw Error('Archive entry is larger than it claims'); }
    out.set(value, at); at += value.length;
  }
  if (at !== size) throw Error('Archive entry is shorter than it claims');
  return out;
}

async function read(bytes, limits = LIMITS) {
  if (!(bytes instanceof Uint8Array)) bytes = new Uint8Array(bytes);
  if (bytes.length > limits.archive) throw Error('Archive is too large');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), fail = (m) => { throw Error('Damaged archive: ' + m); };
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) fail('no directory');
  const count = v.getUint16(eocd + 10, true), cdSize = v.getUint32(eocd + 12, true), cdAt = v.getUint32(eocd + 16, true);
  if (v.getUint16(eocd + 4, true) !== 0 || v.getUint16(eocd + 8, true) !== count) fail('split archives are not supported');
  if (count === 0xffff || cdAt === 0xffffffff) fail('ZIP64 is not supported');
  if (count > limits.entries) throw Error('Archive has too many files');
  if (cdAt + cdSize > eocd) fail('directory out of range');
  const out = new Map(); let total = 0, p = cdAt;
  for (let i = 0; i < count; i++) {
    if (p + 46 > eocd || v.getUint32(p, true) !== 0x02014b50) fail('bad directory entry');
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true);
    const csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true);
    const nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    let name;
    try { name = dec.decode(bytes.subarray(p + 46, p + 46 + nlen)); } catch (e) { fail('file name is not UTF-8'); }
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) { if (csize || usize) fail('folder with data'); continue; }
    if (!allowedName(name)) throw Error('Unexpected file in archive: ' + name.slice(0, 80));
    if (out.has(name)) throw Error('Archive lists a file twice: ' + name);
    if (flags & 0x41) throw Error('Encrypted archives are not supported');
    if (method !== 0 && method !== 8) throw Error('Unsupported compression in ' + name);
    if (usize > (name.endsWith('.json') ? limits.json : limits.photo)) throw Error(name + ' is too large');
    if ((total += usize) > limits.total) throw Error('Archive contents are too large');
    if (at + 30 > cdAt || v.getUint32(at, true) !== 0x04034b50) fail('bad file header for ' + name);
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    if (start + csize > cdAt) fail(name + ' runs past its end');
    if (method === 0 && csize !== usize) fail(name + ' has inconsistent sizes');
    const raw = bytes.subarray(start, start + csize);
    const data = method === 0 ? raw.slice() : await inflate(raw, usize);
    if (crc32(data) !== crc) fail(name + ' checksum does not match');
    out.set(name, data);
  }
  return out;
}

// files: [{id, bytes}] for each photo the backup references that could be read. Identical photos are stored once.
async function pack(backup, photos) {
  const b = model.validateBackup(backup), ids = new Set(b.photos ? b.photos.ids : []);
  const files = [], manifest = {format: 'bakugan-tracker-photos', version: 1, files: {}, missing: []}, stored = new Set();
  for (const {id, bytes} of photos) {
    if (!ids.has(id) || manifest.files[id]) continue;
    const type = sniff(bytes);
    if (!type) { manifest.missing.push(id); continue; }
    const sha = await sha256(bytes), path = 'photos/' + sha + '.' + type;
    manifest.files[id] = {path, sha256: sha, bytes: bytes.length, type: TYPES[type]};
    if (!stored.has(path)) { stored.add(path); files.push({name: path, data: bytes}); }
  }
  for (const id of ids) if (!manifest.files[id] && !manifest.missing.includes(id)) manifest.missing.push(id);
  manifest.missing.sort();
  return write([{name: 'backup.json', data: enc.encode(JSON.stringify(b, null, 2))}, {name: 'photos.json', data: enc.encode(JSON.stringify(manifest, null, 2))}, ...files]);
}

const json = (bytes, what) => { try { return JSON.parse(dec.decode(bytes)); } catch (e) { throw Error(what + ' is not valid JSON'); } };

// Returns the checked backup and a Map of photo id -> {bytes, type, sha256}. Ids with no file use published images.
async function unpack(bytes, limits = LIMITS) {
  const entries = await read(bytes, limits);
  if (!entries.has('backup.json')) throw Error('Archive has no backup.json');
  const backup = model.validateBackup(json(entries.get('backup.json'), 'backup.json'));
  if (backup.version !== 2) throw Error('Archives must hold a version 2 backup');
  const photos = new Map(), ids = new Set(backup.photos.ids);
  if (!entries.has('photos.json')) { if ([...entries.keys()].some((n) => n.startsWith('photos/'))) throw Error('Archive has photos but no photos.json'); return {backup, photos, missing: [...ids]}; }
  const m = json(entries.get('photos.json'), 'photos.json');
  const plain = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  if (!plain(m) || m.format !== 'bakugan-tracker-photos' || m.version !== 1 || !plain(m.files) || !Array.isArray(m.missing)) throw Error('photos.json is not a photo manifest');
  const used = new Set(), checked = new Map();
  for (const [id, f] of Object.entries(m.files)) {
    if (!PHOTO_ID.test(id) || !ids.has(id)) throw Error('photos.json lists a photo the backup does not use: ' + id.slice(0, 40));
    if (!plain(f) || typeof f.path !== 'string' || !SHA.test(f.sha256 || '') || !allowedName(f.path) || !f.path.startsWith('photos/' + f.sha256 + '.')) throw Error('photos.json has a bad entry for ' + id);
    const data = entries.get(f.path);
    if (!data) throw Error('Archive is missing ' + f.path);
    const ext = f.path.split('.').pop(), kind = sniff(data);
    if (kind !== ext || f.type !== TYPES[ext] || f.bytes !== data.length) throw Error(f.path + ' is not the image photos.json describes');
    if (!checked.has(f.path)) { if (await sha256(data) !== f.sha256) throw Error(f.path + ' does not match its checksum'); checked.set(f.path, data); }
    used.add(f.path);
    photos.set(id, {bytes: data, type: TYPES[ext], sha256: f.sha256});
  }
  for (const name of entries.keys()) if (name.startsWith('photos/') && !used.has(name)) throw Error('Archive has a photo photos.json does not list: ' + name);
  if (m.missing.some((id) => typeof id !== 'string' || !ids.has(id) || photos.has(id))) throw Error('photos.json has a bad missing list');
  return {backup, photos, missing: [...ids].filter((id) => !photos.has(id)).sort()};
}

const isZip = (bytes) => bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
const api = {LIMITS, crc32, sniff, write, read, pack, unpack, isZip, sha256};
if (typeof module === 'object' && module.exports) module.exports = api; else root.bkArchive = api;
})(typeof window === 'object' ? window : globalThis);
