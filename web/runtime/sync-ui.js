(function(){
'use strict';
const local=window.bkCollectionPersistence;
if(!local||!window.bkSync)return;
const sessions=bkSync.environmentManager();
let section,connection=null,busy=false,conflict=null;
function setup(){
 const config=document.getElementById('config');if(!config||section)return;
 section=document.createElement('section');section.className='bk-settings-compact';
 section.innerHTML='<button type="button" class="bk-settings-button" aria-label="Sync settings" title="Sync settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M5.6 8a7 7 0 0 1 11.8-2L20 9M4 15l2.6 3A7 7 0 0 0 18.4 16"/></svg><span>Sync</span></button>';const tools=config.querySelector('.bk-collection-settings');tools.append(section);tools.hidden=false;
 const dialog=document.createElement('dialog');dialog.className='bk-record-dialog bk-sync-dialog';
 dialog.setAttribute('aria-labelledby','bk-sync-title');
 dialog.innerHTML="<header class=\"bk-backup-head\"><div class=\"bk-sync-heading\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20 7v5h-5M4 17v-5h5M5.6 8a7 7 0 0 1 11.8-2L20 9M4 15l2.6 3A7 7 0 0 0 18.4 16\"/></svg><h2 id=\"bk-sync-title\">Collection sync</h2></div><button type=\"button\" aria-label=\"Close sync\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M6 6l12 12M18 6 6 18\"/></svg></button></header><form class=\"bk-record-fields\"><label class=\"bk-sync-wide\">Supabase project URL<input name=\"url\" type=\"url\" required placeholder=\"https://project.supabase.co\"></label><label class=\"bk-sync-wide\">Public key<input name=\"key\" required autocomplete=\"off\"></label><label>Email<input name=\"email\" type=\"email\" autocomplete=\"username\" required></label><label>Password<input name=\"password\" type=\"password\" autocomplete=\"current-password\" required></label><button class=\"bk-sync-primary bk-sync-wide\" type=\"submit\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M10 17l5-5-5-5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5\"/></svg>Sign in</button></form><div class=\"bk-sync-account\" hidden><span class=\"bk-sync-account-icon\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8\"/></svg></span><div><span class=\"bk-sync-account-label\">Connected account</span><strong data-account></strong></div><span class=\"bk-sync-dot\" aria-label=\"Connected\"></span></div><div class=\"bk-backup-actions\" hidden><button class=\"bk-sync-primary\" data-sync type=\"button\" disabled><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M20 7v5h-5M4 17v-5h5M5.6 8a7 7 0 0 1 11.8-2L20 9M4 15l2.6 3A7 7 0 0 0 18.4 16\"/></svg>Sync now</button><button data-signout type=\"button\" disabled><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M10 17l5-5-5-5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5\"/></svg>Sign out</button></div><div data-conflict hidden><p>Both collections differ. Export a backup before choosing which copy to keep.</p><div class=\"bk-sync-conflict-actions\"><button data-push type=\"button\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4\"/></svg>Keep this device</button><button data-pull type=\"button\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 4v12m-5-5 5 5 5-5M4 16v4h16v-4\"/></svg>Use cloud collection</button></div></div><p role=\"status\"></p>";
 document.querySelector('.bk').append(dialog);
 const q=s=>dialog.querySelector(s),form=q('form'),status=q('[role=status]');
 const metaKey=()=> 'bk-sync-base:'+connection.identity;
 const readBase=()=>{try{return JSON.parse(localStorage.getItem(metaKey())||'null');}catch(_){return null;}};
 const saveBase=hash=>{try{localStorage.setItem(metaKey(),JSON.stringify(hash));}catch(_){}};
 const paint=()=>{form.hidden=!!connection;q('.bk-sync-account').hidden=!connection;q('.bk-backup-actions').hidden=!connection;q('[data-account]').textContent=connection?connection.email:'';q('header button').disabled=busy;q('[data-sync]').disabled=!connection||busy;q('[data-signout]').disabled=!connection||busy;q('[data-conflict]').hidden=!conflict;for(const b of form.elements)b.disabled=!!connection||busy;for(const b of q('[data-conflict]').querySelectorAll('button'))b.disabled=busy;};
 function applySession(next){
  if(connection?.id!==next?.id)conflict=null;
  connection=next;
  if(next){form.elements.url.value=next.url;form.elements.key.value=next.key;form.elements.email.value=next.email;form.elements.password.value='';}
 }
 async function restore(){
  if(busy)return;
  busy=true;paint();
  try{
   const previous=connection?.id;applySession(await sessions.restore());
   if(connection&&previous!==connection.id)status.textContent='Signed in.';
   else if(previous&&!connection)status.textContent='Signed out. Local collection retained.';
  }catch(_){applySession(null);status.textContent='Unable to read the saved session.';}
  finally{busy=false;paint();}
 }
 section.querySelector('button').onclick=()=>{dialog.showModal();restore();};q('header button').onclick=()=>{if(!busy)dialog.close();};dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;paint();try{
  applySession(await sessions.signIn(form.elements.url.value.trim(),form.elements.key.value.trim(),form.elements.email.value,form.elements.password.value));
  status.textContent=sessions.persistent?'Signed in. Choose Sync now.':'Signed in for this window only. Persistent storage unavailable.';
 }catch(e){status.textContent=e.message;}finally{form.elements.password.value='';busy=false;paint();}};
 q('[data-signout]').onclick=async()=>{
  if(!connection||busy)return;busy=true;paint();
  try{
   const revoked=await sessions.signOut(connection.id);applySession(null);
   status.textContent=revoked?'Signed out. Local collection retained.':'Signed out locally. Server revocation unavailable.';
  }catch(e){status.textContent=e.message;if(e.sessionEnded)try{applySession(await sessions.restore());}catch(_){applySession(null);}}
  finally{busy=false;paint();}
 };
 async function sync(force){
  if(!connection||busy)return;busy=true;paint();status.textContent='Checking collections…';
  try{
   await sessions.run(connection.id,async active=>{
   const snapshot=await local.syncSnapshot(),remote=await active.read();
   const lh=await bkSync.digest(snapshot.payload),rh=remote?await bkSync.digest(remote.payload):null;
   let action=bkSync.decide(lh,rh,readBase());
   if(force){if(!conflict||lh!==conflict.lh||rh!==conflict.rh||remote?.revision!==conflict.remoteRevision)throw Error('Collection changed since the conflict was shown. Sync again.');action=force;}
   if(action==='conflict'){conflict={lh,rh,remoteRevision:remote.revision};status.textContent='Sync conflict. Neither collection was overwritten.';return;}
   if(action==='push'){if(local.revision()!==snapshot.revision)throw Error('Local collection changed. Retry.');await active.write(remote?.revision||0,snapshot.payload);saveBase(lh);}
   else if(action==='pull'){await local.syncApply(remote.payload,snapshot.revision);saveBase(rh);}
   else saveBase(lh);
   conflict=null;status.textContent=action==='push'?'Collection uploaded.':action==='pull'?'Collection downloaded.':'Collections are up to date.';
   });
  }catch(e){conflict=null;status.textContent=e.message;if(e.sessionEnded)try{applySession(await sessions.restore());}catch(_){applySession(null);}}finally{busy=false;paint();}
 }
 q('[data-sync]').onclick=()=>sync();q('[data-push]').onclick=()=>{if(confirm('Replace the cloud collection with this device’s collection?'))sync('push');};q('[data-pull]').onclick=()=>{if(confirm('Replace this device’s collection with the cloud collection?'))sync('pull');};
 paint();restore();
 window.addEventListener('storage',e=>{if(e.key===bkSync.SESSION_KEY||e.key===null)restore();});
}
const observer=new MutationObserver(()=>{setup();if(section)observer.disconnect();});observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});setup();
})();
