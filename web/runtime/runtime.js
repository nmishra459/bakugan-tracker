// Local application runtime for the shared dashboard views, used by web and Windows.
// Bundled snapshots provide defaults; local transactional storage owns edits and photos.
(function () {
  'use strict';

  const DATA = 'data/';
  // Wishlist photos are shipped in data/photos/, named by the dashboard's own photo ids. A restored archive can
  // bring its own copies, which live in IndexedDB and take precedence for the ids it carried.
  const localPhotos = new Map();
  window.bkPhotoUrl = (u) => (/^\/_blob\/[0-9a-f]{32}$/.test(u) ? localPhotos.get(u.slice(7)) || DATA + 'photos/' + u.slice(7) + '.webp' : u);
  const photoStore = window.bkCreatePhotoStore(localPhotos);
  const modelApi = window.bkModel;
  const readData = (id) => (calcs[id] ? calcState(id) : state(id));
  const {schedule,visible,register} = window.bkCreateDrawScheduler(readData);
  const {loaders,calcs,onData,model,state,calcState,dataChanged,parseDataset,prepare,apply} = window.bkCreateRuntimeData(modelApi,schedule);
  const storageKey = 'bk-collection-restore-v1';
  window.dash = {
    loader: (id, spec) => { loaders[id] = spec; },
    calc: (id, spec) => { calcs[id] = spec; },
    data: readData,
    draw: register,
    refresh: () => {},
    onData: (fn) => { onData.push(fn); },
    setLink: (id) => { try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {} },
    params: () => ({}), setParams: () => {}, resetParams: () => {}
  };
  // The legacy dashboard connector is unavailable in local mode; local editing uses the persistence adapter.
  window.runtime = {use: async () => null};

  const legacyKey = storageKey, restoreKey = 'bk-collection-restore-v2';
  const persistence = photoStore.available() ? window.bkCollectionStore.create(photoStore.collectionAdapter) : null;
  let revision=0, restored=false, storageReady=false, activePhotoMap={};
  const undoStack=[],redoStack=[];
  const clearUndo=()=>{undoStack.length=redoStack.length=0;};
  const capture=()=>({backup:backup(),map:JSON.parse(JSON.stringify(activePhotoMap))});
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('bk-collection:'+location.pathname):null;
  const legacy = () => localStorage.getItem(restoreKey)||localStorage.getItem(legacyKey);
  // Legacy data is retained until the new envelope is safely committed.
  const removeLegacy = () => { try { localStorage.removeItem(legacyKey);localStorage.removeItem(restoreKey); } catch (_) {} };
  window.bkCollectionPersistence = Object.freeze({read:()=>persistence ? persistence.read() : Promise.resolve(null),revision:()=>revision,ready:()=>storageReady,edit:(ops,expected,photos)=>editRecords(ops,expected,photos),refresh:()=>refreshCollection(),undo:()=>travel(undoStack,redoStack),redo:()=>travel(redoStack,undoStack),canUndo:()=>undoStack.length>0,canRedo:()=>redoStack.length>0,syncSnapshot:()=>syncSnapshot(),syncApply:(payload,expected)=>syncApply(payload,expected)});
  // Only the preferences a backup knows how to check; caches stay behind.
  const settings = () => {
    const out = {};
    for (const k of modelApi.settingKeys) { const v = localStorage.getItem(k); if (v !== null) out[k] = v; }
    return out;
  };
  const collection = () => model.snapshots();
  const backup = () => modelApi.validateBackup({format:'bakugan-tracker',version:2,datasets:collection(),settings:settings()});
  const published = async id => {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res=await fetch(DATA+id+'.json',{cache:'no-cache',signal:controller.signal});
      if(!res.ok)throw Error(id+': '+res.status+' '+res.statusText);
      return await parseDataset(id,await res.json());
    } finally { clearTimeout(timer); }
  };
  let busy=false;
  const exclusive = async fn => {
    if(busy)throw Error('A backup operation is already running');
    busy=true;
    try {
      // Serialize operations between tabs when the browser supports Web Locks.
      if (navigator.locks) return await navigator.locks.request('bk-collection-backup', {ifAvailable:true}, lock=>{
        if (!lock) throw Error('A backup operation is already running in another tab');
        return fn();
      });
      return await fn();
    } finally {busy=false;if(refreshPending){refreshPending=false;setTimeout(refreshSoon,100);}}
  };
  // Storage is changed only after all dataset loaders succeed. Roll back on quota errors.
  const transaction = fn => {
    const previous=new Map();
    for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('bk-'))previous.set(k,localStorage.getItem(k));}
    try{fn();}catch(e){
      try{
        const keys=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith('bk-'))keys.push(k);}
        for(const k of keys)if(!previous.has(k))localStorage.removeItem(k);
        for(const [k,v] of previous)if(localStorage.getItem(k)!==v)localStorage.setItem(k,v);
      }catch(_){throw Error('Storage failed and rollback could not finish. Reload and check your local backup.');}
      throw e;
    }
  };
  // Preferences remain browser-local. Apply them first and roll back if the atomic collection write fails.
  const commit = async (candidate, nextMap, writePrefs) => {
    if(!storageReady)throw Error('Collection storage is not ready.');
    const previous=settings();
    const restorePrefs=()=>transaction(()=>{
      Object.keys(settings()).forEach(k=>localStorage.removeItem(k));
      Object.entries(previous).forEach(([k,v])=>localStorage.setItem(k,v));
    });
    transaction(writePrefs);
    try{
      if(persistence){
        const next=await persistence.write(revision,candidate,nextMap||{});
        revision=next.revision;restored=!!next.backup;activePhotoMap=next.photoMap;removeLegacy();
      }else{
        transaction(()=>{
          if(candidate)localStorage.setItem(restoreKey,JSON.stringify(candidate));
          else localStorage.removeItem(restoreKey);
          localStorage.removeItem(legacyKey);
        });
        restored=!!candidate;
      }
    }catch(e){restorePrefs();throw e;}
    if(nextMap){
      await photoStore.show(nextMap);
      // Do not garbage collect here: another window may hold an older revision.
    }
  };
  const restore = (candidate, photos, expected=revision) => exclusive(async()=>{
    if(expected!==revision)throw Error('Collection changed in another window. Reload before saving.');
    const b=modelApi.migrate(candidate,collection());
    const prepared=await prepare(b.datasets);
    let nextMap = null;
    const ids = new Set(b.photos.ids);
    if (photos && photos.size) {
      if (!photoStore.available()) throw Error('This browser cannot store photos; restore the JSON backup instead.');
      await photoStore.putBlobs(photos);
      nextMap = {};
      for (const [id, p] of photos) if (ids.has(id)) nextMap[id] = {sha256: p.sha256, type: p.type};
    } else if (photoStore.available()) {
      // A JSON backup carries no photos: keep local copies only for photos it still uses.
      const current = activePhotoMap;
      nextMap = Object.fromEntries(Object.entries(current).filter(([id]) => ids.has(id)));
    }
    await commit(b,nextMap,() => {
      Object.keys(settings()).forEach(k=>localStorage.removeItem(k));
      Object.entries(b.settings).forEach(([k,v])=>localStorage.setItem(k,v));
    });
    apply(prepared);clearUndo();announce();
  });
  // Back to the published collection and photos. Preferences are left alone.
  const reset = () => exclusive(async()=>{
    const prepared=await Promise.all(modelApi.allNames.map(published));
    await commit(null,photoStore.available() ? {} : null,()=>{});
    apply(prepared);clearUndo();announce();
  });
  const announce=()=>{channel?.postMessage({revision});window.dispatchEvent(new CustomEvent('bk:collection-refresh',{detail:{revision}}));};
  const editRecords=(operations,expected=revision,photos=new Map())=>exclusive(async()=>{
    if(!storageReady||!persistence)throw Error('Local collection database unavailable');
    if(expected!==revision)throw Error('Collection changed. Reopen the record before editing.');
    const before=capture();
    const next=window.bkCollectionStore.edit(before.backup,operations);
    const prepared=await prepare(next.datasets);
    const ids=new Set(next.photos.ids);
    const map=Object.fromEntries(Object.entries(activePhotoMap).filter(([id])=>ids.has(id)));
    for(const [id,p] of photos){
      if(!ids.has(id)||!['image/webp','image/png','image/jpeg'].includes(p.type)||!(p.bytes instanceof Uint8Array)||p.bytes.length>20*1024*1024)throw Error('Invalid wishlist photo');
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',p.bytes)),v=>v.toString(16).padStart(2,'0')).join('');
      if(hash!==p.sha256)throw Error('Photo integrity check failed');
      map[id]={sha256:hash,type:p.type};
    }
    if(photos.size)await photoStore.putBlobs(photos);
    await commit(next,map,()=>{});
    apply(prepared);undoStack.push(before);redoStack.length=0;announce();
    return revision;
  });
  // Undo/redo are session-local, not a persistent revision history. Photos remain content-addressed.
  const travel=(from,to)=>exclusive(async()=>{
    if(!storageReady||!persistence||!from.length)return false;
    const target=from[from.length-1],current=capture();
    const next=modelApi.validateBackup({...target.backup,settings:settings()});
    const prepared=await prepare(next.datasets);
    await commit(next,target.map,()=>{});
    from.pop();to.push(current);apply(prepared);announce();return true;
  });
  // Read a complete revision before replacing the visible collection. A failed read leaves it untouched.
  let refreshPending=false;
  const refreshCollection=async()=>{
    if(!storageReady||!persistence)return;
    if(busy){refreshPending=true;return;}
    return exclusive(async()=>{
      const next=await persistence.read();
      if(next.revision<=revision)return;
      const prepared=next.backup?await prepare(next.backup.datasets):await Promise.all(modelApi.allNames.map(published));
      await photoStore.show(next.photoMap);
      revision=next.revision;activePhotoMap=next.photoMap;restored=!!next.backup;
      apply(prepared);clearUndo();
      window.dispatchEvent(new CustomEvent('bk:collection-refresh',{detail:{revision}}));
    });
  };
  const refreshSoon=()=>{refreshPending=false;refreshCollection().catch(()=>{refreshPending=true;});};
  if(channel)channel.onmessage=()=>{refreshPending=true;setTimeout(refreshSoon,100);};
  window.addEventListener('focus',refreshSoon);
  // The portable archive: the same backup, plus every photo it references that this browser can read.
  const exportArchive = () => exclusive(async()=>{
    const b = backup(), map = activePhotoMap, photos = [];
    for (const id of b.photos.ids) {
      try {
        let blob = map[id] ? await photoStore.blob(map[id].sha256) : null;
        if (!blob) { const r = await fetch(DATA + 'photos/' + id + '.webp'); if (!r.ok) continue; blob = await r.blob(); }
        photos.push({id, bytes: new Uint8Array(await blob.arrayBuffer())});
      } catch (e) { /* listed as missing in the archive */ }
    }
    return new Blob([await window.bkArchive.pack(b, photos)], {type: 'application/zip'});
  });
  // Only custom photos travel through sync. Published images are already shipped with the app.
  const syncSnapshot=()=>exclusive(async()=>{
    if(!storageReady||!persistence)throw Error('Local collection database unavailable');
    const b=backup();b.settings={};const photos={};
    for(const [id,p] of Object.entries(activePhotoMap)){
      const blob=await photoStore.blob(p.sha256);
      if(!blob)throw Error('Missing local photo: '+id);
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      photos[id]={...p,data:btoa(binary)};
    }
    return {revision,payload:{format:'bakugan-sync',version:1,backup:b,photos}};
  });
  const syncApply=(payload,expected)=>exclusive(async()=>{
    if(!storageReady||!persistence||expected!==revision)throw Error('Local collection changed during sync. Retry.');
    if(payload?.format!=='bakugan-sync'||payload.version!==1)throw Error('Unsupported sync format');
    const b=modelApi.validateBackup(payload.backup);
    if(b.version!==2||!payload.photos||typeof payload.photos!=='object'||Array.isArray(payload.photos))throw Error('Invalid sync data');
    const prepared=await prepare(b.datasets),map={},blobs=new Map(),ids=new Set(b.photos.ids);
    for(const [id,p] of Object.entries(payload.photos)){
      if(!ids.has(id)||!/^[0-9a-f]{64}$/.test(p.sha256)||!['image/webp','image/png','image/jpeg'].includes(p.type)||typeof p.data!=='string')throw Error('Invalid sync photo');
      const bytes=Uint8Array.from(atob(p.data),c=>c.charCodeAt(0));
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
      if(hash!==p.sha256)throw Error('Sync photo integrity check failed');
      blobs.set(id,{sha256:hash,type:p.type,bytes});map[id]={sha256:hash,type:p.type};
    }
    await photoStore.putBlobs(blobs);
    await commit(modelApi.validateBackup({...b,settings:settings()}),map,()=>{});
    apply(prepared);clearUndo();announce();return revision;
  });
  const readArchive = async (bytes) => window.bkArchive.unpack(bytes);
  window.bkBackup = {export:backup, exportArchive, readArchive,
    preview:b=>modelApi.diff(collection(),modelApi.migrate(b,collection()).datasets),restore,reset,
    ignoredSettings:b=>modelApi.checkSettings(b && b.settings).ignored,
    isRestored:()=>restored};
  const migrateNativePhotos=async (map,readLegacy)=>{
    for(const [id,p] of Object.entries(map)){
      const b=await readLegacy(photoStore.legacyBlob(p.sha256));
      if(!b)throw Error('Legacy collection photo missing: '+id);
      await photoStore.putBlobs(new Map([[id,{sha256:p.sha256,type:p.type,bytes:new Uint8Array(await b.arrayBuffer())}]]));
    }
  };
  const loadData = async () => {
    // Stalled storage must never hold up the inventory: a slow read falls back to the published collection
    // (with writes refused), and restored photos get only a short head start.
    const within = (job, ms, what) => { let timer; return Promise.race([job, new Promise((_, no) => { timer = setTimeout(() => no(Error(what + ' timed out')), ms); })]).finally(() => clearTimeout(timer)); };
    const showPhotos = async () => {
      const photos = Promise.resolve().then(async () => { await photoStore.show(activePhotoMap); dataChanged(); }).catch(e => console.warn('Local photos could not load', e));
      await within(photos, 750, 'Photos').catch(() => {});
    };
    let saved;
    try {
      if(persistence){
        const stored=await within(persistence.read(),5000,'Collection storage');
        revision=stored.revision;
        activePhotoMap=stored.photoMap;
        saved=stored.backup;
        if(stored.revision===0&&window.bkNativeStorage&&window.indexedDB){
          const old=await within(window.bkCollectionStore.create(photoStore.legacyCollectionAdapter).read(),5000,'Legacy collection storage');
          if(old.revision>0){
            if(old.backup)await prepare(old.backup.datasets);
            await migrateNativePhotos(old.photoMap,job=>within(job,5000,'Legacy photo storage'));
            const next=await persistence.write(0,old.backup,old.photoMap);
            revision=next.revision;saved=next.backup;activePhotoMap=next.photoMap;removeLegacy();
          }
        }
        if(revision===0&&legacy()){
          saved=modelApi.validateBackup(JSON.parse(legacy()));
          if(saved.version===1){const wish=await published('wishlist');saved=modelApi.migrate(saved,{wishlist:wish.answer});}
          const ids=new Set(saved.photos.ids);
          const map=Object.fromEntries(Object.entries(await within(photoStore.getMap(),5000,'Legacy photo index')).filter(([id])=>ids.has(id)));
          // Validate all loaders before migrating; do not erase old storage on failure.
          await prepare(saved.datasets);
          if(window.bkNativeStorage)await migrateNativePhotos(map,job=>within(job,5000,'Legacy photo storage'));
          try{const next=await persistence.write(0,saved,map);revision=next.revision;activePhotoMap=next.photoMap;removeLegacy();}
          catch(err){if(err.name!=='CollectionConflict')throw err;const next=await persistence.read();revision=next.revision;activePhotoMap=next.photoMap;saved=next.backup;}
        }
        await showPhotos();
      }else if(legacy()){
        saved=modelApi.validateBackup(JSON.parse(legacy()));
        if(saved.version===1){const wish=await published('wishlist');saved=modelApi.migrate(saved,{wishlist:wish.answer});}
      }
      storageReady=true;restored=!!saved;
      if(saved){apply(await prepare(saved.datasets));return;}
    }catch(err){
      // Keep corrupt or inaccessible local data intact and refuse further writes.
      storageReady=false;console.warn('Saved collection could not load',err);
      const warning=document.createElement('section');
      warning.className='bk-storage-warning';warning.setAttribute('role','alert');
      const message=document.createElement('span');
      message.textContent='Your local collection could not be loaded. Published data is shown temporarily. Editing and restores are disabled. Your existing data has not been reset. Reload to retry.';
      const retry=document.createElement('button');retry.type='button';retry.className='bk-findbtn';retry.textContent='Retry';retry.onclick=()=>location.reload();
      warning.append(message,retry);
      const root=document.querySelector('.bk');
      if(root)root.prepend(warning);
    }
    await Promise.all(modelApi.allNames.map(async id=>{
      try {const p=await published(id);model.set(id,p.answer,p.data);}
      catch(e){console.error('dataset '+id,e);model.fail(id,e);}
      dataChanged();
    }));
  };

  const start = () => window.bkStartDashboard({schedule,visible,loaders,state,loadData,datasetNames:modelApi.allNames});
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start().catch(fail));
  else start().catch(fail);
  function fail(e) {
    console.error(e);
    const root = document.getElementById('dash-root');
    if (root) root.textContent = window.bkPackagedDesktop ? 'The collection could not start. Close and reopen the app. Details: '+String(e) : 'The page could not load. Serve this folder over HTTP (for example `python3 -m http.server`) rather than opening the file directly.';
  }
})();
