const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const model = require('../web/runtime/model.js');
const datasets = Object.fromEntries(model.names.map(n=>[n,JSON.parse(fs.readFileSync(path.join(__dirname,'../web/data',n+'.json'),'utf8'))]));
const backup = () => ({format:'bakugan-tracker',version:1,datasets:JSON.parse(JSON.stringify(datasets)),settings:{'bk-theme':'dark'}});
test('all committed snapshots validate',()=>{for(const n of model.names)assert.deepEqual(model.validate(n,datasets[n]),datasets[n]);});
test('invalid backups never validate',()=>{
for(const mutate of [
b=>b.version=3,b=>delete b.datasets.support,b=>b.datasets.priced.values.push(b.datasets.priced.values[1]),b=>b.datasets.priced.values[1][5]='-2',b=>b.datasets.support.values[1][2]='unknown',b=>b.settings.other='bad'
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
const window={bkSchema:require('../web/dashboard/schema.js')};const dash={loader(){},calc(){}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../web/dashboard/mold.js'),'utf8'),{window,dash});
for(const [name,expected] of [['Blue Neo Dragonoid (Diecast)','Neo Dragonoid'],['Mercury Dragonoid?','Mercury Dragonoid'],['Helios MK2','Helios MK2'],['','']])assert.equal(window.bkMold(name),expected);
assert.equal(window.bkSub({tab:'B1'}),'B1');assert.equal(window.bkSub({tab:'BakuTech',notes:'32mm'}),'32');assert.equal(window.bkSub({season:'Mechtanium Surge',bakugan:'Mercury Dragonoid'}),'A1');
});
test('dashboard scripts parse',()=>{for(const dir of ['dashboard','runtime'])for(const file of fs.readdirSync(path.join(__dirname,'../web',dir)).filter(f=>f.endsWith('.js')))new vm.Script(fs.readFileSync(path.join(__dirname,'../web',dir,file),'utf8'),{filename:file});});

const wishlist=JSON.parse(fs.readFileSync(path.join(__dirname,'../web/data/wishlist.json'),'utf8'));
const v2=()=>({...backup(),version:2,datasets:{...backup().datasets,wishlist:JSON.parse(JSON.stringify(wishlist))}});
test('v2 includes all wishlist and card records and a photo reference manifest',()=>{
const b=model.validateBackup(v2());assert.equal(b.version,2);assert.deepEqual(b.datasets.wishlist,wishlist);
assert.equal(b.photos.mode,'published-references');assert.ok(b.photos.ids.length>0);
assert.equal(new Set(b.photos.ids).size,b.photos.ids.length);
});
test('legacy migration retains the current wishlist, including local changes',()=>{
const current=v2().datasets;current.wishlist.values[1][6]='Got';
const migrated=model.migrate(backup(),current);
assert.equal(migrated.version,2);assert.deepEqual(migrated.datasets.wishlist,current.wishlist);
assert.deepEqual(model.diff(current,migrated.datasets).find(x=>x.dataset==='wishlist'),{dataset:'wishlist',added:0,removed:0,changed:0});
});
test('wishlist diff uses string identities rather than numeric coercion',()=>{
const a=v2(),b=v2();b.datasets.wishlist.values[1][6]='Got';b.datasets.wishlist.values.pop();
assert.deepEqual(model.diff(a.datasets,b.datasets).find(x=>x.dataset==='wishlist'),{dataset:'wishlist',added:0,removed:1,changed:1});
});
test('malformed wishlist and reserved settings are rejected',()=>{
for(const mutate of [
b=>delete b.datasets.wishlist,b=>b.datasets.wishlist.values.push(b.datasets.wishlist.values[1]),
b=>b.datasets.wishlist.values[1][0]='',b=>b.datasets.wishlist.values[1][5]='javascript:alert(1)',
b=>b.datasets.wishlist.values[1][6]='Unknown',b=>b.settings['bk-collection-restore-v2']='bad',
b=>b.settings['bk-collection-restore-v1']='bad',b=>b.settings=null
]){const b=v2();mutate(b);assert.throws(()=>model.validateBackup(b));}
});
test('settings keep known preferences, skip caches and unknown or retired keys, and refuse bad values',()=>{
const ok=model.checkSettings({'bk-theme':'light','bk-tier-compact':'1','bk-wishlist-plan-v1':'{}','bk-wishlist-budget-v1':'{}','bk-swarm':'{"k":1}','bk-wish-got-pending':'{}','bk-future-thing':'x'});
assert.deepEqual(ok.settings,{'bk-theme':'light','bk-tier-compact':'1'});
assert.deepEqual(ok.ignored.sort(),['bk-future-thing','bk-swarm','bk-wish-got-pending','bk-wishlist-budget-v1','bk-wishlist-plan-v1']);
const b=v2();b.settings={'bk-swarm':'cache','bk-theme':'dark'};assert.deepEqual(model.validateBackup(b).settings,{'bk-theme':'dark'});
for(const bad of [{'bk-theme':'purple'},{'bk-tier-compact':'yes'},{'bk-wsub':'nope'},{'bk-theme':1},{other:'x'},{'bk-collection-restore-v2':'{}'},{'bk-collection-restore-v1':'{}'}])
assert.throws(()=>model.checkSettings(bad),undefined,JSON.stringify(bad));
const proto=JSON.parse('{"__proto__":"x"}');assert.throws(()=>model.checkSettings(proto));
});

test('historical Support snapshots migrate in both backup versions without losing values',()=>{
const old=require('./fixtures/support-legacy.json');
const source=JSON.parse(JSON.stringify(old));
const b=backup();b.datasets.support=source;
const checked=model.validateBackup(b);
assert.deepEqual(source,old,'input must not mutate');
assert.deepEqual(checked.datasets.support.values[0],require('../web/dashboard/schema.js').headers.support);
for(let i=1;i<old.values.length;i++){
const r=old.values[i],n=checked.datasets.support.values[i];
assert.deepEqual(n.slice(0,6),r.slice(0,6));assert.equal(n[6],r[7]);
assert.equal(n[7],r[6]==='TRUE'?'Diecast; '+r[8]:r[8]);
}
const current={...datasets,wishlist};
const migrated=model.migrate(b,current);
assert.deepEqual(migrated.datasets.wishlist,wishlist);
assert.deepEqual(migrated.datasets.support,checked.datasets.support);
assert.deepEqual(model.validateBackup({...b,version:2,datasets:{...b.datasets,wishlist}}).datasets.support,checked.datasets.support);
assert.deepEqual(model.validateBackup(migrated),migrated);
});
test('legacy Support migration rejects malformed rows and preserves notes',()=>{
const legacy=require('./fixtures/support-legacy.json');
const b=backup();b.datasets.support=JSON.parse(JSON.stringify(legacy));
b.datasets.support.values[1][6]='TRUE';b.datasets.support.values[1][8]='Already Diecast; keep this';
assert.equal(model.validateBackup(b).datasets.support.values[1][7],'Already Diecast; keep this');
b.datasets.support.values[1][8]='';assert.equal(model.validateBackup(b).datasets.support.values[1][7],'Diecast');
for(const change of [r=>r[6]='maybe',r=>r[7]='-5',r=>r.push('extra'),r=>r[6]=true,r=>r[0]='']){
const bad=JSON.parse(JSON.stringify(b));change(bad.datasets.support.values[1]);assert.throws(()=>model.validateBackup(bad));
}
assert.throws(()=>model.validate('support',legacy),'published snapshots still require current schema');
});

test('G-Power migration preserves existing fields and rejects invalid values',()=>{
 for(const n of ['priced','b1','bakutech']){
  const old=JSON.parse(JSON.stringify(datasets[n]));old.values=old.values.map(r=>r.slice(0,-1));
  const migrated=model.validate(n,old);assert.deepEqual(migrated,datasets[n]);
  for(const bad of ['-1','1.5','650G','Infinity','9007199254740992']){
   const b=JSON.parse(JSON.stringify(migrated));b.values[1][b.values[0].length-1]=bad;assert.throws(()=>model.validate(n,b),/invalid G-Power/);
  }
  const b=JSON.parse(JSON.stringify(migrated));b.values[1][b.values[0].length-1]='0';assert.deepEqual(model.validate(n,b),b);
 }
});

test('G-Power preserves wheels, split markings, statuses, and zero',()=>{
 const schema=require('../web/dashboard/schema.js');
 for(const [text,kind,numeric] of [['0','fixed',0],['650/700/700/950','variable',950],['670+130/210','split',null],['unmarked','unmarked',null],['unreadable','unreadable',null],['','unknown',null]]){
   const p=schema.parseGPower(text);assert.equal(p.kind,kind);assert.equal(p.numeric,numeric);assert.equal(p.text,text);
   const b=JSON.parse(JSON.stringify(datasets.priced));b.values[1][b.values[0].length-1]=text;assert.deepEqual(model.validate('priced',b),b);
 }
 for(const v of ['1/','650+210/130','650+','650/abc','650/9007199254740992'])assert.equal(schema.parseGPower(v),null,v);
});

test('G-Power preserves conditional additive markings without ranking them',()=>{
 const schema=require('../web/dashboard/schema.js');assert.deepEqual(schema.parseGPower('820+100'),{kind:'boost',text:'820+100',numeric:null,values:[820,100]});assert.equal(schema.parseGPower('890+10+30').kind,'boost');assert.equal(schema.parseGPower('820++100'),null);
});

test('Support G-Power migration and markings preserve existing classification',()=>{
 const old=JSON.parse(JSON.stringify(datasets.support));old.values=old.values.map(r=>r.slice(0,-1));assert.deepEqual(model.validate('support',old),datasets.support);
 const b=JSON.parse(JSON.stringify(datasets.support));const gear=b.values.find(r=>r[2]==='Battle Gear');gear[8]='80';assert.deepEqual(model.validate('support',b),b);const trap=b.values.find(r=>r[2]==='Trap');trap[8]='80';assert.throws(()=>model.validate('support',b),/Traps do not/);
});
