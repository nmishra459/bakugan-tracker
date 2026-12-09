/* Versioned collection persistence contract. All adapters implement read() and compareAndSwap().
   The portable backup schema remains independent of the internal revision envelope. */
(function(root){
'use strict';
const model=typeof module==='object'&&module.exports?require('./model.js'):root.bkModel;
const clone=x=>JSON.parse(JSON.stringify(x));
const initial=()=>({schema:1,revision:0,backup:null,photoMap:{}});
function validateEnvelope(value){
 if(!value)return initial();
 if(value.schema!==1||!Number.isSafeInteger(value.revision)||value.revision<0)throw Error('Unsupported collection storage revision');
 const backup=value.backup===null?null:model.validateBackup(value.backup);
 if(backup&&backup.version!==2)throw Error('Stored collection must be migrated to version 2');
 const photoMap=value.photoMap;
 if(!photoMap||typeof photoMap!=='object'||Array.isArray(photoMap))throw Error('Invalid stored photo map');
 const allowed=new Set(backup?.photos.ids||[]);
 const entries=Object.entries(photoMap);
 for(const [id,p] of entries){
  if(!allowed.has(id)||!p||!/^[0-9a-f]{64}$/.test(p.sha256)||!['image/webp','image/png','image/jpeg'].includes(p.type))throw Error('Invalid stored photo reference');
 }
 return {schema:1,revision:value.revision,backup,photoMap:clone(photoMap)};
}
function conflict(){const e=Error('Collection changed in another window. Reload before saving.');e.name='CollectionConflict';return e;}
function create(adapter){
 if(!adapter||typeof adapter.read!=='function'||typeof adapter.compareAndSwap!=='function')throw Error('Invalid collection adapter');
 const read=async()=>validateEnvelope(await adapter.read());
 const write=async(expected,backup,photoMap={})=>{
  if(!Number.isSafeInteger(expected)||expected<0||expected===Number.MAX_SAFE_INTEGER)throw Error('Invalid expected revision');
  const next=validateEnvelope({schema:1,revision:expected+1,backup,photoMap});
  if(!await adapter.compareAndSwap(expected,next))throw conflict();
  return clone(next);
 };
 return Object.freeze({read,write,reset:expected=>write(expected,null,{})});
}
// Used by tests and future native adapters; serialization is explicit, not shared mutable references.
function memory(seed){
 let current=validateEnvelope(seed);
 return {read:async()=>clone(current),compareAndSwap:async(expected,next)=>{
  if(current.revision!==expected)return false;
  current=validateEnvelope(next);return true;
 }};
}
const api={create,memory,validateEnvelope,initial};
if(typeof module==='object'&&module.exports)module.exports=api;else root.bkCollectionStore=api;
})(typeof window==='object'?window:globalThis);
