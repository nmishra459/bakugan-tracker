(function () {
  'use strict';
  const PAGE = 'dashboard/';
  const FONTS = {
    '81910ff01c91b5362bfdbc311ad9c3b9': 'russo-one-latin-400-normal.woff2',
    'c71a49f2f5423c318c33e18fce13f47f': 'chakra-petch-latin-400-normal.woff2',
    'b3a4a50eec043bbeb0c72bdeda0c6854': 'chakra-petch-latin-600-normal.woff2',
    '2c96a1661ba96709d9a3858b19440e50': 'chakra-petch-latin-700-normal.woff2'
  };
  // ---- page ----
  const text = async (url) => { const r = await fetch(url, {cache: 'no-cache'}); if (!r.ok) throw new Error(url + ': ' + r.status); return r.text(); };
  const fixFonts = (css) => css.replace(/url\('fonts\//g, "url('" + PAGE + 'fonts/').replace(/url\('\/_blob\/([0-9a-f]{32})'\)/g, (m, id) => (FONTS[id] ? "url('" + PAGE + 'fonts/' + FONTS[id] + "')" : 'none'));

  window.bkStartDashboard = async function ({schedule,visible,loaders,state,loadData}) {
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
  };
})();
