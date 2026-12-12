(function(){
'use strict';
if(!('serviceWorker' in navigator)||window.bkPackagedDesktop)return;
// The Add to Home Screen hint only applies to iPhone and iPad, which have no install prompt.
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let reg,installEvent,dialog,notice,busy=false,state={ready:false},failure='';
const request=(type,onMessage,resources)=>new Promise((resolve,reject)=>{
 const worker=navigator.serviceWorker.controller||reg?.active;
 if(!worker){reject(Error('Offline cache is not ready yet.'));return;}
 const ch=new MessageChannel();
 const timer=setTimeout(()=>{ch.port1.close();reject(Error('Offline request timed out.'));},type==='download'||type==='prepare'?300000:30000);
 ch.port1.onmessage=e=>{const m=e.data;onMessage?.(m);if(m.done){clearTimeout(timer);ch.port1.close();m.error?reject(Error(m.error)):resolve(m);}};
 worker.postMessage({type,resources},[ch.port2]);
});
const paint=()=>{
 if(!dialog)return;
 const get=s=>dialog.querySelector(s);
 get('[data-connection]').textContent=navigator.onLine?'Online':'Offline';
 get('[data-shell]').textContent=state.ready?'Available offline':failure?'Unavailable':'Preparing offline cache…';
 get('[data-photos]').textContent=state.ready?state.saved+' / '+state.total+' · '+(state.bytes/1048576).toFixed(1)+' MB':'Preparing…';
 get('[data-download]').disabled=busy||!state.ready||!navigator.onLine||state.saved===state.total;
 get('[data-clear]').disabled=busy||!state.ready||!state.saved;
 get('[data-install]').hidden=!installEvent;
 get('[data-ios]').hidden=!ios||!!installEvent||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 get('[data-update]').hidden=!reg?.waiting;
 notice.hidden=navigator.onLine&&!reg?.waiting;
 notice.textContent=!navigator.onLine?'Offline':'Update available';
};
let preparing=null;
const startupResources=()=>[
 'index.html', 'dashboard/index.html',
 ...(window.bkStartupResources||[]),
 ...window.bkModel.allNames.map(n=>'data/'+n+'.json'),
 ...[...document.querySelectorAll('script[src],link[rel=stylesheet][href],link[rel=icon][href],link[rel=manifest][href]')].map(el=>el.src||el.href),
 ...performance.getEntriesByType('resource').map(entry=>entry.name)
];
const refresh=async()=>{
 try{
  if(!navigator.serviceWorker.controller&&!reg?.active)return;
  if(window.bkStartupStats&&window.bkModel.allNames.every(n=>window.dash.data(n).status==='ok')){
   if(!preparing)preparing=request('prepare',null,startupResources()).finally(()=>{preparing=null;});
   state=await preparing;
  }else {state=await request('status');state.ready=false;}
  failure=state.ready?'':state.missing&&navigator.onLine?'Some app files could not be cached.':'';
 }catch(e){state={ready:false};if(reg?.active)failure=e.message;}
 paint();
};
window.addEventListener('bk:startup-complete',refresh);
function setup(){
 const root=document.querySelector('.bk'),config=document.getElementById('config');
 if(!root||!config||dialog)return;
 const row=document.createElement('section');row.className='bk-settings-compact';
 row.innerHTML='<button type="button" class="bk-settings-button" data-offline-open aria-label="Offline settings" title="Offline & installation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg><span>Offline</span></button>';
 const tools=config.querySelector('.bk-collection-settings');tools.append(row);tools.hidden=false;
 notice=document.createElement('span');notice.className='bk-offline-notice';notice.hidden=true;root.querySelector('.bk-topr')?.append(notice);
 dialog=document.createElement('dialog');dialog.className='bk-backup-dialog bk-offline-dialog';dialog.setAttribute('aria-labelledby','bk-offline-title');
 dialog.innerHTML='<header class="bk-backup-head"><h2 id="bk-offline-title">Offline</h2><button type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><dl><dt>Connection</dt><dd data-connection></dd><dt>App &amp; collection</dt><dd data-shell></dd><dt>Published photos</dt><dd data-photos></dd></dl><progress hidden></progress><div class="bk-backup-actions"><button type="button" data-download><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>Download photos</button><button type="button" data-clear><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/></svg>Clear photo cache</button><button type="button" data-install hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v10m-4-4 4 4 4-4M4 15v5h16v-5"/></svg>Install app</button></div><p data-ios>On iPhone, use Share → Add to Home Screen.</p><p data-update hidden>An update is ready. Close all open app tabs or windows, then reopen.</p><p role="status" data-status></p>';
 root.append(dialog);
 const get=s=>dialog.querySelector(s),status=get('[data-status]'),progress=get('progress');
 row.querySelector('button').onclick=()=>{dialog.showModal();refresh();};
 get('[data-close]').onclick=()=>dialog.close();
 get('[data-install]').onclick=async()=>{if(!installEvent)return;const p=installEvent;installEvent=null;try{await p.prompt();}catch(e){status.textContent=String(e);}paint();};
 const operate=async type=>{
  if(busy)return;busy=true;status.textContent='';progress.hidden=type!=='download';progress.value=0;paint();
  let warning='';
  try{state=await request(type,m=>{if(m.progress){progress.max=m.total||1;progress.value=m.completed;status.textContent=m.completed+' / '+m.total+' photos';}if(m.warning)warning=m.warning;});
   status.textContent=warning||(type==='clear'?'Published photo cache cleared.':'Downloaded '+state.saved+' of '+state.total+' photos.');
  }catch(e){status.textContent=e.message;await refresh();}
  finally{busy=false;progress.hidden=true;paint();}
 };
 get('[data-download]').onclick=()=>operate('download');
 get('[data-clear]').onclick=()=>operate('clear');
 paint();refresh();
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;paint();});
window.addEventListener('appinstalled',()=>{installEvent=null;paint();});
window.addEventListener('online',()=>{refresh();reg?.update().catch(()=>{});});window.addEventListener('offline',paint);
navigator.serviceWorker.addEventListener('controllerchange',refresh);
const observer=new MutationObserver(()=>{if(document.querySelector('.bk')&&document.getElementById('config')){observer.disconnect();setup();}});
observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});setup();
navigator.serviceWorker.register('sw.js',{scope:'./',updateViaCache:'none'}).then(async r=>{
 reg=r;r.addEventListener('updatefound',()=>{const worker=r.installing;worker?.addEventListener('statechange',()=>{paint();if(worker.state==='activated')refresh();});});
 await navigator.serviceWorker.ready;refresh();paint();
}).catch(e=>{failure=e.message;paint();if(dialog)dialog.querySelector('[data-status]').textContent='Offline unavailable: '+e.message;});
})();
