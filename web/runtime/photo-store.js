/* Local photo persistence, independent of rendering and backup orchestration. */
(function(root){
  'use strict';
  function createPhotoStore(localPhotos) {
    let opened = null;
    const db = () => opened || (opened = new Promise((ok, no) => {
      if (!root.indexedDB) return no(Error('This browser cannot store photos'));
      const r = root.indexedDB.open('bk-photos', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('blobs'); r.result.createObjectStore('meta'); };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error || Error('Photo storage is unavailable'));
      r.onblocked = () => no(Error('Photo storage is busy in another tab'));
    }).catch((e) => { opened = null; throw e; }));
    const tx = async (stores, mode, fn) => {
      const d = await db();
      return new Promise((ok, no) => {
        const t = d.transaction(stores, mode); let out;
        Promise.resolve(fn(t)).then((v) => { out = v; }, (e) => { try { t.abort(); } catch (_) {} no(e); });
        t.oncomplete = () => ok(out);
        t.onerror = t.onabort = () => no(t.error || Error('Photo storage failed'));
      });
    };
    const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const getMap = () => tx(['meta'], 'readonly', (t) => req(t.objectStore('meta').get('map'))).then((m) => (m && typeof m === 'object' ? m : {}));
    // Blobs are keyed by their SHA-256, so writing one twice is harmless.
    const putBlobs = (photos) => tx(['blobs'], 'readwrite', (t) => { const s = t.objectStore('blobs'); for (const p of photos.values()) s.put(new Blob([p.bytes], {type: p.type}), p.sha256); });
    const setMap = (map) => tx(['meta'], 'readwrite', (t) => { t.objectStore('meta').put(map, 'map'); });
    // The collection envelope and its photo map are committed in one IndexedDB transaction.
    const collectionAdapter = {
      read: () => tx(['meta'], 'readonly', t => req(t.objectStore('meta').get('collection'))),
      compareAndSwap: (expected,next) => tx(['meta'], 'readwrite', async t => {
        const s=t.objectStore('meta'), current=await req(s.get('collection'));
        if((current?.revision||0)!==expected)return false;
        s.put(next,'collection');s.put(next.photoMap,'map');return true;
      })
    };
    const native=root.bkNativeStorage;
    const legacyBlob = (sha) => tx(['blobs'], 'readonly', (t) => req(t.objectStore('blobs').get(sha)));
    // Drop blobs nothing points at any more. Best effort: a leftover blob costs space, not correctness.
    const collect = (map) => tx(['blobs'], 'readwrite', async (t) => {
      const keep = new Set(Object.values(map).map((x) => x.sha256)), s = t.objectStore('blobs');
      for (const k of await req(s.getAllKeys())) if (!keep.has(k)) s.delete(k);
    }).catch(() => {});
    const blob = native?native.blob:legacyBlob;
    const show = async (map) => {
      const urls = new Map();
      for (const [id, x] of Object.entries(map)) { const b = await blob(x.sha256).catch(() => null); if (b) urls.set(id, URL.createObjectURL(b)); }
      for (const u of localPhotos.values()) URL.revokeObjectURL(u);
      localPhotos.clear(); urls.forEach((u, id) => localPhotos.set(id, u));
    };
    return {collectionAdapter:native?native.collectionAdapter:collectionAdapter, legacyCollectionAdapter:collectionAdapter, getMap, putBlobs:native?native.putBlobs:putBlobs, legacyBlob, setMap, blob, collect, show, available: () => !!native||!!root.indexedDB};
  }
  if(typeof module==='object'&&module.exports)module.exports=createPhotoStore;else root.bkCreatePhotoStore=createPhotoStore;
})(typeof window==='object'?window:globalThis);
