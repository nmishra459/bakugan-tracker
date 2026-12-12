const test=require('node:test');const assert=require('node:assert/strict');const M=require('../web/dashboard/power-views.js');
test('G-Power tier boundaries and missing markings',()=>{
 for(const [v,k] of [['0','F'],['199','F'],['200','D'],['400','C'],['600','B'],['800','A'],['1000','S'],['500/1000','S'],['820+100','U'],['650+100/200','U'],['unmarked','U'],['','U']])assert.equal(M.tier({gPowerText:v}),k,v);
 assert.equal(M.median([{gPowerText:'600'},{gPowerText:'800'},{gPowerText:'unreadable'}]),700);
 assert.deepEqual(M.counts([{gPowerText:'0'},{gPowerText:'unmarked'},{gPowerText:'820+100'}]),{recorded:2,provisional:0,comparable:1,missing:1});
 M.set('inventory','power');assert.equal(M.get('inventory'),'power');assert.equal(M.get('showcase'),'value');
});
