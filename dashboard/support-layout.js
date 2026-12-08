// Responsive shelf packing for Support category regions. All pieces share the same price-to-radius scale.
(function(root){
function layout(groups,width){
const W=Math.max(260,Math.floor(width)), gap=12, pad=12, header=34;
const weight=r=>Math.sqrt(Math.pow(Math.max(r.value||0,3),.85));
const ordered=groups.slice().sort((a,b)=>b.rs.length-a.rs.length||a.key.localeCompare(b.key));
const columns=W>=570?2:1, col=(W-gap*(columns-1))/columns;
const scale=Math.min(8,Math.max(4.2,col/46));
function tile(g,w){
const items=g.rs.slice().sort((a,b)=>weight(b)-weight(a)||String(a.id).localeCompare(String(b.id))).map(row=>({row,r:weight(row)*scale}));
const shelves=[];let shelf=null;
for(const n of items){
const d=2*n.r, space=7;
if(!shelf||shelf.width+space+d>w-2*pad){shelf={nodes:[],width:0,height:0};shelves.push(shelf);}
shelf.width+=(shelf.nodes.length?space:0)+d;shelf.height=Math.max(shelf.height,d);shelf.nodes.push(n);
}
let y=header+pad;
for(const sh of shelves){
let x=(w-sh.width)/2;
for(const n of sh.nodes){n.x=x+n.r;n.y=y+sh.height/2;x+=2*n.r+7;}
y+=sh.height+7;
}
return {key:g.key,w,h:Math.max(88,y+pad-7),nodes:items};
}
const heights=Array(columns).fill(0), tiles=[];
for(const g of ordered){
const i=heights.indexOf(Math.min(...heights)), t=tile(g,col);
t.x=i*(col+gap);t.y=heights[i];heights[i]+=t.h+gap;tiles.push(t);
}
return {width:W,height:Math.max(0,...heights)- (tiles.length?gap:0),tiles};
}
if(typeof module==='object'&&module.exports)module.exports=layout;else root.bkSupportLayout=layout;
})(typeof window==='object'?window:globalThis);
