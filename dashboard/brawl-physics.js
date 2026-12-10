// Fixed-step tabletop prototype. Units are multiples of the closed ball radius.
// Contact impulses use mass, restitution and penetration correction; no price-derived stats.
(function(root){
const DT=1/120,R=.68,G=9.81*.68/.017,TAU=Math.PI*2,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const body=(side,profile)=>({panels:Object.fromEntries((profile?.hinges||[]).filter(h=>h.movable).map(h=>[h.id,{q:0,v:0,inertia:h.inertia,travel:h.travel}])),x:side*4.7,z:0,y:R-.025,vx:0,vz:0,vy:0,roll:0,quat:[0,0,0,1],yaw:side<0?Math.PI/2:-Math.PI/2,omega:0,tipX:0,tipZ:0,tipVX:0,tipVZ:0,open:0,target:0,mass:profile?.mass||1,side,landed:false,anchored:false,anchorX:0,anchorZ:0,contact:false,profile:profile||null});
const create=(profiles=[])=>({bodies:[body(-1,profiles[0]),body(1,profiles[1])],time:0,hits:0,running:false});
const launch=(s,a=5.8,b=5.8,offset=0,aimA=0,aimB=0)=>{for(const [i,v,aim] of [[0,a,aimA],[1,b,aimB]]){const q=s.bodies[i],speed=clamp(v,2,10),angle=clamp(aim,-.5,.5);q.vx=-q.side*speed*Math.cos(angle);q.vz=speed*Math.sin(angle);q.z=-q.side*offset;q.yaw=Math.atan2(q.vx,q.vz);q.quat=rollBy([0,0,0,1],Math.cos(angle)*-q.side*.68*1.4,Math.sin(angle)*.68*1.4);}s.running=true;};
const radius=b=>R*(1+.23*b.open);
const support=(b,nx,nz)=>{
if(!b.profile||b.open<=0)return [nx*radius(b),nz*radius(b)];
const c=Math.cos(b.yaw),s=Math.sin(b.yaw),lx=c*nx-s*nz,lz=s*nx+c*nz;
const k=((Math.round(Math.atan2(lz,lx)*32/Math.PI)%64)+64)%64;
const p=b.profile.radial[k]||[lx*R,lz*R];
const x=lx*R*(1-b.open)+p[0]*b.open,z=lz*R*(1-b.open)+p[1]*b.open;
return [c*x+s*z,-s*x+c*z];
};
const cross=(x,z,nx,nz)=>x*nz-z*nx;
const inertia=b=>.4*b.mass*R*R*(1-b.open)+(b.profile?.yawInertia||.64*b.mass*R*R)*b.open;
// Compound surface-sphere contacts. The core remains a sphere; shell lobes are separate per panel.
const panelAmount=(b,id)=>b.panels?.[id]?.q??b.open;
const localPoint=(p,q)=>{if(!p.hinge)return p.closed.map((v,i)=>v*(1-q)+p.open[i]*q);const {a:A,b:B,flap}=p.hinge,sg=p.id%2?-1:1;let x=p.closed[0]/R-A[0],y=p.closed[1]/R-A[1],z=p.closed[2]/R*sg-A[2];const f=Math.hypot(B[0],B[1]);if(f>1e-4){const ax=B[0]/f,ay=B[1]/f,t=-flap*q*f,c=Math.cos(t),s=Math.sin(t),d=ax*x+ay*y;[x,y,z]=[x*c+ay*z*s+ax*d*(1-c),y*c-ax*z*s+ay*d*(1-c),z*c+(ax*y-ay*x)*s];}const c=Math.cos(A[3]*q),s=Math.sin(A[3]*q);return [(x*c-y*s+A[0]+B[2]*q)*R,(x*s+y*c+A[1]+B[3]*q)*R,(z+A[2])*R*sg];};
const orientation=b=>{const half=b.yaw/2,a=b.tipX/2,d=b.tipZ/2,cy=Math.cos(half),sy=Math.sin(half),cx=Math.cos(a),sx=Math.sin(a),cz=Math.cos(d),sz=Math.sin(d),target=[cy*sx*cz+sy*cx*sz,sy*cx*cz-cy*sx*sz,cy*cx*sz-sy*sx*cz,cy*cx*cz+sy*sx*sz],q=b.quat||[0,0,0,1],f=b.target?1:b.open,sign=q.reduce((sum,v,i)=>sum+v*target[i],0)<0?-1:1,mix=q.map((v,i)=>v*(1-f)+target[i]*sign*f),len=Math.hypot(...mix)||1,[x,y,z,w]=mix.map(v=>v/len);return [1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y)];};
const transform=(m,p)=>[m[0]*p[0]+m[3]*p[1]+m[6]*p[2],m[1]*p[0]+m[4]*p[1]+m[7]*p[2],m[2]*p[0]+m[5]*p[1]+m[8]*p[2]];
const spheres=b=>{const out=[{x:b.x,y:b.y,z:b.z,r:b.open>.05?.60:R,id:-1}];if(!b.profile?.lobes||b.open<.08)return out;const m=orientation(b);for(const p of b.profile.lobes){const q=panelAmount(b,p.id),[x,y,z]=transform(m,localPoint(p,q));out.push({x:b.x+x,y:b.y+y,z:b.z+z,r:p.r*Math.min(1,Math.max(0,q)),id:p.id});}return out;};
const panelContact=(a,b)=>{let best=null;const sa=spheres(a),sb=spheres(b);for(const A of sa)for(const B of sb){const dx=B.x-A.x,dz=B.z-A.z,dy=B.y-A.y,r=A.r+B.r,d2=dx*dx+dy*dy+dz*dz;if(d2>=r*r)continue;const d=Math.sqrt(d2),h=Math.hypot(dx,dz);if(h<1e-6)continue;const pen=(r-d)*h/Math.max(d,1e-6);if(best&&best.pen>=pen)continue;const nx=dx/h,nz=dz/h;best={nx,nz,pen,pa:[A.x-a.x+nx*A.r,A.z-a.z+nz*A.r],pb:[B.x-b.x-nx*B.r,B.z-b.z-nz*B.r],height:(A.y+B.y)/2,ids:[A.id,B.id]};}return best;};
// Apply the contact impulse along a panel's opening path. The signed generalized impulse
// is negative when a contact pushes against opening and positive when it assists opening.
const kickPanel=(b,id,fx,fz)=>{const h=b.panels?.[id];if(!h)return;const lobes=b.profile?.lobes?.filter(p=>p.id===id)||[];if(!lobes.length)return;const c=Math.cos(b.yaw),s=Math.sin(b.yaw);let dx=0,dz=0;for(const p of lobes){const lo=localPoint(p,h.q-.005),hi=localPoint(p,h.q+.005),x=(hi[0]-lo[0])*100,z=(hi[2]-lo[2])*100;dx+=c*x+s*z;dz+=-s*x+c*z;}dx/=lobes.length;dz/=lobes.length;const impulse=(fx*dx+fz*dz)/Math.max(.035,h.inertia);h.v=clamp(h.v+impulse,-22,22);};
// Only constrain additional overlap beyond the intended synchronized opening path.
// Sample spheres approximate surfaces, so pre-existing overlap in the design is allowed.
const constrainPanels=b=>{
if(!b.target||!b.profile?.lobes||Object.keys(b.panels).length<2)return 0;
const lobes=b.profile.lobes,items=lobes.map(p=>({p,at:localPoint(p,panelAmount(b,p.id)),ref:localPoint(p,b.open)}));let count=0;
for(let i=0;i<items.length;i++)for(let j=i+1;j<items.length;j++){
const a=items[i],c=items[j],ha=b.panels[a.p.id],hb=b.panels[c.p.id];
if(a.p.id===c.p.id||!ha||!hb||Math.abs(ha.q-hb.q)<.025)continue;
const r=a.p.r+c.p.r,dist=Math.hypot(...a.at.map((v,k)=>v-c.at[k])),ref=Math.hypot(...a.ref.map((v,k)=>v-c.ref[k]));
const excess=Math.min(r,ref)-dist-.025;if(excess<=0)continue;
const wa=1/ha.inertia,wb=1/hb.inertia,delta=clamp((hb.q-ha.q)*.18,-.045,.045);
ha.q=clamp(ha.q+delta*wa/(wa+wb),0,1.12);hb.q=clamp(hb.q-delta*wb/(wa+wb),0,1.12);
const relative=hb.v-ha.v;ha.v+=relative*.2*wa/(wa+wb);hb.v-=relative*.2*wb/(wa+wb);count++;
}return count;};
const advancePanels=(b,dt)=>{for(const h of Object.values(b.panels||{})){const target=b.target?1:0,k=clamp(15/h.inertia,95,340),damping=2*Math.sqrt(k)*.66;h.v+=(k*(target-h.q)-damping*h.v)*dt;h.q+=h.v*dt;if(h.q<0){h.q=0;h.v=Math.max(0,h.v)*.25;}if(h.q>1.12){h.q=1.12;h.v=Math.min(0,h.v)*.25;}if(Math.abs(target-h.q)<.001&&Math.abs(h.v)<.015){h.q=target;h.v=0;}}};
const collide=(a,b)=>{
const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);if(d>3.2){a.contact=b.contact=false;return false;}
let nx=d>1e-8?dx/d:1,nz=d>1e-8?dz/d:0,pa=support(a,nx,nz),pb=support(b,-nx,-nz),pen=(pa[0]-pb[0])*nx+(pa[1]-pb[1])*nz-d,height=(a.y+b.y)/2,ids=[-1,-1];
if((a.open>.08&&a.profile?.lobes)||(b.open>.08&&b.profile?.lobes)){const hit=panelContact(a,b);if(!hit){a.contact=b.contact=false;return false;}({nx,nz,pa,pb,pen,height}=hit);ids=hit.ids;a.lastPanel=ids[0];b.lastPanel=ids[1];}
if(pen<=0){a.contact=b.contact=false;return false;}
const approach=Math.max(0,-((b.vx-a.vx)*nx+(b.vz-a.vz)*nz));
// Estimate the impulse against the fixed base, including the contact's height.
const incoming=a.anchored?b.mass:b.anchored?a.mass:Math.min(a.mass,b.mass),load=1.42*approach*incoming;
for(const q of [a,b])if(q.anchored&&load*(1+Math.max(0,height-q.y)/R)>9){q.anchored=false;q.detached=true;}
const ia=a.anchored?0:1/a.mass,ib=b.anchored?0:1/b.mass,sum=ia+ib,ra=cross(pa[0],pa[1],nx,nz),rb=cross(pb[0],pb[1],nx,nz),Ia=inertia(a),Ib=inertia(b),aa=a.anchored?0:1/Ia,ab=b.anchored?0:1/Ib;
if(sum===0){const first=!a.contact||!b.contact;a.contact=b.contact=true;kickPanel(a,ids[0],-nx*pen*2,-nz*pen*2);kickPanel(b,ids[1],nx*pen*2,nz*pen*2);return first;}
a.x-=nx*pen*ia/sum;a.z-=nz*pen*ia/sum;b.x+=nx*pen*ib/sum;b.z+=nz*pen*ib/sum;
const v=(b.vx-a.vx)*nx+(b.vz-a.vz)*nz-b.omega*rb+a.omega*ra;
if(v>=0)return false;
const j=-(1+.42)*v/(sum+ra*ra*aa+rb*rb*ab);
a.vx-=j*nx*ia;a.vz-=j*nz*ia;b.vx+=j*nx*ib;b.vz+=j*nz*ib;
if(!a.anchored)a.omega+=j*ra/Ia;if(!b.anchored)b.omega-=j*rb/Ib;
// Coulomb-limited tangential impulse, using the same contact lever arms and inertia.
const tx=-nz,tz=nx,ta=cross(pa[0],pa[1],tx,tz),tb=cross(pb[0],pb[1],tx,tz);
const slip=(b.vx-a.vx)*tx+(b.vz-a.vz)*tz-b.omega*tb+a.omega*ta;
const jt=clamp(-slip/(sum+ta*ta*aa+tb*tb*ab),-.28*j,.28*j);
a.vx-=jt*tx*ia;a.vz-=jt*tz*ia;b.vx+=jt*tx*ib;b.vz+=jt*tz*ib;
if(!a.anchored)a.omega+=jt*ta/Ia;if(!b.anchored)b.omega-=jt*tb/Ib;
kickPanel(a,ids[0],-j*nx-jt*tx,-j*nz-jt*tz);kickPanel(b,ids[1],j*nx+jt*tx,j*nz+jt*tz);
for(const [q,dir] of [[a,-1],[b,1]])if(q.open>.15&&!q.anchored){const lever=clamp(height-q.y+.25,.05,.8),kick=dir*j*lever/inertia(q)*.65;q.tipVX+=nz*kick;q.tipVZ-=nx*kick;}
return true;
};
// Integrate a world-space rolling axis from displacement, then blend toward upright on opening.
const rollBy=(q,dx,dz)=>{const len=Math.hypot(dx,dz);if(len<1e-9)return q;const a=len/R/2,s=Math.sin(a),x=dz/len*s,z=-dx/len*s,w=Math.cos(a),[i,j,k,l]=q;return [w*i+x*l-z*j,w*j+z*i-x*k,w*k+z*l+x*j,w*l-x*i-z*k];};
const snapshot=s=>({time:s.time,hits:s.hits,bodies:s.bodies.map(({profile,...b})=>({...b,quat:[...b.quat],panels:Object.fromEntries(Object.entries(b.panels||{}).map(([id,h])=>[id,{...h}]))}))});
const trajectory=(profiles,params)=>{const sim=create(profiles);launch(sim,...params);const paths=[[],[]];for(let i=0;i<240&&sim.running;i++){if(i%8===0)sim.bodies.forEach((b,j)=>paths[j].push([b.x,b.z]));step(sim);}return paths;};
// Table units map a 34 mm toy diameter to 1.36 units. Vertical acceleration
// therefore uses the same spatial conversion, rather than mixing meters with toy units.
const resistance=(b,dt,rate)=>{const speed=Math.hypot(b.vx,b.vz);if(speed<1e-9)return;const f=Math.max(0,1-rate*dt/speed);b.vx*=f;b.vz*=f;};
// The magnet is on the local south pole, not the center of the sphere.
const baseContact=b=>{const [x,y,z,w]=b.quat;return 1-2*(x*x+z*z)>=.92;};
const latch=b=>{b.target=1;b.landed=true;b.anchored=true;b.anchorX=b.x;b.anchorZ=b.z;b.anchorY=.038+R;b.tipX=b.tipZ=b.tipVX=b.tipVZ=0;b.vx=b.vz=b.vy=b.omega=0;};
const step=(s,dt=DT)=>{
if(!s.running)return;s.time+=dt;
for(const b of s.bodies){
const oldX=b.x,oldZ=b.z;
if(b.anchored){b.x=b.anchorX;b.z=b.anchorZ;b.vx=b.vz=b.omega=0;}else{b.x+=b.vx*dt;b.z+=b.vz*dt;}
const card=Math.abs(b.x)<=2.55&&Math.abs(b.z)<1.48;
if(!b.target){b.quat=rollBy(b.quat,b.x-oldX,b.z-oldZ);if(card&&baseContact(b))latch(b);}
if(!b.anchored)resistance(b,dt,b.target?5.0:.34);
b.roll+=Math.hypot(b.x-oldX,b.z-oldZ)/R;
b.yaw+=b.omega*dt;b.omega*=Math.exp(-(b.target?2.2:.6)*dt);
b.open=Math.min(1,b.open+(b.target?dt*12:0));advancePanels(b,dt);constrainPanels(b);b.vy-=G*dt;b.y+=b.vy*dt;
// Damped tipping with restoring torque; stronger impacts can knock a piece onto its side.
const tilt=Math.hypot(b.tipX,b.tipZ),onCard=Math.abs(b.x)<=2.55&&Math.abs(b.z)<1.48;
const stiffness=onCard?65:35,restore=tilt>1.15?.18:1;
b.tipVX+=(-stiffness*restore*Math.sin(b.tipX)-9*b.tipVX)*dt;b.tipVZ+=(-stiffness*restore*Math.sin(b.tipZ)-9*b.tipVZ)*dt;
b.tipX=clamp(b.tipX+b.tipVX*dt,-1.55,1.55);b.tipZ=clamp(b.tipZ+b.tipVZ*dt,-1.55,1.55);
b.onCard=onCard;b.tipped=Math.hypot(b.tipX,b.tipZ)>.85;
const table=onCard?.038:-.025;let ground=table+R*(1-b.open)+(b.profile?.ground||R+.12)*b.open;
if(b.profile?.lobes&&b.open>.08){const lowest=Math.min(...spheres(b).map(p=>p.y-b.y-p.r));ground=table-lowest;}
if(b.anchored){b.y=b.anchorY;b.vy=0;}else if(b.y<ground){b.y=ground;b.vy=0;}
for(const [p,v,lim] of [['x','vx',5.8],['z','vz',2.9]])if(Math.abs(b[p])>lim){b[p]=Math.sign(b[p])*lim;b[v]*=-.45;}
}
if(collide(...s.bodies))s.hits++;
if(s.time>8||s.time>2&&s.bodies.every(b=>Math.hypot(b.vx,b.vz)<.09&&Math.abs(b.omega)<.1&&Math.hypot(b.tipVX,b.tipVZ)<.1&&Object.values(b.panels).every(h=>Math.abs(h.v)<.08&&Math.abs(h.q-b.target)<.01)))s.running=false;
};
const api={create,launch,step,collide,radius,support,localPoint,orientation,transform,spheres,panelContact,kickPanel,advancePanels,constrainPanels,resistance,baseContact,latch,rollBy,snapshot,trajectory,DT};if(typeof module!=='undefined'&&module.exports)module.exports=api;root.bkBrawlPhysics=api;
if(typeof document==='undefined')return;
const d=root.dash, state=root.bkBrawl, make=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el;};
d.draw('brawl',{
mount(el){const ac=new AbortController(),sec=el.closest('section'),st={ac,raf:0,version:0,renderer:null,sim:create(),orbit:0,key:''};const pick=()=>{const data=d.data('all');if(data.status!=='ok')return;const pool=data.data.filter(r=>r.bakugan&&r.group);if(pool.length<2)return;const i=Math.floor(Math.random()*pool.length),j=(i+1+Math.floor(Math.random()*(pool.length-1)))%pool.length;state.a=pool[i].id;state.b=pool[j].id;d.draw('brawl');};st.pick=pick;const details=sec.querySelector('details');details?.addEventListener('toggle',()=>{if(details.open)d.draw('brawl');else{st.version++;cancelAnimationFrame(st.raf);st.resize?.disconnect();st.renderer?.dispose();st.renderer=null;st.start=null;st.loading=false;st.key='';el.replaceChildren();}},{signal:ac.signal});
sec.querySelectorAll('[data-brawl]').forEach(btn=>btn.addEventListener('click',()=>{if(btn.dataset.brawl==='random')pick();else st.start?.();},{signal:ac.signal}));return st;},
update(el,st){if(!el.closest('details')?.open)return;const data=d.data('all');if(data.status!=='ok')return;const pool=data.data.filter(r=>r.bakugan&&r.group);if(pool.length<2)return;const rows=[pool.find(r=>r.id===state.a)||pool[0],pool.find(r=>r.id===state.b)||pool[1]];if(rows[0]===rows[1])rows[1]=pool.find(r=>r!==rows[0]);state.a=rows[0].id;state.b=rows[1].id;const key=rows.map(r=>r.id).join('|');if(key===st.key&&st.renderer)return;if(key===st.key&&st.loading)return;st.loading=true;st.key=key;const version=++st.version;cancelAnimationFrame(st.raf);st.resize?.disconnect();st.renderer?.dispose();st.renderer=null;st.start=null;st.sim=create();el.className='bk-physics-arena';el.replaceChildren();
const header=make('div','bk-brawl-selects');const selects=rows.map((r,i)=>{const label=make('label',null,i?'Opponent':'Bakugan'),select=make('select');for(const row of pool){const opt=make('option',null,[row.group,row.bakugan,row.finish].filter(Boolean).join(' · '));opt.value=row.id;select.append(opt);}select.value=r.id;select.addEventListener('change',()=>{state[i?'b':'a']=select.value;d.draw('brawl');});label.append(select);header.append(label);return select;});const canvas=make('canvas','bk-brawl-canvas');canvas.setAttribute('aria-label','3D tabletop brawl arena');const status=make('div','bk-brawl-status','Preparing models…');status.setAttribute('role','status');const controls=make('div','bk-brawl-controls');const speeds=[0,1].map(i=>{const label=make('label',null,i?'Right launch':'Left launch'),input=make('input');input.type='range';input.min=2;input.max=10;input.step=.2;input.value=i?5.4:6.2;label.append(input);controls.append(label);return input;});const aims=[0,1].map(i=>{const label=make('label',null,i?'Right aim':'Left aim'),input=make('input');input.type='range';input.min=-28;input.max=28;input.step=1;input.value=0;label.append(input);controls.append(label);return input;});const slow=make('input');slow.type='checkbox';const sl=make('label','bk-brawl-slow','Slow motion');sl.append(slow);controls.append(sl);const debug=make('input');debug.type='checkbox';const dl=make('label','bk-brawl-slow','Colliders');dl.append(debug);controls.append(dl);const orbit=make('input');orbit.type='range';orbit.min=-1.2;orbit.max=1.2;orbit.step=.02;orbit.value=0;const ol=make('label',null,'Camera');ol.append(orbit);controls.append(ol);const replay=make('div','bk-brawl-replay'),replayBtn=make('button','bk-btn ghost','Replay'),pause=make('button','bk-btn ghost','Pause'),scrub=make('input'),clock=make('span',null,'0.00 s');replayBtn.type=pause.type='button';replayBtn.disabled=pause.disabled=true;scrub.type='range';scrub.min=0;scrub.max=0;scrub.value=0;scrub.disabled=true;scrub.setAttribute('aria-label','Replay timeline');replay.append(replayBtn,pause,scrub,clock);el.append(header,canvas,controls,replay,status);
root.bkArena3d(canvas,rows).then(renderer=>{if(version!==st.version||!el.isConnected){renderer.dispose();return;}st.loading=false;st.renderer=renderer;st.sim=create(renderer.profiles);
const params=()=>[+speeds[0].value,+speeds[1].value,0,+aims[0].value*Math.PI/180,+aims[1].value*Math.PI/180];
let last=0,acc=0,record=[],mode='ready',cursor=0,paused=false,paths=trajectory(renderer.profiles,params());
const render=()=>{const bodies=mode==='replay'&&record.length?record[Math.min(record.length-1,Math.floor(cursor))].bodies:st.sim.bodies;const colliders=debug.checked?bodies.map((b,i)=>spheres({...b,profile:renderer.profiles[i]})):null;renderer.draw(bodies,st.orbit,mode==='ready'?paths:null,colliders);};debug.addEventListener('change',render);
const schedule=()=>{cancelAnimationFrame(st.raf);last=0;st.raf=requestAnimationFrame(frame);};
const updateClock=()=>{const v=mode==='replay'?record[Math.floor(cursor)]?.time||0:st.sim.time;clock.textContent=v.toFixed(2)+' s';};
const frame=t=>{if(version!==st.version||!el.isConnected||paused)return;const dt=last?Math.min(.25,(t-last)/1000)*(slow.checked?.25:1):0;last=t;
if(mode==='live'){acc+=dt;while(acc>=DT&&st.sim.running){step(st.sim);acc-=DT;record.push(snapshot(st.sim));}scrub.max=String(record.length-1);scrub.value=scrub.max;status.textContent=st.sim.running?(st.sim.hits?'Contacts: '+st.sim.hits:'Rolling…'):'Settled · '+st.sim.hits+' contacts · '+st.sim.bodies.filter(b=>b.landed&&b.onCard&&!b.tipped).length+'/2 upright on cards';if(!st.sim.running){replayBtn.disabled=false;pause.disabled=true;scrub.disabled=false;}}
else if(mode==='replay'){cursor=Math.min(record.length-1,cursor+dt/DT);scrub.value=String(Math.floor(cursor));status.textContent='Replay · '+record[Math.floor(cursor)].hits+' contacts';if(cursor>=record.length-1)pause.disabled=true;}
render();updateClock();if(mode==='live'&&st.sim.running||mode==='replay'&&cursor<record.length-1)st.raf=requestAnimationFrame(frame);};
st.start=()=>{cancelAnimationFrame(st.raf);st.sim=create(renderer.profiles);launch(st.sim,...params());record=[snapshot(st.sim)];mode='live';paused=false;acc=0;replayBtn.disabled=scrub.disabled=true;pause.disabled=false;pause.textContent='Pause';schedule();};
replayBtn.addEventListener('click',()=>{if(!record.length)return;mode='replay';cursor=0;paused=false;pause.disabled=false;pause.textContent='Pause';schedule();});
pause.addEventListener('click',()=>{paused=!paused;pause.textContent=paused?'Resume':'Pause';if(paused)cancelAnimationFrame(st.raf);else schedule();});
scrub.addEventListener('input',()=>{if(!record.length)return;cancelAnimationFrame(st.raf);mode='replay';cursor=+scrub.value;paused=true;pause.disabled=false;pause.textContent='Resume';render();updateClock();status.textContent='Replay · '+record[Math.floor(cursor)].hits+' contacts';});
orbit.addEventListener('input',()=>{st.orbit=+orbit.value;render();});
let previewPending=false;const aimPreview=()=>{if(mode!=='ready'||previewPending)return;previewPending=true;requestAnimationFrame(()=>{previewPending=false;if(version!==st.version||mode!=='ready'||!el.isConnected)return;paths=trajectory(renderer.profiles,params());render();});};
[...speeds,...aims].forEach(input=>input.addEventListener('input',()=>{if(mode!=='ready'&&!st.sim.running){cancelAnimationFrame(st.raf);mode='ready';paused=false;st.sim=create(renderer.profiles);pause.disabled=true;status.textContent='Ready';}aimPreview();}));
// Drag a launch vector from either ball on the tabletop. Sliders remain keyboard-accessible.
let drag=null;
canvas.addEventListener('pointerdown',e=>{if(mode!=='ready'||!renderer.pickGround)return;const p=renderer.pickGround(e.clientX,e.clientY);if(!p)return;const i=p[0]<0?0:1;if(Math.abs(p[0]-st.sim.bodies[i].x)>1.5||Math.abs(p[1])>1.5)return;drag={i,id:e.pointerId};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const p=renderer.pickGround(e.clientX,e.clientY);if(!p)return;const i=drag.i,b=st.sim.bodies[i],dx=(p[0]-b.x)*-b.side,dz=p[1]-b.z;if(dx<.1)return;aims[i].value=String(clamp(Math.atan2(dz,dx)*180/Math.PI,-28,28));speeds[i].value=String(clamp(Math.hypot(dx,dz)*2,2,10));aimPreview();});
const release=e=>{if(drag?.id===e.pointerId)drag=null;};canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
render();status.textContent='Ready';
st.resize?.disconnect();st.resize=new ResizeObserver(render);st.resize.observe(canvas);}).catch(e=>{if(version===st.version){st.loading=false;st.key='';status.textContent='3D arena unavailable: '+e.message;}});},
unmount(el,st){if(!st)return;st.version++;cancelAnimationFrame(st.raf);st.ac.abort();st.resize?.disconnect();st.renderer?.dispose();}
});
})(typeof window==='undefined'?globalThis:window);
