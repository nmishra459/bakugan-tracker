// Brawl section. Only this small file loads with the page; the physics, the 3D arena, the controls and their
// styles load the first time the section is opened, once, and stay for later visits.
(function () {
const FILES = ['brawl.css', 'brawl-contact.js', 'brawl-sim.js', 'brawl-arena.js', 'brawl-ui.js'];
let loading = null;
// Without the page runtime's loader, add the files to the document in order.
const addTags = (files) => files.reduce((chain, f) => chain.then(() => new Promise((ok, no) => {
const css = f.endsWith('.css'), el = document.createElement(css ? 'link' : 'script');
if (css) { el.rel = 'stylesheet'; el.href = f; } else { el.src = f; el.async = false; }
el.onload = ok; el.onerror = () => no(new Error(f + ' could not load'));
document.head.append(el);
})), Promise.resolve());
const loadBrawl = () => {
if (window.bkBrawlUI) return Promise.resolve();
if (!loading) {
loading = (window.bkLoadAssets ? window.bkLoadAssets(FILES) : addTags(FILES)).then(() => {
if (!window.bkBrawlUI) throw new Error('Brawl did not start');
}).catch((e) => { loading = null; throw e; });
}
return loading;
};
window.bkLoadBrawl = loadBrawl;

dash.draw('brawl', {
mount(el) {
const st = {ui: null, loading: false, ac: new AbortController()};
const details = el.closest('details');
if (details) details.addEventListener('toggle', () => dash.draw('brawl'), {signal: st.ac.signal});
return st;
},
update(el, st) {
const details = el.closest('details');
if (details && !details.open) { if (st.ui) st.ui.pause(); return; }
if (st.ui) { st.ui.update(); return; }
if (st.loading) return;
st.loading = true;
el.className = 'bk-bw-wait';
el.textContent = 'Loading…';
loadBrawl().then(() => {
st.loading = false;
if (!el.isConnected || st.ui) return;
st.ui = window.bkBrawlUI.mount(el);
if (details && !details.open) st.ui.pause();
}).catch((e) => {
st.loading = false;
el.textContent = 'Brawl could not load. The rest of the collection is unaffected.';
console.error(e);
});
},
unmount(el, st) {
if (!st) return;
st.ac.abort();
if (st.ui) st.ui.dispose();
}
});
})();
