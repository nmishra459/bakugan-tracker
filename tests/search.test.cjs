const {test}=require('node:test');
const assert=require('node:assert/strict');
const {normalize,build,search,category}=require('../web/dashboard/search.js');
const index=build(
 [{id:'A1',bakugan:'Mercury Dragonoid',attribute:'Pyrus',finish:'Translucent',season:'Mechtanium Surge',notes:'Rare custom',value:350},{id:'A2',bakugan:'Dragonoid',attribute:'Darkus',season:'Battle Brawlers',value:12}],
 [{id:'S1',name:'JetKor',type:'Battle Gear',attribute:'Haos',season:'Gundalian Invaders',value:20}],
 [{id:'W1',kind:'fig',name:'Sechs Tavanel',section:'Pending',status:'Wanted'},{id:'W2',kind:'card',section:'Copper Gate Cards',status:'Wanted',group:'Gate Cards'},{id:'W3',kind:'fig',section:'Battle Gears',tag:'Battle Gear',status:'Got'}]
);
const ids=(q,scope='all',limit)=>search(index,q,scope,limit).hits.map(x=>x.r.id);
test('normalization, multiword matching and aliases',()=>{
 assert.equal(normalize('  Méchtanium--SURGE '),'mechtanium surge');
 assert.deepEqual(ids('pyrus mercury ms translucent'),['A1']);
 assert.deepEqual(ids('rare custom'),['A1']);
 assert.deepEqual(ids('haos gear gi'),['S1']);
 assert.deepEqual(ids('sechs wanted'),['W1']);
 assert.deepEqual(ids('copper gate','cards'),['W2']);
 assert.deepEqual(ids('gear got','wishlist'),['W3']);
 assert.deepEqual(ids('W2'),['W2']);
});
test('exact name ranking, scopes and pagination retain all results',()=>{
 assert.deepEqual(ids('dragonoid'),['A2','A1']);
 assert.deepEqual(ids('gear','support'),['S1']);
 assert.deepEqual(ids('gear','cards'),[]);
 assert.equal(search(index,'','all',2).total,6);
 assert.equal(search(index,'','all',2).hits.length,2);
 assert.equal(search(index,'','all',99).hits.length,6);
 assert.deepEqual(ids('not a real piece'),[]);
 assert.equal(category({kind:'card'}),'cards');
 assert.equal(category({kind:'fig',section:'Battle Gears'}),'support');
});
