(function(){
'use strict';
const invoke=window.__TAURI__?.core?.invoke;
if(!invoke)return;
const names=['priced','b1','bakutech','support','wishlist'];
const ready=()=>window.bkBackup&&names.every(n=>window.dash?.data(n).status==='ok');
let row,busy=false;
const setup=()=>{
 const config=document.getElementById('config');
 if(!config||row)return;
 row=document.createElement('section');row.className='bk-desktop-settings';
 row.innerHTML='<div><h3>Desktop backups</h3><p>Save a timestamped collection snapshot to this computer.</p></div><button type="button" class="bk-findbtn">Save snapshot</button><p role="status" data-desktop-status></p>';
 config.append(row);
 const button=row.querySelector('button'),status=row.querySelector('[data-desktop-status]');
 button.onclick=async()=>{
  if(busy)return;
  if(!ready()){status.textContent='Collection is still loading.';return;}
  busy=true;button.disabled=true;status.textContent='Saving…';
  try{const file=await invoke('save_collection_snapshot',{snapshot:JSON.stringify(window.bkBackup.export(),null,2)});status.textContent='Saved: '+file;}
  catch(e){status.textContent='Backup failed: '+String(e);}
  finally{busy=false;button.disabled=false;}
 };
};
const observer=new MutationObserver(()=>{setup();if(row)observer.disconnect();});
observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});setup();
})();
