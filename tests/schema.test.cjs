const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync, spawnSync} = require('node:child_process');
const schema = require('../web/dashboard/schema.js');
const model = require('../web/runtime/model.js');

const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(ROOT, 'web/dashboard/schema.js'), 'utf8');
const py = (code, env = {}) => execFileSync('python3', ['-I', '-c', code], {cwd: ROOT, encoding: 'utf8', env: {...process.env, ...env}});
const IMPORT = 'import sys; sys.path.insert(0, "tools"); import update_data as u\n';

test('the schema is plain JSON that both the browser and Python can read', () => {
  const json = JSON.parse(src.match(/\/\*SCHEMA\*\/([\s\S]*?)\/\*END\*\//)[1]);
  assert.deepEqual(JSON.parse(JSON.stringify(schema)), json);
  assert.ok(Object.isFrozen(schema) && Object.isFrozen(schema.headers.priced) && Object.isFrozen(schema.support[0]));
  const fromPython = JSON.parse(py(IMPORT + 'import json; print(json.dumps(u.SCHEMA))'));
  assert.deepEqual(fromPython, json);
});

test('the schema agrees with itself and with the standalone model', () => {
  assert.deepEqual([...schema.attributes], ['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus']);
  assert.equal(new Set(schema.seasons).size, schema.seasons.length);
  for (const [type, plural, color] of schema.support) {
    assert.ok(plural && /^#[0-9a-f]{6}$/.test(color), type);
    assert.ok(schema.seasons.includes(schema.supportSeasons[type]), type + ' has a known season');
  }
  assert.deepEqual(Object.keys(schema.supportSeasons).sort(), schema.support.map((r) => r[0]).sort());
  for (const name of ['priced', 'b1', 'bakutech', 'support', 'wishlist']) {
    const rows = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/data', name + '.json'), 'utf8')).values;
    assert.deepEqual(rows[0], [...schema.headers[name]], name + ' snapshot header');
  }
  assert.deepEqual(JSON.parse(py(IMPORT + 'import json; print(json.dumps(u.HEADERS))')), Object.fromEntries(['priced', 'b1', 'bakutech', 'support', 'wishlist'].map((n) => [n, [...schema.headers[n]]])));
  assert.ok(model);
});

test('no dashboard script keeps its own copy of a schema list', () => {
  const lists = [/\['Pyrus', 'Aquos', 'Darkus', 'Haos', 'Subterra', 'Ventus'\]/, /'Battle Brawlers', 'New Vestroia', 'Gundalian Invaders', 'Mechtanium Surge'/, /\['High', 'Normal', 'Low'\]/, /Trap: 'New Vestroia'/];
  for (const f of fs.readdirSync(path.join(ROOT, 'web/dashboard')).filter((f) => f.endsWith('.js') && f !== 'schema.js')) {
    const text = fs.readFileSync(path.join(ROOT, 'web/dashboard', f), 'utf8');
    for (const re of lists) assert.ok(!re.test(text), `${f} repeats ${re}`);
  }
  const html = fs.readFileSync(path.join(ROOT, 'web/dashboard/index.html'), 'utf8');
  const order = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  for (const f of ['mold.js', 'core.js', 'config.js', 'card.js', 'wish.js', 'support.js']) {
    assert.ok(order.indexOf('schema.js') < order.indexOf(f), 'schema.js loads before ' + f);
  }
});

// A scratch copy of the importer, its schema and the snapshots, so these tests never touch data/.
const sandbox = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-import-'));
  for (const d of ['tools', 'web/dashboard', 'web/data']) fs.mkdirSync(path.join(dir, d),{recursive:true});
  fs.copyFileSync(path.join(ROOT, 'tools/update_data.py'), path.join(dir, 'tools/update_data.py'));
  fs.copyFileSync(path.join(ROOT, 'web/dashboard/schema.js'), path.join(dir, 'web/dashboard/schema.js'));
  for (const n of ['priced', 'b1', 'bakutech', 'support', 'wishlist']) fs.copyFileSync(path.join(ROOT, 'web/data', n + '.json'), path.join(dir, 'web/data', n + '.json'));
  return dir;
};
const csv = (rows) => rows.map((r) => r.map((c) => /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(',')).join('\n') + '\n';
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(path.join(dir, 'web/data')).map((f) => [f, fs.readFileSync(path.join(dir, 'web/data', f), 'utf8')]));

test('a batch with one bad CSV changes nothing', () => {
  const dir = sandbox(), before = snapshot(dir);
  const sup = JSON.parse(before['support.json']).values, b1 = JSON.parse(before['b1.json']).values;
  fs.writeFileSync(path.join(dir, 'Support.csv'), csv(sup));
  fs.writeFileSync(path.join(dir, 'B1.csv'), csv([...b1, b1[1].map((c, i) => (i === b1[0].indexOf('Attribute') ? 'Lumina' : c))]));
  const r = spawnSync('python3', ['-I', 'tools/update_data.py', 'Support.csv', 'B1.csv'], {cwd: dir, encoding: 'utf8'});
  assert.equal(r.status, 1);
  assert.match(r.stderr, /No snapshots were changed/);
  assert.deepEqual(snapshot(dir), before);
});

test('a write that fails halfway puts every swapped file back', () => {
  const dir = sandbox(), before = snapshot(dir);
  const sup = JSON.parse(before['support.json']).values, bt = JSON.parse(before['bakutech.json']).values;
  fs.writeFileSync(path.join(dir, 'Support.csv'), csv(sup.slice(0, -1)));
  fs.writeFileSync(path.join(dir, 'BakuTech.csv'), csv(bt.slice(0, -1)));
  // The second swap fails, after the first has already replaced its snapshot.
  const code = `import os, sys
sys.path.insert(0, 'tools'); import update_data as u
real, n = os.replace, [0]
def flaky(a, b):
    if str(a).endswith('.new'):
        n[0] += 1
        if n[0] == 2: raise OSError('disk full')
    return real(a, b)
u.os.replace = flaky
sys.exit(u.main(['Support.csv', 'BakuTech.csv']))`;
  const r = spawnSync('python3', ['-I', '-c', code], {cwd: dir, encoding: 'utf8'});
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stderr, /no snapshots were changed/);
  assert.deepEqual(snapshot(dir), before, 'snapshots restored and no staged or backup files left behind');
});

test('a clean batch writes every file and validates', () => {
  const dir = sandbox(), before = snapshot(dir);
  const sup = JSON.parse(before['support.json']).values;
  fs.writeFileSync(path.join(dir, 'support.csv'), csv(sup));
  const r = spawnSync('python3', ['-I', 'tools/update_data.py', 'support.csv'], {cwd: dir, encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'web/data/support.json'), 'utf8')).values, sup);
  assert.deepEqual(fs.readdirSync(path.join(dir, 'web/data')).sort(), ['b1.json', 'bakutech.json', 'priced.json', 'support.json', 'wishlist.json']);
  assert.equal(spawnSync('python3', ['-I', 'tools/update_data.py', '--check'], {cwd: dir}).status, 0);
});

test('every JSON snapshot has the exact importer format', () => {
  const code = IMPORT + "import pathlib, json\nfor p in pathlib.Path('web/data').glob('*.json'):\n    raw = p.read_bytes()\n    assert raw == u.serialize(json.loads(raw)['values']).encode('utf-8'), str(p)\n";
  py(code);
});

test('Wishlist CSV round-trips without changing rows or their order', () => {
  const dir = sandbox();
  try {
    const before = snapshot(dir);
    const rows = JSON.parse(before['wishlist.json']).values;
    fs.writeFileSync(path.join(dir, 'Wishlist.csv'), csv(rows));
    const r = spawnSync('python3', ['-I', 'tools/update_data.py', 'Wishlist.csv'], {cwd: dir, encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(snapshot(dir), before);
    const p = path.join(dir, 'web/data/wishlist.json');
    fs.writeFileSync(p, JSON.stringify({values: rows}, null, 2));
    const bad = spawnSync('python3', ['-I', 'tools/update_data.py', '--check'], {cwd: dir, encoding: 'utf8'});
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /wishlist: snapshot is not in importer format/);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});
