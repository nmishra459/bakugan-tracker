const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const model = require('../web/runtime/model.js');
const layout = require('../web/dashboard/support-layout.js');
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, '../web/data', f + '.json'), 'utf8'));

test('support categories are defined once, with Mechtogans as the sixth', () => {
  const window = {bkSchema:require('../web/dashboard/schema.js')}; const dash = {loader() {}, calc() {}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../web/dashboard/mold.js'), 'utf8'), {window, dash});
  assert.deepEqual([...window.BK_SUP.types], ['Trap', 'Battle Gear', 'Mobile Assault', 'BakuNano', 'Battle Suit', 'Mechtogan']);
  for (const t of window.BK_SUP.types) { assert.ok(window.BK_SUP.plural[t]); assert.match(window.BK_SUP.color[t], /^#[0-9a-f]{6}$/); }
  assert.equal(window.BK_SUP.plural.Mechtogan, 'Mechtogans');
  // No view keeps its own copy of the list.
  for (const f of ['support.js', 'config.js', 'card.js', 'core.js']) {
    const src = fs.readFileSync(path.join(__dirname, '../web/dashboard', f), 'utf8');
    assert.ok(!/\['Trap', 'Battle Gear', 'Mobile Assault', 'BakuNano', 'Battle Suit'\]/.test(src), f + ' has its own type list');
  }
});

test('a Mechtogan row validates; an unknown category still does not', () => {
  const s = read('support');
  const ok = JSON.parse(JSON.stringify(s)); ok.values.push(['999', 'Example', 'Mechtogan', 'Mechtanium Surge', 'Pyrus', '', '$5', '']);
  assert.doesNotThrow(() => model.validate('support', ok));
  const bad = JSON.parse(JSON.stringify(s)); bad.values.push(['999', 'Example', 'Titan', 'Mechtanium Surge', 'Pyrus', '', '$5', '']);
  assert.throws(() => model.validate('support', bad));
});

test('version 1 backups made before Mechtogans still restore unchanged', () => {
  const datasets = Object.fromEntries(model.names.map((n) => [n, read(n)]));
  const b = model.validateBackup({format: 'bakugan-tracker', version: 1, datasets, settings: {}});
  assert.ok(model.diff(datasets, b.datasets).every((x) => !x.added && !x.removed && !x.changed));
});

test('six support groups fit without overlap and the smaller ones share rows evenly', () => {
  const rows = read('support').values.slice(1);
  const groups = Object.entries(rows.reduce((o, r) => { (o[r[2]] ||= []).push({id: r[0], value: Number(r[6].replace(/[$,]/g, ''))}); return o; }, {}))
    .map(([key, rs]) => ({key, rs}));
  groups.push({key: 'Mechtogan', rs: [{id: 'm1', value: 30}, {id: 'm2', value: 12}]});
  for (const width of [320, 570, 840, 1200]) {
    const l = layout(groups, width);
    assert.equal(l.tiles.reduce((n, t) => n + t.nodes.length, 0), rows.length + 2);
    for (let i = 0; i < l.tiles.length; i++) for (let j = i + 1; j < l.tiles.length; j++) {
      const a = l.tiles[i], b = l.tiles[j];
      assert.ok(a.x + a.w <= b.x + .001 || b.x + b.w <= a.x + .001 || a.y + a.h <= b.y + .001 || b.y + b.h <= a.y + .001);
    }
  }
  const l = layout(groups, 1000), byRow = new Map();
  l.tiles.forEach((t) => byRow.set(t.y, (byRow.get(t.y) || 0) + 1));
  const counts = [...byRow.values()].slice(1);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, 'rows ' + counts.join('+'));
  assert.ok(counts.every((c) => c > 1), 'no lone tile: ' + counts.join('+'));
});

test('an empty category is left out of the layout', () => {
  const l = layout([{key: 'Trap', rs: [{id: '1', value: 5}]}, {key: 'Mechtogan', rs: []}], 840);
  assert.deepEqual(l.tiles.map((t) => t.key), ['Trap']);
});

test('Support classification stays in parity across dashboard, browser model and CSV importer',()=>{
  const {execFileSync}=require('node:child_process');
  const window={bkSchema:require('../web/dashboard/schema.js')};const dash={loader(){},calc(){}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/dashboard/mold.js'),'utf8'),{window,dash});
  const types=[...window.BK_SUP.types];
  assert.deepEqual([...model.supportTypes],types);
  const py=JSON.parse(execFileSync('python3',['-c','import sys,json;sys.path.insert(0,"tools");import update_data;print(json.dumps(sorted(update_data.TYPES)))'],{cwd:path.join(__dirname,'..'),encoding:'utf8'}));
  assert.deepEqual(py,types.slice().sort());
});
