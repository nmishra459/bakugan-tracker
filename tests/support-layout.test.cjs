const test=require('node:test');
const assert=require('node:assert/strict');
const layout=require('../dashboard/support-layout.js');
const data=require('../data/support.json').values.slice(1);
const groups=Object.entries(data.reduce((o,r)=>{(o[r[2]]||=[]).push({id:r[0],value:Number(r[7].replace(/[$,]/g,''))});return o},{})).map(([key,rs])=>({key,rs}));
test('support regions contain every piece and never overlap',()=>{
for(const width of [280,400,570,840,1200]){
const l=layout(groups,width);
assert.equal(l.tiles.reduce((n,t)=>n+t.nodes.length,0),data.length);
for(const t of l.tiles){
assert.ok(t.x>=0&&t.y>=0&&t.x+t.w<=l.width+.001&&t.y+t.h<=l.height+.001);
for(const n of t.nodes)assert.ok(n.x-n.r>=0&&n.x+n.r<=t.w+.001&&n.y-n.r>=0&&n.y+n.r<=t.h+.001);
for(let i=0;i<t.nodes.length;i++)for(let j=i+1;j<t.nodes.length;j++){
const a=t.nodes[i],b=t.nodes[j];assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=a.r+b.r-.001);}
}
for(let i=0;i<l.tiles.length;i++)for(let j=i+1;j<l.tiles.length;j++){
const a=l.tiles[i],b=l.tiles[j];assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);}
}
});
test('higher prices produce larger icons on a shared scale',()=>{
const l=layout([{key:'A',rs:[{id:'1',value:5},{id:'2',value:50}]},{key:'B',rs:[{id:'3',value:5}]}],840);
const ns=l.tiles.flatMap(t=>t.nodes);
const r=id=>ns.find(n=>n.row.id===id).r;
assert.equal(r('1'),r('3'));assert.ok(r('2')>r('1'));
});
