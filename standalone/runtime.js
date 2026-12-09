// A small stand-in for the dashboard runtime, so the page in dashboard/ runs as a plain static site.
// It reads the committed snapshot in data/ instead of the Google Sheet, and turns off anything that
// needs an account: editing and adding photos.
(function () {
  'use strict';

  const DATA = 'data/';
  // Wishlist photos are shipped in data/photos/, named by the dashboard's own photo ids.
  window.bkPhotoUrl = (u) => (/^\/_blob\/[0-9a-f]{32}$/.test(u) ? DATA + 'photos/' + u.slice(7) + '.webp' : u);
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
  const prepare = (datasets) => Promise.all(window.bkModel.names.map(id => parseDataset(id, datasets[id])));
  const apply = (prepared) => { prepared.forEach(({id,answer,data}) => model.set(id,answer,data)); dataChanged(); };
  const settings = () => {
    const out = {};
    for (let i=0;i<localStorage.length;i++) { const k=localStorage.key(i); if(k && k.startsWith('bk-') && k!==storageKey) out[k]=localStorage.getItem(k); }
    return out;
  };
  // The backup covers the collection; the wishlist is a read-only copy of the sheet and isn't restored from here.
  const collection = () => { const all = model.snapshots(); return Object.fromEntries(window.bkModel.names.map((n) => [n, all[n]])); };
  const backup = () => window.bkModel.validateBackup({format:'bakugan-tracker',version:1,datasets:collection(),settings:settings()});
  const restore = async (candidate) => {
    const b=window.bkModel.validateBackup(candidate);
    if(Object.hasOwn(b.settings,storageKey)) throw Error('Reserved settings key');
    const prepared=await prepare(b.datasets);
    const previous=settings(), saved=localStorage.getItem(storageKey);
    try {
      localStorage.setItem(storageKey,JSON.stringify(b));
      Object.keys(previous).forEach(k=>localStorage.removeItem(k));
      Object.entries(b.settings).forEach(([k,v])=>localStorage.setItem(k,v));
    } catch(e) {
      try { if(saved===null)localStorage.removeItem(storageKey);else localStorage.setItem(storageKey,saved); Object.keys(settings()).forEach(k=>localStorage.removeItem(k));Object.entries(previous).forEach(([k,v])=>localStorage.setItem(k,v)); } catch(_) {}
      throw e;
    }
    apply(prepared);
  };
  window.bkBackup = {export:backup, preview:(b)=>window.bkModel.diff(collection(),window.bkModel.validateBackup(b).datasets), restore};
  const loadData = async () => {
    let saved;
    try { const raw=localStorage.getItem(storageKey); if(raw) saved=window.bkModel.validateBackup(JSON.parse(raw)); }
    catch(e) { console.error('Saved collection could not load',e); }
    if(saved) {
      try { apply(await prepare(saved.datasets)); return; }
      catch(e) { console.error('Saved collection could not load',e); }
    }
    await Promise.all(Object.keys(loaders).map(async id=>{
      try {
        const res=await fetch(DATA+id+'.json',{cache:'no-cache'});
        if(!res.ok)throw Error(res.status+' '+res.statusText);
        const p=await parseDataset(id,await res.json());
        model.set(id,p.answer,p.data);
      } catch(e) { console.error('dataset '+id,e); model.fail(id,e); }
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
    for (const f of styles) {
      const s = document.createElement('style');
      s.textContent = fixFonts(await text(PAGE + f));
      document.head.append(s);
    }
    root.innerHTML = html;
    const bk = root.querySelector('.bk');
    if (bk) bk.classList.add('bk-static');
    // Each page script runs in its own scope, as it does in the dashboard runtime.
    for (const f of scripts) {
      const src = await text(PAGE + f);
      const s = document.createElement('script');
      s.textContent = '(function(){\n' + src + '\n}).call(window);\n//# sourceURL=' + PAGE + f;
      document.body.append(s);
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
    schedule();
    await loadData();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => start().catch(fail));
  else start().catch(fail);
  function fail(e) {
    console.error(e);
    const root = document.getElementById('dash-root');
    if (root) root.textContent = 'The page could not load. Serve this folder over HTTP (for example `python3 -m http.server`) rather than opening the file directly.';
  }
})();
