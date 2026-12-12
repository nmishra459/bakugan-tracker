const test=require('node:test'),assert=require('node:assert/strict'),sync=require('../web/runtime/sync.js');
test('sync never silently overwrites divergent collections',()=>{
 assert.equal(sync.decide('a',null,null),'push');
 assert.equal(sync.decide('a','a',null),'equal');
 assert.equal(sync.decide('a','b',null),'conflict');
 assert.equal(sync.decide('a','b','a'),'pull');
 assert.equal(sync.decide('a','b','b'),'push');
 assert.equal(sync.decide('a','b','c'),'conflict');
});
test('canonical payload ignores object key ordering',()=>assert.equal(sync.canonical({b:2,a:{y:1,x:2}}),sync.canonical({a:{x:2,y:1},b:2})));
test('rejects non-Supabase hosts and secret keys',()=>{
 assert.throws(()=>sync.client('https://example.org','public'));
 assert.throws(()=>sync.client('https://abc.supabase.co','sb_secret_no'));
});

function fixture(){
 let value=null,clock=1000000,sequence=0,queue=Promise.resolve(),calls=[],offline=false,rejected=false,unauthorized=false;
 const store={persistent:true,read:async()=>value,write:async s=>{value=s;}};
 const lock=fn=>{const next=queue.then(fn,fn);queue=next.catch(()=>{});return next;};
 const reply=(status,data)=>({ok:status>=200&&status<300,status,json:async()=>data});
 const auth=()=>({access_token:'access-'+(++sequence),refresh_token:'refresh-'+sequence,expires_in:3600,user:{id:'account',email:'nish@example.com'}});
 const fetcher=async(url,opts)=>{
  const u=new URL(url),body=opts.body&&JSON.parse(opts.body);calls.push({path:u.pathname+u.search,body,authorization:opts.headers.Authorization});
  if(offline)throw Error('offline');
  if(u.searchParams.get('grant_type')==='password')return reply(200,auth());
  if(u.searchParams.get('grant_type')==='refresh_token'){
   if(rejected||body.refresh_token!=='refresh-'+sequence)return reply(400,{error_code:'refresh_token_not_found'});
   return reply(200,auth());
  }
  if(u.pathname.endsWith('/logout'))return reply(204,null);
  if(unauthorized){unauthorized=false;return reply(401,{});}
  return reply(200,[{revision:1,payload:{}}]);
 };
 const manager=()=>sync.sessionManager({store,lock,fetcher,now:()=>clock,newId:()=>String(sequence)});
 return {manager,calls,store,value:()=>value,advance:()=>{clock+=3600000;},offline:v=>offline=v,reject:v=>rejected=v,unauthorized:()=>unauthorized=true};
}
const login=m=>m.signIn('https://abc.supabase.co','sb_publishable_test','nish@example.com','not-stored-password');
test('sessions restore without another password and rotate refresh tokens once across concurrent tabs',async()=>{
 const f=fixture(),a=f.manager(),b=f.manager(),s=await login(a);
 assert.equal((await b.restore()).id,s.id);
 assert.ok(!JSON.stringify(f.value()).includes('not-stored-password'));
 assert.equal(f.value().refreshToken,'refresh-1');
 f.advance();
 await Promise.all([a.run(s.id,c=>c.read()),b.run(s.id,c=>c.read())]);
 assert.equal(f.calls.filter(x=>x.path.includes('grant_type=refresh_token')).length,1);
 assert.equal(f.value().refreshToken,'refresh-2');
 assert.equal(f.calls.at(-1).authorization,'Bearer access-2');
});
test('offline refresh keeps the saved session and retries when connectivity returns',async()=>{
 const f=fixture(),a=f.manager(),s=await login(a);f.advance();f.offline(true);
 await assert.rejects(a.run(s.id,c=>c.read()),/Unable to reach Supabase/);
 assert.equal((await f.manager().restore()).id,s.id);
 assert.equal(f.value().refreshToken,'refresh-1');
 f.offline(false);await a.run(s.id,c=>c.read());
 assert.equal(f.value().refreshToken,'refresh-2');
});
test('401 retries once with a new access token; revoked refresh clears only the session',async()=>{
 const f=fixture(),a=f.manager(),s=await login(a);f.unauthorized();
 await a.run(s.id,c=>c.read());assert.equal(f.value().refreshToken,'refresh-2');
 f.advance();f.reject(true);
 await assert.rejects(a.run(s.id,c=>c.read()),/session expired/i);
 assert.equal(await a.restore(),null);
});
test('local sign-out removes saved tokens and never revokes every device',async()=>{
 const f=fixture(),a=f.manager(),s=await login(a);
 assert.equal(await a.signOut(s.id),true);assert.equal(f.value(),null);
 assert.match(f.calls.at(-1).path,/logout\?scope=local$/);
 await assert.rejects(f.manager().run(s.id,c=>c.read()),/account changed/);
 const next=await login(a);f.offline(true);assert.equal(await a.signOut(next.id),false);assert.equal(f.value(),null);
});
test('stale tabs cannot sync or sign out a replacement session',async()=>{
 const f=fixture(),a=f.manager(),s=await login(a),b=f.manager(),next=await login(b);
 assert.notEqual(s.id,next.id);await assert.rejects(a.run(s.id,c=>c.read()),/account changed/);
 await assert.rejects(a.signOut(s.id),/account changed/);assert.equal((await b.restore()).id,next.id);
});
