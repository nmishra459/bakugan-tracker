// A small stand-in for the dashboard runtime, so the page in dashboard/ runs as a plain static site.
// It reads the committed snapshot in data/ instead of the Google Sheet, and turns off anything that
// needs an account: editing and adding photos.
(function () {
  'use strict';

  const DATA = 'data/';
  // Wishlist photos are shipped in data/photos/, named by the dashboard's own photo ids. A restored archive can
  // bring its own copies, which live in IndexedDB and take precedence for the ids it carried.
  const localPhotos = new Map();
  window.bkPhotoUrl = (u) => (/^\/_blob\/[0-9a-f]{32}$/.test(u) ? localPhotos.get(u.slice(7)) || DATA + 'photos/' + u.slice(7) + '.webp' : u);
  const photoStore = window.bkCreatePhotoStore(localPhotos);
  const PAGE = 'dashboard/';
  const FONTS = {
    '81910ff01c91b5362bfdbc311ad9c3b9': 'russo-one-latin-400-normal.woff2',
    'c71a49f2f5423c318c33e18fce13f47f': 'chakra-petch-latin-400-normal.woff2',
    'b3a4a50eec043bbeb0c72bdeda0c6854': 'chakra-petch-latin-600-normal.woff2',
    '2c96a1661ba96709d9a3858b19440e50': 'chakra-petch-latin-700-normal.woff2'
  };

  // ---- data: loaders turn each snapshot into rows; calcs combine them ----
  const loaders = {}, calcs = {}, onData = [], model = window.bkModel.createStore();
  const storageKey = 'bk-collection-restore-v1';
  let version = 0;
  const calcCache = {};
  const state = model.state;
  const rowsOf = (out) => (Array.isArray(out) ? out : out && Array.isArray(out.rows) ? out.rows : out && Array.isArray(out.data) ? out.data : out && out.data ? [out.data] : []);

  const calcState = (id, seen) => {
    const c = calcs[id];
    const hit = calcCache[id];
    if (hit && hit.version === version) return hit.result;
    seen = seen || new Set();
    if (seen.has(id)) return {status: 'error', data: null, error: 'Calculation loop'};
    seen.add(id);
    const ins = (c.inputs || []).map((i) => (calcs[i] ? calcState(i, new Set(seen)) : state(i)));
    let result;
    if (ins.some((x) => x.status === 'error')) result = {status: 'error', data: null};
    else if (ins.some((x) => x.status !== 'ok')) result = {status: 'loading', data: null};
    else {
      try { result = {status: 'ok', data: c.fn(...ins.map((x) => x.data))}; }
      catch (e) { console.error('calc ' + id, e); result = {status: 'error', data: null, error: String(e)}; }
    }
    calcCache[id] = {version, result};
    return result;
  };

  // ---- drawings ----
  const draws = new Map(), made = new WeakMap(), widths = new WeakMap();
  let pending = null, frame = 0;
  const ro = window.ResizeObserver ? new ResizeObserver((es) => {
    es.forEach((e) => {
      const w = Math.round(e.contentRect.width), last = widths.get(e.target);
      if (last !== undefined && last !== w && w > 0) schedule(e.target.dataset.draw, e.target);
      widths.set(e.target, w);
    });
  }) : null;

  const visible = (el) => !el.closest('[hidden]');
  const nested = (el) => el.parentElement && el.parentElement.closest('[data-draw]');
  const run = (el) => {
    const spec = draws.get(el.dataset.draw);
    if (!spec || !visible(el) || nested(el)) return;
    try {
      if (typeof spec === 'function') spec(el);
      else {
        if (!made.has(el)) { el.replaceChildren(); made.set(el, spec.mount ? spec.mount(el) : undefined); }
        if (spec.update) spec.update(el, made.get(el));
      }
      const src = (el.dataset.source || '').split(/\s+/).filter(Boolean);
      if (src.length && src.every((s) => dash.data(s).status === 'ok')) el.classList.remove('dash-skeleton');
    } catch (e) {
      console.error('draw ' + el.dataset.draw, e);
      if (typeof spec === 'object' && spec.unmount) { try { spec.unmount(el, made.get(el)); } catch (_) {} }
      made.delete(el);
    }
    if (ro && !widths.has(el)) { widths.set(el, Math.round(el.getBoundingClientRect().width)); ro.observe(el); }
  };
  const flush = () => {
    frame = 0;
    const p = pending; pending = null;
    const all = [...document.querySelectorAll('[data-draw]')];
    if (p === 'all') all.forEach(run);
    else if (p) all.filter((el) => p.names.has(el.dataset.draw) || p.els.has(el)).forEach(run);
  };
  function schedule(name, el) {
    if (pending !== 'all') {
      if (!name) pending = 'all';
      else {
        pending = pending || {names: new Set(), els: new Set()};
        if (el) pending.els.add(el); else pending.names.add(name);
      }
    }
    if (!frame) frame = requestAnimationFrame(flush);
  }
  const dataChanged = () => {
    version++;
    onData.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    schedule();
  };

  window.dash = {
    loader: (id, spec) => { loaders[id] = spec; },
    calc: (id, spec) => { calcs[id] = spec; },
    data: (id) => (calcs[id] ? calcState(id) : state(id)),
    draw: (name, spec) => { if (spec !== undefined) draws.set(name, spec); schedule(name); },
    refresh: () => {},
    onData: (fn) => { onData.push(fn); },
    setLink: (id) => { try { history.replaceState(null, '', id ? '#' + id : location.pathname + location.search); } catch (e) {} },
    params: () => ({}), setParams: () => {}, resetParams: () => {}
  };
  // Account features (editing, uploads, the viewer's identity) aren't available in a static copy.
  window.runtime = {use: async () => null};

  const parseDataset = async (id, snapshot) => {
    const answer = window.bkModel.validate(id, snapshot);
    const out = await loaders[id].fn({answer, items: [answer], args: {}, call: async () => { throw new Error('Not available offline'); }, read: {}});
    return {id, answer, data: rowsOf(out)};
  };
  const prepare = (datasets) => Promise.all(window.bkModel.allNames.map(id => parseDataset(id, datasets[id])));
  const apply = (prepared) => { prepared.forEach(({id,answer,data}) => model.set(id,answer,data)); dataChanged(); };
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
    for (const k of window.bkModel.settingKeys) { const v = localStorage.getItem(k); if (v !== null) out[k] = v; }
    return out;
  };
  const collection = () => model.snapshots();
  const backup = () => window.bkModel.validateBackup({format:'bakugan-tracker',version:2,datasets:collection(),settings:settings()});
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
    const b=window.bkModel.migrate(candidate,collection());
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
    const prepared=await Promise.all(window.bkModel.allNames.map(published));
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
    const next=window.bkModel.validateBackup({...target.backup,settings:settings()});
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
      const prepared=next.backup?await prepare(next.backup.datasets):await Promise.all(window.bkModel.allNames.map(published));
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
    const b=window.bkModel.validateBackup(payload.backup);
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
    await commit(window.bkModel.validateBackup({...b,settings:settings()}),map,()=>{});
    apply(prepared);clearUndo();announce();return revision;
  });
  const readArchive = async (bytes) => window.bkArchive.unpack(bytes);
  window.bkBackup = {export:backup, exportArchive, readArchive,
    preview:b=>window.bkModel.diff(collection(),window.bkModel.migrate(b,collection()).datasets),restore,reset,
    ignoredSettings:b=>window.bkModel.checkSettings(b && b.settings).ignored,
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
          saved=window.bkModel.validateBackup(JSON.parse(legacy()));
          if(saved.version===1){const wish=await published('wishlist');saved=window.bkModel.migrate(saved,{wishlist:wish.answer});}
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
        saved=window.bkModel.validateBackup(JSON.parse(legacy()));
        if(saved.version===1){const wish=await published('wishlist');saved=window.bkModel.migrate(saved,{wishlist:wish.answer});}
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
    await Promise.all(window.bkModel.allNames.map(async id=>{
      try {const p=await published(id);model.set(id,p.answer,p.data);}
      catch(e){console.error('dataset '+id,e);model.fail(id,e);}
      dataChanged();
    }));
  };

  // ---- page ----
  const text = async (url) => { const r = await fetch(url, {cache: 'no-cache'}); if (!r.ok) throw new Error(url + ': ' + r.status); return r.text(); };
  const fixFonts = (css) => css.replace(/url\('fonts\//g, "url('" + PAGE + 'fonts/').replace(/url\('\/_blob\/([0-9a-f]{32})'\)/g, (m, id) => (FONTS[id] ? "url('" + PAGE + 'fonts/' + FONTS[id] + "')" : 'none'));

  async function start() {
    const root = document.getElementById('dash-root');
    let html = await text(PAGE + 'index.html');
    const styles = [], scripts = [];
    html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) => { styles.push(f); return ''; });
    html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => { scripts.push(f); return ''; });
    // Uploaded files aren't part of this copy.
    html = html.replace(/\s(src|href)="\/_blob\/([0-9a-f]+)"/g, '');
    // Fetch independently, then install in declaration order to preserve cascade and script dependencies.
    const started = performance.now();
    const [styleSources, scriptSources] = await Promise.all([
      Promise.all(styles.map(f => text(PAGE + f))),
      window.bkPackagedDesktop ? Promise.resolve([]) : Promise.all(scripts.map(f => text(PAGE + f)))
    ]);
    const assetsMs = performance.now() - started;
    for (const source of styleSources) {
      const s = document.createElement('style');
      s.textContent = fixFonts(source);
      document.head.append(s);
    }
    root.innerHTML = html;
    const bk = root.querySelector('.bk');
    if (bk) bk.classList.add('bk-static');
    // Each page script runs in its own scope, as it does in the dashboard runtime.
    for (const [i, f] of scripts.entries()) {
      const src = scriptSources[i];
      const s = document.createElement('script');
      if (window.bkPackagedDesktop) {
        await new Promise((resolve,reject) => {
          const timer = setTimeout(() => { s.remove(); reject(Error('Packaged script timed out: '+f)); },15000);
          s.src = 'desktop-scripts/' + f; s.async = false;
          s.onload = () => { clearTimeout(timer); resolve(); };
          s.onerror = () => { clearTimeout(timer); reject(Error('Packaged script could not load: '+f)); };
          document.body.append(s);
        });
      } else {
        s.textContent = '(function(){\n' + src + '\n}).call(window);\n//# sourceURL=' + PAGE + f;
        document.body.append(s);
      }
    }
    // Hidden sections draw when they open; resizing redraws everything.
    new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.oldValue === null || r.target.hasAttribute('hidden')) continue;
        // Redraw only drawings inside the newly revealed panel, not unrelated sections.
        const target = r.target;
        if (target.matches('[data-draw]')) schedule(target.dataset.draw, target);
        target.querySelectorAll('[data-draw]').forEach((el) => {
          if (visible(el)) schedule(el.dataset.draw, el);
        });
      }
    }).observe(root, {subtree: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true});
    let rz = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => schedule()); });
    const missing = window.bkModel.allNames.filter(id => !loaders[id]);
    if (missing.length) throw Error('Collection loaders did not initialize: ' + missing.join(', '));
    schedule();
    const dataStarted = performance.now();
    await loadData();
    const failed = window.bkModel.allNames.filter(id => state(id).status !== 'ok');
    if (window.bkPackagedDesktop && failed.length) throw Error('Collection data could not load: '+failed.join(', '));
    window.bkStartupStats = Object.freeze({assetRequests: styles.length + scripts.length, assetsMs, dataMs: performance.now() - dataStarted, startupMs: performance.now() - started});
    window.bkStartupResources = [PAGE+'index.html', ...styles.map(f=>PAGE+f), ...scripts.map(f=>PAGE+f), ...Object.values(FONTS).map(f=>PAGE+'fonts/'+f)];
    window.dispatchEvent(new Event('bk:startup-complete'));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start().catch(fail));
  else start().catch(fail);
  function fail(e) {
    console.error(e);
    const root = document.getElementById('dash-root');
    if (root) root.textContent = window.bkPackagedDesktop ? 'The collection could not start. Close and reopen the app. Details: '+String(e) : 'The page could not load. Serve this folder over HTTP (for example `python3 -m http.server`) rather than opening the file directly.';
  }
})();
