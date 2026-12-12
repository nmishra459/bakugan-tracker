// Rectangular category regions with collision-aware, price-proportional circle packing.
(function(root){
// opts.fill: how much of the canvas the pieces may cover (a single shelf, as in All, can take more), default .04.
// opts.box: the widest a shelf can be when sizing its biggest piece (default 260px).
const COS=[],SIN=[];for(let j=0;j<48;j++){const a=j*Math.PI/24;COS.push(Math.cos(a));SIN.push(Math.sin(a));}
function layout(groups,width,opts){
const fill=(opts&&opts.fill)||.04, grow=Math.sqrt(fill/.04);
const W=Math.max(260,Math.floor(width)), gap=12, pad=12, header=34, space=7;
const metric=opts?.metric||((r)=>r.value);
const weight=r=>Math.sqrt(Math.pow(Math.max(metric(r)||0,3),.85));
const ordered=groups.filter(g=>g.rs.length).slice().sort((a,b)=>b.rs.length-a.rs.length||a.key.localeCompare(b.key));
if(!ordered.length)return {width:W,height:0,tiles:[]};
// Limit the aggregate icon footprint to a fraction of the available canvas.
// A shared scale preserves relative prices and prevents repricing from bloating the layout.
const footprint=ordered.reduce((sum,g)=>sum+g.rs.reduce((a,r)=>a+weight(r)**2,0),0);
const scale=Math.min(8*grow,Math.max(4.2,W/100)*grow,Math.sqrt(W*W*fill/footprint), (Math.min(W,(opts&&opts.box)||260)-2*pad)/(2*Math.max(...ordered.flatMap(g=>g.rs.map(weight)))));
function tile(g,w){
const items=g.rs.slice().sort((a,b)=>weight(b)-weight(a)||String(a.id).localeCompare(String(b.id))).map(row=>({row,r:weight(row)*scale}));
const placed=[];
// Placed pieces are bucketed on a grid one collision-reach wide, so each test looks at the 3×3 cells around it only.
const cell=2*items[0].r+space, grid=new Map(), key=(i,j)=>i*65536+j;
const hits=(x,y,r)=>{const ci=Math.floor(x/cell),cj=Math.floor(y/cell);for(let i=ci-1;i<=ci+1;i++)for(let j=cj-1;j<=cj+1;j++){const b=grid.get(key(i,j));if(b)for(const p of b){const dx=x-p.x,dy=y-p.y,m=r+p.r+space-1e-6;if(dx*dx+dy*dy<m*m)return true;}}return false;};
const target=Math.max(2*items[0].r,Math.sqrt(items.reduce((a,n)=>a+Math.PI*(n.r+space/2)**2,0)/.72)*.9);
for(const n of items){
const minX=pad+n.r,maxX=w-pad-n.r,minY=header+pad+n.r;
const bottom=placed.reduce((a,p)=>Math.max(a,p.y+p.r),header+pad);
let best=null;const cy0=header+pad+target*.45;
const offer=(x,y)=>{
if(x<minX-1e-6||x>maxX+1e-6||y<minY-1e-6)return;
const extent=Math.max(bottom,y+n.r);
const sx=(x-w/2)*.72,sy=(y-cy0)*.8,score=extent*1.5+Math.sqrt(sx*sx+sy*sy);
// The cheap score goes first: a spot that cannot beat the best so far needs no collision test.
if(best&&!(score<best.score))return;
if(hits(x,y,n.r))return;
best={x,y,score};
};
if(!placed.length)offer(w/2,minY);
else{
for(const p of placed){
const d=p.r+n.r+space;
for(let j=0;j<48;j++)offer(p.x+COS[j]*d,p.y+SIN[j]*d);
for(const x of [minX,maxX,w/2]){const dx=x-p.x;if(Math.abs(dx)<=d){const dy=Math.sqrt(Math.max(0,d*d-dx*dx));offer(x,p.y+dy);offer(x,p.y-dy);}}
}
for(let x=minX;x<=maxX+.001;x+=Math.max(3,n.r*.35)){offer(x,minY);offer(x,bottom+space+n.r);}
offer(w/2,bottom+space+n.r);
}
if(!best)throw Error('Support tile too narrow');
n.x=best.x;n.y=best.y;placed.push(n);{const k=key(Math.floor(n.x/cell),Math.floor(n.y/cell));const b=grid.get(k);if(b)b.push(n);else grid.set(k,[n]);}
}
const left=Math.min(...items.map(n=>n.x-n.r)),right=Math.max(...items.map(n=>n.x+n.r)),bottom=Math.max(...items.map(n=>n.y+n.r));
const dx=w/2-(left+right)/2;
items.forEach(n=>n.x+=dx);
return {key:g.key,w,h:Math.max(88,bottom+pad),nodes:items};
}
// Large categories share the first row. Small categories share subsequent rows, spread evenly (four become 2 + 2),
// with widths proportional to the number and footprint of their pieces.
const rows=[];
if(W>=570&&ordered.length>1){rows.push(ordered.slice(0,2));const rest=ordered.slice(2),k=Math.ceil(rest.length/3);for(let i=0,at=0;i<k;i++){const c=Math.floor(rest.length/k)+(i<rest.length%k?1:0);rows.push(rest.slice(at,at+c));at+=c;}}
else if(W>=360){let row=[];for(const g of ordered){if(g.rs.length>=10){if(row.length){rows.push(row);row=[];}rows.push([g]);}else{row.push(g);if(row.length===2){rows.push(row);row=[];}}}if(row.length)rows.push(row);}
else ordered.forEach(g=>rows.push([g]));
let y=0;const tiles=[];
for(const row of rows){
const available=W-gap*(row.length-1);
const mins=row.map(g=>Math.max(126,2*Math.max(...g.rs.map(weight))*scale+2*pad, (g.name||g.key).length*7+60));
const minSum=mins.reduce((a,b)=>a+b,0);
if(minSum>available&&row.length>1){for(const g of row){const t=tile(g,W);t.x=0;t.y=y;tiles.push(t);y+=t.h+gap;}continue;}
const weights=row.map(g=>Math.sqrt(g.rs.reduce((a,r)=>a+(weight(r)*scale+space/2)**2,0)));
const sum=weights.reduce((a,b)=>a+b,0);
let x=0;
const line=row.map((g,i)=>{const w=row.length===1?available:mins[i]+(available-minSum)*weights[i]/sum;const t=tile(g,w);t.x=x;t.y=y;x+=w+gap;return t;});
const height=Math.max(...line.map(t=>t.h));
for(const t of line){const dy=(height-t.h)/2;t.nodes.forEach(n=>n.y+=dy);t.h=height;tiles.push(t);}
y+=height+gap;
}
return {width:W,height:y-gap,tiles};
}
if(typeof module==='object'&&module.exports)module.exports=layout;else root.bkSupportLayout=layout;
})(typeof window==='object'?window:globalThis);
