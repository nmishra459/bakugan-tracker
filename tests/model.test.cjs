const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const model = require('../standalone/model.js');
const datasets = Object.fromEntries(model.names.map(n=>[n,JSON.parse(fs.readFileSync(path.join(__dirname,'../data',n+'.json'),'utf8'))]));
const backup = () => ({format:'bakugan-tracker',version:1,datasets:JSON.parse(JSON.stringify(datasets)),settings:{'bk-theme':'dark'}});
test('all committed snapshots validate',()=>{for(const n of model.names)assert.deepEqual(model.validate(n,datasets[n]),datasets[n]);});
test('invalid backups never validate',()=>{
for(const mutate of [
b=>b.version=2,b=>delete b.datasets.support,b=>b.datasets.priced.values.push(b.datasets.priced.values[1]),b=>b.datasets.priced.values[1][5]='-2',b=>b.datasets.support.values[1][2]='unknown',b=>b.settings.other='bad'
]){const b=backup();mutate(b);assert.throws(()=>model.validateBackup(b));}
});
test('backup roundtrip and review diff',()=>{
const b=model.validateBackup(JSON.parse(JSON.stringify(backup())));
assert.deepEqual(b.datasets,datasets);
assert.ok(model.diff(datasets,b.datasets).every(x=>x.added===0&&x.removed===0&&x.changed===0));
b.datasets.priced.values[1][5]='999';b.datasets.b1.values.pop();
const d=model.diff(datasets,b.datasets);
assert.equal(d[0].changed,1);assert.equal(d[1].removed,1);
});
test('store exposes loading, success and error and protects snapshots',()=>{
const s=model.createStore();assert.equal(s.state('priced').status,'loading');
s.set('priced',datasets.priced,[]);assert.equal(s.state('priced').status,'ok');
const copy=s.snapshots();copy.priced.values.pop();assert.deepEqual(s.snapshots().priced,datasets.priced);
s.fail('support',Error('offline'));assert.equal(s.state('support').status,'error');
});
test('mold normalization and size classification',()=>{
const window={};const dash={loader(){},calc(){}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../dashboard/mold.js'),'utf8'),{window,dash});
for(const [name,expected] of [['Blue Neo Dragonoid (Diecast)','Neo Dragonoid'],['Mercury Dragonoid?','Mercury Dragonoid'],['Helios MK2','Helios MK2'],['','']])assert.equal(window.bkMold(name),expected);
assert.equal(window.bkSub({tab:'B1'}),'B1');assert.equal(window.bkSub({tab:'BakuTech',notes:'32mm'}),'32');assert.equal(window.bkSub({season:'Mechtanium Surge',bakugan:'Mercury Dragonoid'}),'A1');
});
test('dashboard scripts parse',()=>{for(const dir of ['dashboard','standalone'])for(const file of fs.readdirSync(path.join(__dirname,'..',dir)).filter(f=>f.endsWith('.js')))new vm.Script(fs.readFileSync(path.join(__dirname,'..',dir,file),'utf8'),{filename:file});});
