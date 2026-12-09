/* Optional Supabase sync; credentials and access token stay in memory. */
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
function client(url,key,fetcher=root.fetch.bind(root)){
 const parsed=new URL(url);
 if(parsed.protocol!=='https:'||! /^[a-z0-9]+\.supabase\.co$/.test(parsed.hostname)||parsed.port||parsed.username||parsed.password||parsed.pathname!=='/'||parsed.search||parsed.hash)throw Error('Enter your HTTPS Supabase project URL.');
 if(!key||key.startsWith('sb_secret_'))throw Error('Use a publishable or anon key, not a secret key.');
 if(key.includes('.')){try{const claims=JSON.parse(root.atob(key.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));if(claims.role!=='anon')throw Error();}catch(_){throw Error('Use only a public anon key.');}}
 const base=parsed.origin;
 let token=null,user=null;
 async function request(path,method='GET',body){
  const headers={apikey:key,'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;
  const res=await fetcher(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store'});
  let data;try{data=await res.json();}catch(_){data=null;}
  if(!res.ok)throw Error(res.status===401?'Sign in again to sync.':data?.code==='40001'?'Another device changed the cloud collection. Sync again.':data?.message||data?.msg||'Sync request failed ('+res.status+')');
  return data;
 }
 return {
  signIn:async(email,password)=>{const r=await request('/auth/v1/token?grant_type=password','POST',{email,password});if(!r?.access_token||!r?.user?.id)throw Error('Invalid sign-in response');token=r.access_token;user=r.user.id;return user;},
  read:async()=>{if(!token)throw Error('Sign in first.');const r=await request('/rest/v1/bakugan_collection?select=revision,payload');return r?.[0]||null;},
  write:async(expected,payload)=>{if(!token)throw Error('Sign in first.');if(new TextEncoder().encode(JSON.stringify(payload)).length>19000000)throw Error('Sync payload too large. Export a ZIP backup instead.');return request('/rest/v1/rpc/bakugan_sync_write','POST',{expected,next_payload:payload});},
  identity:()=>base+'|'+user,
  signOut:()=>{token=null;user=null;}
 };
}
const api={client,decide,digest,canonical};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkSync=api;
})(typeof window==='object'?window:globalThis);
