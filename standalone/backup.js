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
dialog.innerHTML='<h2 id="bk-backup-title">Collection backup</h2><p>Save inventory, Wishlist (including Cards), planning and dashboard settings. JSON points at the published photos; the ZIP also carries the photo files. Restoring affects this browser only, not the published collection.</p><div class="bk-backup-actions"><button type="button" data-export>Export JSON</button><button type="button" data-export-zip>Export ZIP with photos</button><button type="button" data-import>Choose backup</button><input type="file" accept=".json,.zip,application/json,application/zip" hidden></div><div data-preview hidden></div><p role="status" data-status></p><div class="bk-backup-actions"><button type="button" data-restore hidden>Restore backup</button><button type="button" data-reset hidden>Return to published data</button><button type="button" data-close>Close</button></div>';
document.querySelector('.bk').append(dialog);
const get=(s)=>dialog.querySelector(s), file=get('input'), preview=get('[data-preview]'), status=get('[data-status]'), restore=get('[data-restore]');
let candidate=null, photos=null, generation=0, busy=false;
const resetButton=get('[data-reset]');
const setBusy=v=>{busy=v;for(const b of dialog.querySelectorAll('button'))b.disabled=v;};
const reset=()=>{generation++;candidate=null;photos=null;file.value='';preview.hidden=true;preview.replaceChildren();restore.hidden=true;status.textContent='';};
button.addEventListener('click',()=>{reset();try{resetButton.hidden=!window.bkBackup.isRestored();if(!resetButton.hidden)status.textContent='A local restored snapshot is active and may hide newer published data.';}catch(e){status.textContent=e.message;}dialog.showModal();});
dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();else reset();});
dialog.addEventListener('close',reset);
get('[data-close]').onclick=()=>dialog.close();
get('[data-import]').onclick=()=>file.click();
const save=(blob,ext)=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='bakugan-backup-'+new Date().toISOString().slice(0,10)+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
get('[data-export]').onclick=()=>{try{
save(new Blob([JSON.stringify(window.bkBackup.export(),null,2)],{type:'application/json'}),'json');status.textContent='Backup exported.';
}catch(e){status.textContent=e.message;}};
get('[data-export-zip]').onclick=async()=>{if(busy)return;setBusy(true);status.textContent='Packing photos…';try{
save(await window.bkBackup.exportArchive(),'zip');status.textContent='Backup with photos exported.';
}catch(e){status.textContent=e.message;}finally{setBusy(false);}};
file.onchange=async()=>{const chosen=file.files[0];reset();if(!chosen)return;const token=generation;try{
const bytes=new Uint8Array(await chosen.slice(0,4).arrayBuffer());if(token!==generation)return;
let parsed,found=null;
if(window.bkArchive.isZip(bytes)){
if(chosen.size>window.bkArchive.LIMITS.archive)throw Error('Archive is too large.');
status.textContent='Checking archive…';
const r=await window.bkBackup.readArchive(new Uint8Array(await chosen.arrayBuffer()));if(token!==generation)return;
parsed=r.backup;found=r;
}else{
if(chosen.size>20*1024*1024)throw Error('Backup is too large.');
try{parsed=JSON.parse(await chosen.text());}catch(e){throw Error('This file is not a backup.');}if(token!==generation)return;
}
const changes=window.bkBackup.preview(parsed);
const table=document.createElement('table');const head=document.createElement('tr');
for(const label of ['Dataset','Added','Removed','Changed']){const th=document.createElement('th');th.textContent=label;head.append(th);}table.append(head);
for(const row of changes){const tr=document.createElement('tr');for(const v of [row.dataset,row.added,row.removed,row.changed]){const td=document.createElement('td');td.textContent=v;tr.append(td);}table.append(tr);}
const ignored=window.bkBackup.ignoredSettings(parsed);
const note=parsed.version===1?'Legacy backup: current Wishlist and Cards will be preserved.':found?found.photos.size+' photo'+(found.photos.size===1?'':'s')+' included'+(found.missing.length?'; '+found.missing.length+' will use published images.':'.'):'Photos will use published images.';
preview.append(table);preview.hidden=false;candidate=parsed;photos=found&&found.photos;restore.hidden=false;
status.textContent='Review the changes before restoring. Current local settings will also be replaced. '+note+(ignored.length?' '+ignored.length+' unknown setting'+(ignored.length===1?' is':'s are')+' skipped.':'');
}catch(e){if(token===generation)status.textContent=e.message;}};
restore.onclick=async()=>{if(!candidate||busy)return;setBusy(true);try{await window.bkBackup.restore(candidate,photos);dialog.close();location.reload();}catch(e){status.textContent=e.message;}finally{setBusy(false);}};
resetButton.onclick=async()=>{if(busy||!window.confirm('Replace local restored inventory and Wishlist with the latest published data? Export a backup first if needed.'))return;setBusy(true);try{await window.bkBackup.reset();dialog.close();location.reload();}catch(e){status.textContent=e.message;}finally{setBusy(false);}};
};
if(document.querySelector('.bk-topr'))start();else{const observer=new MutationObserver(()=>{if(document.querySelector('.bk-topr')){observer.disconnect();start();}});observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});}
})();
