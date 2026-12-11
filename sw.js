importScripts('offline-assets.js');
const prefix='bk-pwa:'+self.registration.scope+':';
const shell=prefix+'shell:'+BK_OFFLINE.version, photos=prefix+'photos';
const absolute=p=>new URL(p,self.registration.scope).href;
const isPhoto=p=>/^data\/photos\/[0-9a-f]{32}\.webp$/.test(p);
// The site is served as-is (GitHub Pages has no build step), so the asset list may lag the files. Precaching is
// best effort, and app files are fetched network-first: online visits always get the current version and
// refresh the cache, and offline visits get the last copy seen.
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const c=await caches.open(shell);
 await Promise.allSettled(BK_OFFLINE.assets.map(p=>c.add(new Request(absolute(p),{cache:'reload'}))));
 await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith(prefix+'shell:')&&k!==shell)await caches.delete(k);
 await self.clients.claim();
})()));
const fresh=async(request,key)=>{
 const c=await caches.open(shell);
 try{
  const r=await fetch(request,{cache:'no-cache'});
  if(r.ok&&r.type==='basic')try{await c.put(key,r.clone());}catch(_){}
  return r;
 }catch(err){
  const hit=await c.match(key);if(hit)return hit;throw err;
 }
};
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const u=new URL(e.request.url),key=u.origin+u.pathname;
 if(!key.startsWith(self.registration.scope))return;
 const p=key.slice(self.registration.scope.length);
 if(p==='sw.js'||p==='offline-assets.js')return;
 if(isPhoto(p)){e.respondWith((async()=>{
  const c=await caches.open(photos),hit=await c.match(key);if(hit)return hit;
  const r=await fetch(e.request);
  if(r.ok&&/^image\//i.test(r.headers.get('content-type')||''))try{await c.put(key,r.clone());}catch(_){}
  return r;
 })());return;}
 if(e.request.mode==='navigate'&&(p===''||p==='index.html')){e.respondWith(fresh(e.request,absolute('index.html')));return;}
 e.respondWith(fresh(e.request,key));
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
