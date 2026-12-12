const test=require('node:test'),assert=require('node:assert/strict');
const store=require('../web/runtime/collection-store.js'),model=require('../web/runtime/model.js');
const datasets=Object.fromEntries(model.allNames.map(n=>[n,require('../web/data/'+n+'.json')]));
const backup=model.validateBackup({format:'bakugan-tracker',version:2,datasets,settings:{}});
test('storage revisions are atomic and stale writes are rejected',async()=>{
 const adapter=store.memory(),a=store.create(adapter),b=store.create(adapter);
 const before=await a.read();assert.equal(before.revision,0);
 const saved=await a.write(0,backup);assert.equal(saved.revision,1);
 await assert.rejects(b.write(0,backup),{name:'CollectionConflict'});
 assert.deepEqual(await b.read(),saved);
 const reset=await b.reset(1);assert.equal(reset.revision,2);assert.equal(reset.backup,null);
 await assert.rejects(a.write(1,backup),{name:'CollectionConflict'});
});
test('invalid data never reaches adapter; reads and writes are isolated',async()=>{
 const adapter=store.memory(),s=store.create(adapter);
 const invalid=JSON.parse(JSON.stringify(backup));invalid.datasets.priced.values.push(invalid.datasets.priced.values[1]);
 await assert.rejects(s.write(0,invalid));assert.equal((await s.read()).revision,0);
 await assert.rejects(s.write(0,backup,{'bad':{sha256:'a'.repeat(64),type:'image/webp'}}));
 const saved=await s.write(0,backup);saved.backup.datasets.priced.values.length=0;
 assert.deepEqual((await s.read()).backup,backup);
});
test('two concurrent writers cannot both succeed',async()=>{
 const s=store.create(store.memory());
 const results=await Promise.allSettled([s.write(0,backup),s.write(0,backup)]);
 assert.deepEqual(results.map(r=>r.status).sort(),['fulfilled','rejected']);
 assert.equal((await s.read()).revision,1);
});

test('record batches preserve IDs and are atomic',()=>{
 const row=backup.datasets.priced.values[1].slice();row[5]='$999';
 const id=row[0],updated=store.edit(backup,[{type:'update',dataset:'priced',id,row}]);
 assert.equal(updated.datasets.priced.values[1][5],'$999');
 assert.notEqual(backup.datasets.priced.values[1][5],'$999');
 assert.throws(()=>store.edit(backup,[{type:'update',dataset:'priced',id,row},{type:'delete',dataset:'priced',id:'999999999'}]));
 assert.throws(()=>store.edit(backup,[{type:'insert',dataset:'priced',id,row}]));
 const removed=store.edit(updated,[{type:'delete',dataset:'priced',id}]);
 assert.equal(removed.datasets.priced.values.length,backup.datasets.priced.values.length-1);
});
