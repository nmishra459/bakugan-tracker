/* Only loaded by the desktop build. Browser builds never use IPC. */
(function(root){
'use strict';
const invoke=root.__TAURI__?.core?.invoke;
if(!invoke)return;
root.bkNativeStorage=Object.freeze({
 syncSession:{
  read:()=>invoke('sync_session_read'),
  write:value=>invoke('sync_session_write',{value})
 },
 collectionAdapter:{
  read:()=>invoke('collection_read'),
  compareAndSwap:(expected,next)=>invoke('collection_cas',{expected,next})
 },
 putBlobs:async photos=>{
  for(const p of photos.values())await invoke('collection_put_photo',{sha:p.sha256,mime:p.type,data:Array.from(p.bytes)});
 },
 blob:async sha=>{
  const result=await invoke('collection_get_photo',{sha});
  return result?new Blob([new Uint8Array(result[1])],{type:result[0]}):null;
 }
});
})(window);
