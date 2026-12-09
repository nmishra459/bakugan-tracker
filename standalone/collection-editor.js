/* Schema-driven local record editor. A draft carries the revision at which it was opened. */
(function(){
'use strict';
const api=window.bkCollectionPersistence, schema=window.bkSchema;
if(!api)return;
let section;
const el=(tag,attrs={},text)=>{const node=document.createElement(tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);if(text!==undefined)node.textContent=text;return node;};
function setup(){
 const config=document.getElementById('config');if(!config||section)return;
 section=el('section',{class:'bk-local-editor'});
 const heading=el('h3',{},'Local collection editor'),open=el('button',{type:'button',class:'bk-findbtn'},'Edit records');
 const undo=el('button',{type:'button',class:'bk-findbtn'},'Undo'),redo=el('button',{type:'button',class:'bk-findbtn'},'Redo');
 const history=el('div',{class:'bk-record-history'});history.append(undo,redo,open);section.append(heading,history);config.append(section);
 const dialog=el('dialog',{class:'bk-record-dialog','aria-labelledby':'bk-record-title'});
 const title=el('h2',{id:'bk-record-title'},'Edit collection'),close=el('button',{type:'button','aria-label':'Close editor'},'×');
 const head=el('header',{class:'bk-backup-head'});head.append(title,close);
 const controls=el('div',{class:'bk-record-controls'}),dataset=el('select',{'aria-label':'Collection dataset'}),filter=el('input',{type:'search',placeholder:'Search records','aria-label':'Search records'}),records=el('select',{'aria-label':'Record'}),add=el('button',{type:'button'},'New record');
 for(const [key,label] of Object.entries({priced:'B2 collection',b1:'B1 collection',bakutech:'BakuTech',support:'Support',wishlist:'Wishlist & cards'}))dataset.append(el('option',{value:key},label));
 controls.append(dataset,filter,records,add);
 const form=el('form',{class:'bk-record-form'}),fields=el('div',{class:'bk-record-fields'}),actions=el('div',{class:'bk-backup-actions'}),save=el('button',{type:'submit'},'Save record'),remove=el('button',{type:'button'},'Delete record'),status=el('p',{role:'status','aria-live':'polite'});
 const undoDialog=el('button',{type:'button'},'Undo'),redoDialog=el('button',{type:'button'},'Redo');
 actions.append(save,remove,undoDialog,redoDialog);form.append(fields,actions);dialog.append(head,controls,form,status);document.querySelector('.bk').append(dialog);
 let draft=null,inputs=[],busy=false,dirty=false;
 const rows=()=>bkBackup.export().datasets[dataset.value].values.slice(1).filter(r=>r[0]&&r[1]);
 function list(preferred){
  const q=filter.value.toLowerCase().trim();records.replaceChildren(el('option',{value:''},'Choose a record'));
  for(const row of rows())if(!q||row.join(' ').toLowerCase().includes(q))records.append(el('option',{value:row[0]},row[0]+' · '+(dataset.value==='wishlist'?(row[7]||row[1]):row[1])+' · '+(dataset.value==='wishlist'?row[6]:row[2])));
  if(preferred)records.value=preferred;
 }
 function render(row,isNew){
  fields.replaceChildren();inputs=[];dirty=false;
  draft=row?{dataset:dataset.value,id:row[0],revision:api.revision(),isNew}:null;
  save.disabled=!draft;remove.disabled=!draft||isNew;
  if(!draft)return;
  const headers=schema.headers[dataset.value];
  headers.forEach((label,i)=>{
   const group=el('label');group.append(el('span',{},label));
   const input=el('input',{type:'text',value:row[i]||'',autocomplete:'off'});
   if(i===0)input.readOnly=true;
   if(dataset.value==='wishlist'&&i===5)input.readOnly=true;
   input.addEventListener('input',()=>{dirty=true;});inputs.push(input);group.append(input);fields.append(group);
  });
 }
 function discard(){return !dirty||window.confirm('Discard unsaved changes?');}
 const updateHistory=()=>{undo.disabled=undoDialog.disabled=!api.canUndo()||busy;redo.disabled=redoDialog.disabled=!api.canRedo()||busy;};
 async function travel(direction){if(busy||!discard())return;busy=true;updateHistory();try{await api[direction]();if(dialog.open){populate();status.textContent=direction==='undo'?'Change undone.':'Change redone.';}}catch(e){if(dialog.open)status.textContent=e.message;else alert(e.message);}finally{busy=false;updateHistory();}}
 undo.onclick=undoDialog.onclick=()=>travel('undo');redo.onclick=redoDialog.onclick=()=>travel('redo');updateHistory();
 function populate(){list();render(null,false);status.textContent='';}
 open.onclick=()=>{if(!api.ready()){alert('Collection storage is not ready.');return;}populate();dialog.showModal();};
 close.onclick=()=>{if(!busy&&discard())dialog.close();};
 dialog.addEventListener('cancel',e=>{if(busy||!discard())e.preventDefault();});
 dataset.onchange=()=>{if(draft&&!discard()){dataset.value=draft.dataset;return;}filter.value='';populate();};
 filter.oninput=()=>{list(draft&&!draft.isNew?draft.id:null);};
 records.onchange=()=>{if(!discard()){records.value=draft?.id||'';return;}render(rows().find(r=>r[0]===records.value),false);status.textContent='';};
 add.onclick=()=>{if(!discard())return;const existing=rows(),id=dataset.value==='wishlist'?crypto.randomUUID():String(Math.max(0,...existing.map(r=>Number(r[0])||0))+1);
  const row=schema.headers[dataset.value].map(()=> '');row[0]=id;if(dataset.value==='wishlist'){row[3]='Figure';row[6]='Wanted';}records.value='';render(row,true);status.textContent='';};
 async function commit(type){
  if(!draft||busy)return;
  if(type==='delete'&&!confirm('Delete this record from your local collection?'))return;
  busy=true;save.disabled=remove.disabled=true;status.textContent='Saving…';
  try{
   const id=draft.id;await api.edit([{dataset:draft.dataset,id,type,row:inputs.map(i=>i.value)}],draft.revision);
   dirty=false;list(id);render(type==='delete'?null:rows().find(r=>r[0]===id),false);status.textContent=type==='delete'?'Record deleted.':'Record saved locally.';
  }catch(e){status.textContent=e.message;save.disabled=false;remove.disabled=draft.isNew;}
  finally{busy=false;updateHistory();}
 }
 form.onsubmit=e=>{e.preventDefault();commit(draft?.isNew?'insert':'update');};
 remove.onclick=()=>commit('delete');
 window.addEventListener('bk:collection-refresh',()=>{updateHistory();if(!dialog.open||busy)return;if(draft){status.textContent='Collection changed in another window. Close and reopen this record before saving.';}else list();});
}
const observer=new MutationObserver(()=>{setup();if(section)observer.disconnect();});observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});setup();
})();
