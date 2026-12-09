(function(){
'use strict';
const start=()=>{
const top=document.querySelector('.bk-topr');
if(!top||!window.bkBackup)return;
const button=document.createElement('button');
button.type='button';button.className='bk-findbtn';button.title='Collection backup';button.setAttribute('aria-label','Collection backup');
button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg><span>Backup</span>';
top.append(button);
const dialog=document.createElement('dialog');dialog.className='bk-backup-dialog';dialog.setAttribute('aria-labelledby','bk-backup-title');
dialog.innerHTML='<h2 id="bk-backup-title">Collection backup</h2><p>Save inventory, Wishlist (including Cards), and dashboard settings. Photos are references to published images, not embedded image files. Restoring affects this browser only, not the published collection.</p><div class="bk-backup-actions"><button type="button" data-export>Export JSON</button><button type="button" data-import>Choose backup</button><input type="file" accept=".json,application/json" hidden></div><div data-preview hidden></div><p role="status" data-status></p><div class="bk-backup-actions"><button type="button" data-restore hidden>Restore backup</button><button type="button" data-reset hidden>Return to published data</button><button type="button" data-close>Close</button></div>';
document.querySelector('.bk').append(dialog);
const get=(s)=>dialog.querySelector(s), file=get('input'), preview=get('[data-preview]'), status=get('[data-status]'), restore=get('[data-restore]');
let candidate=null, generation=0, busy=false;
const resetButton=get('[data-reset]');
const setBusy=v=>{busy=v;for(const b of dialog.querySelectorAll('button'))b.disabled=v;};
const reset=()=>{generation++;candidate=null;file.value='';preview.hidden=true;preview.replaceChildren();restore.hidden=true;status.textContent='';};
button.addEventListener('click',()=>{reset();try{resetButton.hidden=!window.bkBackup.isRestored();if(!resetButton.hidden)status.textContent='A local restored snapshot is active and may hide newer published data.';}catch(e){status.textContent=e.message;}dialog.showModal();});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else reset();});
dialog.addEventListener('close',reset);
get('[data-close]').onclick=()=>dialog.close();
get('[data-import]').onclick=()=>file.click();
get('[data-export]').onclick=()=>{try{
const data=window.bkBackup.export(), url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})), a=document.createElement('a');a.href=url;a.download='bakugan-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent='Backup exported.';
}catch(e){status.textContent=e.message;}};
file.onchange=async()=>{const chosen=file.files[0];reset();if(!chosen)return;const token=generation;try{
if(chosen.size>20*1024*1024)throw Error('Backup is too large.');
const parsed=JSON.parse(await chosen.text());if(token!==generation)return;
const changes=window.bkBackup.preview(parsed);
const table=document.createElement('table');const head=document.createElement('tr');
for(const label of ['Dataset','Added','Removed','Changed']){const th=document.createElement('th');th.textContent=label;head.append(th);}table.append(head);
for(const row of changes){const tr=document.createElement('tr');for(const v of [row.dataset,row.added,row.removed,row.changed]){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}
preview.append(table);preview.hidden=false;candidate=parsed;restore.hidden=false;status.textContent='Review the changes before restoring. Current local settings will also be replaced. '+(parsed.version===1?'Legacy backup: current Wishlist and Cards will be preserved.':'Photo files are not included.')+'';
}catch(e){if(token===generation)status.textContent=e.message;}};
restore.onclick=async()=>{if(!candidate)return;setBusy(true);try{await window.bkBackup.restore(candidate);dialog.close();location.reload();}catch(e){status.textContent=e.message;}finally{setBusy(false);}};
resetButton.onclick=async()=>{if(busy||!window.confirm('Replace local restored inventory and Wishlist with the latest published data? Export a backup first if needed.'))return;setBusy(true);try{await window.bkBackup.reset();dialog.close();location.reload();}catch(e){status.textContent=e.message;}finally{setBusy(false);}};
};
if(document.querySelector('.bk-topr'))start();else{const observer=new MutationObserver(()=>{if(document.querySelector('.bk-topr')){observer.disconnect();start();}});observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});}
})();
