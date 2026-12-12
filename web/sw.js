importScripts('offline-assets.js');
const prefix='bk-pwa:'+self.registration.scope+':';
const shell=prefix+'shell:'+BK_OFFLINE.version, photos=prefix+'photos';
const absolute=p=>new URL(p,self.registration.scope).href;
const readyKey=absolute('__bk_offline_ready__');
const isPhoto=p=>/^data\/photos\/[0-9a-f]{32}\.webp$/.test(p);
// Precache the committed inventory; the page also supplies its actual startup dependencies after activation.
// Controlled app requests stay network-first.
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
// Only accept same-scope static application resources, never credentials, API responses or photo blobs.
const shellPath=value=>{
 try{
  const u=new URL(value,self.registration.scope);
  if(!u.href.startsWith(self.registration.scope)||u.search||u.hash)return null;
  const p=u.href.slice(self.registration.scope.length);
  if(["LICENSE","CHANGELOG.md","legal/THIRD-PARTY-NOTICES.md","vendor/LICENSE-d3.txt","dashboard/LICENSE-html-to-image.txt","dashboard/fonts/OFL-ChakraPetch.txt","dashboard/fonts/OFL-RussoOne.txt"].includes(p))return u.href;
  return /^(?:index\.html|favicon\.svg|manifest\.webmanifest|version\.json|(?:dashboard|runtime|vendor)\/[a-zA-Z0-9_./-]+\.(?:js|css|html|woff2|png)|data\/[a-zA-Z0-9_-]+\.json|icons\/[a-zA-Z0-9_-]+\.png)$/.test(p)?u.href:null;
 }catch(_){return null;}
};
const required=async(c,extra=[])=>{
 const previous=await c.match(readyKey);
 const known=previous?await previous.json():[];
 return [...new Set([...BK_OFFLINE.assets,...known,...extra].map(shellPath).filter(Boolean))];
};
const prepare=async(extra)=>{
 const c=await caches.open(shell),list=await required(c,extra);
 // Persist the required list even on partial failure so readiness cannot be falsely reported.
 await c.put(readyKey,new Response(JSON.stringify(list),{headers:{'Content-Type':'application/json'}}));
 let cursor=0;
 await Promise.all(Array.from({length:6},async()=>{
  while(cursor<list.length){
   const url=list[cursor++];
   if(await c.match(url))continue;
   try{await c.add(new Request(url,{cache:'reload'}));}catch(_){}
  }
 }));
};
const status=async()=>{
 const cache=await caches.open(shell),prepared=await cache.match(readyKey);
 const missing=(await Promise.all((await required(cache)).map(async url=>await cache.match(url)?null:url))).filter(Boolean);
 const ready=!!prepared&&!missing.length;
 const list=await paths().catch(()=>[]),c=await caches.open(photos);let saved=0,bytes=0;
 for(const p of list){const r=await c.match(p);if(r){saved++;bytes+=(await r.blob()).size;}}
 return {ready,missing:missing.length,version:BK_OFFLINE.version,total:list.length,saved,bytes};
};
let operation=false;
self.addEventListener('message',e=>{
 const port=e.ports[0],type=e.data?.type;
 if(!port||!['status','prepare','download','clear'].includes(type))return;
 e.waitUntil((async()=>{
  try{
   if(type==='prepare'){await prepare(Array.isArray(e.data.resources)?e.data.resources.slice(0,512):[]);port.postMessage({done:true,...await status()});return;}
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
