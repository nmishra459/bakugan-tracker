const test=require('node:test'),assert=require('node:assert/strict'),sync=require('../web/runtime/sync.js');
test('sync never silently overwrites divergent collections',()=>{
 assert.equal(sync.decide('a',null,null),'push');
 assert.equal(sync.decide('a','a',null),'equal');
 assert.equal(sync.decide('a','b',null),'conflict');
 assert.equal(sync.decide('a','b','a'),'pull');
 assert.equal(sync.decide('a','b','b'),'push');
 assert.equal(sync.decide('a','b','c'),'conflict');
});
test('canonical payload ignores object key ordering',()=>assert.equal(sync.canonical({b:2,a:{y:1,x:2}}),sync.canonical({a:{x:2,y:1},b:2})));
test('rejects non-Supabase hosts and secret keys',()=>{
 assert.throws(()=>sync.client('https://example.org','public'));
 assert.throws(()=>sync.client('https://abc.supabase.co','sb_secret_no'));
});
