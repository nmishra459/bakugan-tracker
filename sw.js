importScripts('offline-assets.js');
const prefix='bk-pwa:'+self.registration.scope+':';
const shell=prefix+'shell:'+BK_OFFLINE.version, photos=prefix+'photos';
const absolute=p=>new URL(p,self.registration.scope).href;
const assets=new Set(BK_OFFLINE.assets.map(absolute));
const isPhoto=p=>/^data\/photos\/[0-9a-f]{32}\.webp$/.test(p);
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shell);
 // A new worker may have identical shell assets. Never delete a live cache on a failed reinstall.
 const existing=await c.keys();
 if(existing.length===assets.size)return;
 try{await c.addAll(BK_OFFLINE.assets.map(p=>new Request(absolute(p),{cache:'reload'})));}
 catch(err){await caches.delete(shell);throw err;}
 // Wait for existing clients to close instead of mixing application versions.
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix+'shell:')&&k!==shell)await caches.delete(k);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url),key=u.origin+u.pathname;
 if(!key.startsWith(self.registration.scope))return;
 const p=key.slice(self.registration.scope.length);
 if(e.request.mode==='navigate'&&(p===''||p==='index.html')){
  e.respondWith((async()=>await (await caches.open(shell)).match(absolute('index.html'))||fetch(e.request))());return;
 }
 if(assets.has(key)){
  e.respondWith((async()=>await (await caches.open(shell)).match(key)||fetch(e.request))());return;
 }
 if(isPhoto(p))e.respondWith((async()=>{
  const c=await caches.open(photos),hit=await c.match(key);if(hit)return hit;
  const r=await fetch(e.request);
  if(r.ok&&/^image\//i.test(r.headers.get('content-type')||''))try{await c.put(key,r.clone());}catch(_){}
  return r;
 })());
});
const paths=async()=>{
 const r=await (await caches.open(shell)).match(absolute('data/wishlist.json'));
 if(!r)throw Error('Wishlist snapshot unavailable');
 const d=await r.json();
 return [...new Set((d.values||[]).slice(1).map(row=>String(row[5]||'')).filter(u=>/^\/_blob\/[0-9a-f]{32}$/.test(u)).map(u=>absolute('data/photos/'+u.slice(7)+'.webp')))];
};
const status=async()=>{
 const list=await paths(),c=await caches.open(photos);let saved=0,bytes=0;
 for(const p of list){const r=await c.match(p);if(r){saved++;bytes+=(await r.blob()).size;}}
 return {ready:true,version:BK_OFFLINE.version,total:list.length,saved,bytes};
};
let operation=false;
self.addEventListener('message',e=>{
 const port=e.ports[0],type=e.data?.type;
 if(!port||!['status','download','clear'].includes(type))return;
 e.waitUntil((async()=>{
  try{
   if(type==='status'){port.postMessage({done:true,...await status()});return;}
   if(operation)throw Error('A photo operation is already running.');
   operation=true;
   try{
    if(type==='clear')await caches.delete(photos);
    else{
     const list=await paths(),c=await caches.open(photos);
     let cursor=0,completed=0,failed=0;
     await Promise.all(Array.from({length:4},async()=>{
      while(cursor<list.length){
       const p=list[cursor++];
       try{if(!await c.match(p)){const r=await fetch(p);if(!r.ok||!/^image\//i.test(r.headers.get('content-type')||''))throw Error('Photo unavailable');await c.put(p,r);}}catch(_){failed++;}
       port.postMessage({progress:true,completed:++completed,total:list.length,failed});
      }
     }));
     if(failed)port.postMessage({warning:failed+' photos could not be saved. Retry when connected.'});
    }
    port.postMessage({done:true,...await status()});
   }finally{operation=false;}
  }catch(err){port.postMessage({done:true,error:err.message||String(err)});}
 })());
});
