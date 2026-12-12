const test=require('node:test');const assert=require('node:assert/strict');const M=require('../web/dashboard/power-views.js');
test('G-Power tier boundaries and missing markings',()=>{
 for(const [v,k] of [['0','F'],['199','F'],['200','D'],['400','C'],['600','B'],['800','A'],['1000','S'],['500/1000','S'],['820+100','U'],['650+100/200','U'],['unmarked','U'],['','U']])assert.equal(M.tier({gPowerText:v}),k,v);
 assert.equal(M.median([{gPowerText:'600'},{gPowerText:'800'},{gPowerText:'unreadable'}]),700);
 assert.deepEqual(M.counts([{gPowerText:'0'},{gPowerText:'unmarked'},{gPowerText:'820+100'}]),{recorded:2,provisional:0,comparable:1,missing:1});
 M.set('inventory','power');assert.equal(M.get('inventory'),'power');assert.equal(M.get('showcase'),'value');
});

test('metric binding never writes defaults on mount, including after backup restore',()=>{
 const oldDoc=global.document,oldStore=global.localStorage;
 const stored=new Map([['bk-theme','light']]),writes=[];
 const buttons=['value','power'].map(metric=>({dataset:{metric},setAttribute(k,v){this[k]=v;},addEventListener(k,fn){this.click=fn;}}));
 try {
 global.document={querySelector:()=>({querySelectorAll:()=>buttons})};
 global.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>{writes.push([k,v]);stored.set(k,v);}};
 let changed=0;M.bind('inventory',()=>changed++);
 assert.equal(M.get('inventory'),'value');assert.deepEqual(writes,[]);
 buttons[1].click();assert.equal(M.get('inventory'),'power');assert.deepEqual(writes,[['bk-inventory-metric','power']]);assert.equal(changed,1);
 writes.length=0;M.bind('inventory',()=>{});assert.equal(M.get('inventory'),'power');assert.deepEqual(writes,[]);
 stored.delete('bk-inventory-metric');stored.set('bk-pview','power');M.bind('inventory',()=>{});assert.equal(M.get('inventory'),'power');assert.deepEqual(writes,[]);
 }finally{global.document=oldDoc;global.localStorage=oldStore;M.set('inventory','value');}
});

test('Support bonus tiers use their own scale and separate Traps from missing markings',()=>{
 for(const [v,k] of [['0','F'],['49','F'],['50','D'],['100','C'],['150','B'],['200','A'],['250','S'],['','U'],['80+20','U']]){
  assert.equal(M.supportTier({type:'Battle Gear',gPowerText:v}),k,v);
 }
 assert.equal(M.supportTier({type:'Trap'}),'N');
 assert.equal(M.supportTier({type:'Battle Gear',name:'JetKor',accent:'Copper'}),'D');
});
