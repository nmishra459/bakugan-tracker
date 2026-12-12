/* Optional Supabase sync; session lifecycle and collection conflict decisions. */
(function(root){
'use strict';
const canonical=x=>Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
function decide(local,remote,base){
 if(!remote)return 'push';
 if(local===remote)return 'equal';
 if(!base)return 'conflict';
 if(local===base)return 'pull';
 if(remote===base)return 'push';
 return 'conflict';
}
async function digest(value){
 const bytes=new TextEncoder().encode(canonical(value));
 return Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
}
const SESSION_KEY='bakugan-sync-session:v1';
const expired=()=>Object.assign(Error('Your session expired. Sign in again.'),{sessionEnded:true});
const changed=()=>Object.assign(Error('The connected account changed. Sync again.'),{sessionEnded:true});
const validText=x=>typeof x==='string'&&x.length>0;
function client(url,key,fetcher=root.fetch.bind(root)){
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||! /^[a-z0-9]+\.supabase\.co$/.test(parsed.hostname)||parsed.port||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)throw Error('Enter your HTTPS Supabase project URL.');
 if(!key||key.startsWith('sb_secret_'))throw Error('Use a publishable or anon key, not a secret key.');
 if(key.includes('.')){try{const claims=JSON.parse(root.atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(claims.role!=='anon')throw Error();}catch(_){throw Error('Use only a public anon key.');}}
 const base=parsed.origin;
 async function request(path,method='GET',body,token){
  const headers={apikey:key,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
  let res;try{res=await fetcher(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',signal:typeof AbortSignal.timeout==='function'?AbortSignal.timeout(30000):undefined});}catch(_){throw Error('Unable to reach Supabase. Try again when online.');}
  let data;try{data=await res.json();}catch(_){data=null;}
  if(!res.ok){
   const message=path.startsWith('/auth/')?'Authentication request failed ('+res.status+').':res.status===401?'Authentication expired.':data?.code==='40001'?'Another device changed the cloud collection. Sync again.':data?.message||data?.msg||'Sync request failed ('+res.status+')';
   throw Object.assign(Error(message),{status:res.status});
  }
  return data;
 }
 return {url:base,key,
  signIn:(email,password)=>request('/auth/v1/token?grant_type=password','POST',{email,password}),
  refresh:refresh_token=>request('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token}),
  read:async token=>{const r=await request('/rest/v1/bakugan_collection?select=revision,payload','GET',undefined,token);return r?.[0]||null;},
  write:async(token,expected,payload)=>{if(new TextEncoder().encode(JSON.stringify(payload)).length>19000000)throw Error('Sync payload too large. Export a ZIP backup instead.');return request('/rest/v1/rpc/bakugan_sync_write','POST',{expected,next_payload:payload},token);},
  logout:token=>request('/auth/v1/logout?scope=local','POST',undefined,token)
 };
}
function sessionManager({store,lock,fetcher,now=Date.now,newId=()=>root.crypto.randomUUID()}){
 function publicSession(s){return s?{id:s.id,url:s.url,key:s.key,email:s.email,identity:s.url+'|'+s.userId}:null;}
 function normalize(s){
  if(!s||s.version!==1||!['id','url','key','email','userId','accessToken','refreshToken'].every(k=>validText(s[k]))||!Number.isFinite(s.expiresAt))return null;
  try{client(s.url,s.key,fetcher);}catch(_){return null;}
  return s;
 }
 async function load(){
  const raw=await store.read();
  if(raw==null)return null;
  const s=normalize(raw);if(!s)await store.write(null);
  return s;
 }
 function tokenSession(r,previous){
  if(!validText(r?.access_token)||!validText(r?.refresh_token)||!validText(r?.user?.id))throw Error('Invalid authentication response.');
  if(previous.userId&&r.user.id!==previous.userId)throw expired();
  const seconds=Number(r.expires_in),absolute=Number(r.expires_at);
  const expiresAt=Number.isFinite(absolute)&&absolute>0?absolute*1000:Number.isFinite(seconds)&&seconds>0?now()+seconds*1000:0;
  if(expiresAt<=0)throw Error('Invalid authentication expiry.');
  return {...previous,userId:r.user.id,email:r.user.email||previous.email,accessToken:r.access_token,refreshToken:r.refresh_token,expiresAt};
 }
 return {
  persistent:store.persistent,
  restore:()=>lock(async()=>publicSession(await load())),
  signIn:(url,key,email,password)=>lock(async()=>{
   const c=client(url,key,fetcher);
   const r=await c.signIn(email,password);
   const s=tokenSession(r,{version:1,id:newId(),url:c.url,key:c.key,email});
   await store.write(s);return publicSession(s);
  }),
  signOut:id=>lock(async()=>{
   const s=await load();if(!s)return true;if(s.id!==id)throw changed();
   await store.write(null);
   try{
    const c=client(s.url,s.key,fetcher);
    let active=s;
    if(active.expiresAt<=now()+60000)active=tokenSession(await c.refresh(active.refreshToken),active);
    try{await c.logout(active.accessToken);}catch(e){if(e.status!==401)throw e;await c.logout(tokenSession(await c.refresh(active.refreshToken),active).accessToken);}
    return true;
   }catch(_){return false;}
  }),
  run:(id,fn)=>lock(async()=>{
   let s=await load();if(!s||s.id!==id)throw changed();
   const c=client(s.url,s.key,fetcher);
   async function refresh(){
    let r;try{r=await c.refresh(s.refreshToken);}catch(e){
     if([400,401,403].includes(e.status)){await store.write(null);throw expired();}
     throw e;
    }
    try{s=tokenSession(r,s);}catch(e){if(e.sessionEnded)await store.write(null);throw e;}
    // Save the rotated token before any collection request.
    await store.write(s);
   }
   async function authenticated(op){
    if(s.expiresAt<=now()+60000)await refresh();
    try{return await op(s.accessToken);}catch(e){
     if(e.status!==401)throw e;
     await refresh();
     return op(s.accessToken);
    }
   }
   return fn({identity:()=>s.url+'|'+s.userId,read:()=>authenticated(token=>c.read(token)),write:(expected,payload)=>authenticated(token=>c.write(token,expected,payload))});
  })
 };
}
function environmentManager(){
 let memory=null,queue=Promise.resolve(),store={persistent:false,read:async()=>memory,write:async value=>{memory=value;}};
 const serial=fn=>{const result=queue.then(fn,fn);queue=result.catch(()=>{});return result;};
 let lock=serial;
 if(root.navigator?.locks?.request){
  lock=fn=>root.navigator.locks.request(SESSION_KEY,fn);
  if(root.bkPackagedDesktop){
   if(root.bkNativeStorage?.syncSession)store={persistent:true,...root.bkNativeStorage.syncSession};
  }else{
   try{
    const storage=root.localStorage;
    storage.getItem(SESSION_KEY);
    store={persistent:true,read:async()=>{const raw=storage.getItem(SESSION_KEY);if(raw===null)return null;try{return JSON.parse(raw);}catch(_){return {};}},
     write:async value=>{if(value===null)storage.removeItem(SESSION_KEY);else storage.setItem(SESSION_KEY,JSON.stringify(value));}};
   }catch(_){}
  }
 }
 return sessionManager({store,lock});
}
const api={client,decide,digest,canonical,sessionManager,environmentManager,SESSION_KEY};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkSync=api;
})(typeof window==='object'?window:globalThis);
