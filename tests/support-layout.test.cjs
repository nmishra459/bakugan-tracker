const test=require('node:test');
const assert=require('node:assert/strict');
const layout=require('../web/dashboard/support-layout.js');
const data=require('../web/data/support.json').values.slice(1);
const groups=Object.entries(data.reduce((o,r)=>{(o[r[2]]||=[]).push({id:r[0],value:Number(r[6].replace(/[$,]/g,''))});return o},{})).map(([key,rs])=>({key,rs}));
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
const a=l.tiles[i],b=l.tiles[j];assert.ok(a.x+a.w<=b.x+.001||b.x+b.w<=a.x+.001||a.y+a.h<=b.y+.001||b.y+b.h<=a.y+.001);}
}
});
test('higher prices produce larger icons on a shared scale',()=>{
const l=layout([{key:'A',rs:[{id:'1',value:5},{id:'2',value:50}]},{key:'B',rs:[{id:'3',value:5}]}],840);
const ns=l.tiles.flatMap(t=>t.nodes);
const r=id=>ns.find(n=>n.row.id===id).r;
assert.equal(r('1'),r('3'));assert.ok(r('2')>r('1'));
});

test('large categories share a row and smaller categories fill the next row',()=>{
const l=layout(groups,840);
assert.equal(l.tiles[0].y,l.tiles[1].y);
assert.equal(l.tiles[2].y,l.tiles[3].y);
assert.equal(l.tiles[3].y,l.tiles[4].y);
assert.ok(l.tiles[4].w<l.tiles[0].w);
assert.ok(l.height<500);
});
test('very expensive pieces stay inside their regions',()=>{
const l=layout([{key:'Battle Gear',rs:[{id:'1',value:5000},{id:'2',value:5}]},{key:'Traps',rs:[{id:'3',value:5}]}],280);
for(const t of l.tiles)for(const n of t.nodes)assert.ok(n.x-n.r>=-.001&&n.x+n.r<=t.w+.001);
});
test('the real Support breakdown stays within 500px tall at 840px wide',()=>{
const rows=JSON.parse(require('fs').readFileSync(require('path').join(__dirname,'../web/data/support.json'),'utf8')).values.slice(1);
const groups=Object.entries(rows.reduce((o,r)=>{(o[r[2]]||=[]).push({id:r[0],value:Number(r[6].replace(/[$,]/g,''))||0});return o;},{})).map(([key,rs])=>({key,rs}));
const l=layout(groups,840);
assert.ok(l.height<=500,'height '+l.height);
assert.equal(l.tiles.reduce((n,t)=>n+t.nodes.length,0),rows.length);
});

test('Support layout can size the same original rows by a different metric',()=>{
 const rs=[{id:'a',value:50,bonus:50},{id:'b',value:5,bonus:250},{id:'c',value:5,bonus:null}];
 const gs=[{key:'A',rs}];
 const price=layout(gs,840).tiles[0].nodes,power=layout(gs,840,{metric:r=>r.bonus}).tiles[0].nodes;
 const rad=(ns,id)=>ns.find(n=>n.row.id===id).r;
 assert.ok(rad(price,'a')>rad(price,'b'));
 assert.ok(rad(power,'b')>rad(power,'a'));
 assert.ok(rad(power,'c')>0);
 assert.ok(power.every(n=>rs.includes(n.row)));
});
