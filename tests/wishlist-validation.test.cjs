const test = require('node:test');
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const schema = require('../web/dashboard/schema.js');
const model = require('../web/runtime/model.js');
const cases = [
  ['Figures', 'Figure', true], ['Gate Cards', 'Card', true], ['Ability Cards', 'Card', true],
  [' Figures ', ' Figure ', true], ['Figures', 'Card', false], ['Gate Cards', 'Figure', false],
  ['Ability Cards', 'Figure', false], ['', 'Figure', false], ['Unknown', 'Card', false],
  ['constructor', 'Card', false], ['__proto__', 'Figure', false], ['Figures', '', false]
];
const rows = (group, kind) => [schema.headers.wishlist, ['test', 'Test section', group, kind, '', '', 'Wanted', 'Test item']];

test('Wishlist group and kind agree in both validators', () => {
  const snapshots = cases.map(([group, kind]) => rows(group, kind));
  const code = 'import sys, json; sys.path.insert(0, "tools"); import update_data as u; print(json.dumps([not u.validate("wishlist", rows) for rows in json.load(sys.stdin)]))';
  const actual = JSON.parse(execFileSync('python3', ['-I', '-c', code], {cwd: path.join(__dirname, '..'), input: JSON.stringify(snapshots), encoding: 'utf8'}));
  cases.forEach(([group, kind, valid], i) => {
    assert.equal(actual[i], valid, group + '/' + kind + ' importer');
    const snapshot = {values: snapshots[i]};
    if (valid) assert.deepEqual(model.validate('wishlist', snapshot), snapshot);
    else assert.throws(() => model.validate('wishlist', snapshot), /wishlist: invalid kind or status|wishlist: unknown group|wishlist: kind does not match group/);
  });
});

test('committed Wishlist remains valid under group validation', () => {
  const snapshot = require('../web/data/wishlist.json');
  assert.deepEqual(model.validate('wishlist', snapshot), snapshot);
  for (const kind of Object.values(schema.wishlistGroups)) assert.ok(schema.wishlistKinds.includes(kind));
});
