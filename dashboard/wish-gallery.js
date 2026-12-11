{
const {int,colorOf,enc,mk,safeImg,short,chipOf,W,dragOff,syncDrag,say,local,subOf,SUBS,S,catOf,catSlug,typeIcon} = window.bkWishShared;
const {SHEET,WISH_TAB,localRows,localWish,call,vals,findRow,run,addPhotos} = window.bkWishEdit;
// ---- drawings ----
const count = (name, field) => dash.draw(name, (el) => {
const d = dash.data('wishCounts');
if (d.status === 'loading') return;
el.textContent = d.status === 'ok' && d.data[0] ? int(d.data[0][field]) : '—';
});
count('wFigs', 'figures'); count('wCards', 'cards');

dash.draw('wToast', {
mount: () => ({t: null}),
update: (el, st) => {
clearTimeout(st.t);
if (!W.msg) { el.replaceChildren(); return; }
const m = W.msg; el.replaceChildren(mk('div', m.bad ? 'bad' : '', m.text));
if (!W.busy) st.t = setTimeout(() => { if (W.msg === m) { W.msg = null; el.replaceChildren(); } }, m.bad ? 9000 : 5000);
},
unmount: (el, st) => clearTimeout(st && st.t)
});

dash.draw('wJump', (el) => {
const d = dash.data('wishSections');
if (d.status !== 'ok') return;
const first = mk('option', null, 'Jump to…'); first.value = '';
el.replaceChildren(first, ...d.data.filter((s) => subOf(s) === W.sub && W.sub !== 'support').map((s) => { const o = mk('option', null, short(s.section)); o.value = 'w-' + s.section_id; return o; }));
el.onchange = () => { const t = document.getElementById(el.value); el.value = ''; if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
});

const subBtns = [...document.querySelectorAll('[data-wsub]')];
const paintSub = () => subBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.wsub === W.sub)));
paintSub();
// Switching fades the gallery out and the new subpage in, in place; nothing else on the dashboard redraws.
let subT = 0;
// Switching subpages works like the Champions views: all three are drawn and share one spot; the picked one
// fades in while the others fade out in place. The inactive ones are lifted out of the flow, so the page takes
// the height of the one on show.
// Once faded out, a view is taken out of the page entirely, so a taller hidden subpage can't stretch the page
// below the one on show.
let goneT = 0;
const showSub = () => { clearTimeout(goneT);
const vs = [...document.querySelectorAll('.bk-wsv')];
vs.forEach((v) => { if (v.dataset.sub === W.sub) v.classList.remove('gone'); });
requestAnimationFrame(() => { const g = document.getElementById('wish-gallery'); if (g) wLayout(g); });
vs.forEach((v) => { const on = v.dataset.sub === W.sub; v.classList.toggle('on', on); v.setAttribute('aria-hidden', String(!on)); v.inert=!on; });
goneT = setTimeout(() => vs.forEach((v) => v.classList.toggle('gone', v.dataset.sub !== W.sub)), 320); };
subBtns.forEach((b) => b.addEventListener('click', () => {
const v = b.dataset.wsub; if (v === W.sub) return;
W.sub = v; paintSub(); try { localStorage.setItem('bk-wsub', v); } catch (e) {}
window.dispatchEvent(new CustomEvent('bk:wclose'));
showSub(); dash.draw('wJump');
}));
// The three views inside a host, made once.
const viewsOf = (host) => SUBS.map((sub) => { let v = host.querySelector(':scope>.bk-wsv[data-sub="' + sub + '"]');
if (!v) { v = mk('div', 'bk-wsv' + (sub === W.sub ? '' : ' gone')); v.dataset.sub = sub; host.append(v); } v.classList.toggle('on', sub === W.sub); v.setAttribute('aria-hidden', String(sub !== W.sub)); v.inert=sub!==W.sub; return v; });

function chipsView(el, SUB) {
const d = dash.data('wishSections'), wl = dash.data('wishlist');
if (d.status !== 'ok') { el.replaceChildren(); return; }
const col = colorOf(d.data), secs = d.data.filter((s) => subOf(s) === SUB);
const pick = (b, id) => { el.querySelectorAll('.bk-wchip').forEach((c) => c.classList.toggle('on', c === b)); const t = document.getElementById(id); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); };
if (SUB === 'support') {
const row = mk('div', 'bk-wcrow');
const items = wl.status === 'ok' ? wl.data.filter((p) => secs.some((s) => s.section_id === p.section_id) && p.status !== 'Got') : [];
[...S.types, ''].forEach((c) => {
const n = items.filter((p) => catOf(p) === c).length; if (!n && !W.canEdit) return;
const label = c ? S.plural[c] : 'Miscellaneous';
const b = mk('button', 'bk-wchip' + (c ? ' sym' : '')); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label + ', ' + n + ' wanted');
b.style.setProperty('--c', c ? S.color[c] : 'var(--mut)');
if (c) b.append(typeIcon(c), mk('b', null, int(n))); else b.append(label + ' ', mk('b', null, int(n)));
b.addEventListener('click', () => pick(b, 'w-sup-' + catSlug(c)));
row.append(b);
});
el.replaceChildren(...(row.childElementCount ? [row] : []));
return;
}
let lastGroup = null; const figs = mk('div', 'bk-wcrow'), cards = mk('div', 'bk-wcrow cards');
secs.forEach((s) => {
const c = chipOf(s.section);
const out = c.group ? cards : figs;
if (c.group && c.group !== lastGroup) out.append(mk('span', 'bk-wclab', c.group));
lastGroup = c.group || null;
const b = mk('button', 'bk-wchip' + (c.sym ? ' sym' : '')); b.type = 'button'; b.style.setProperty('--c', col.get(s.section_id)); b.title = s.section;
const n = mk('b', null, int(s.photos)); n.dataset.source = 'wishSections'; n.dataset.field = 'photos'; n.dataset.where = 'section_id=' + enc(s.section_id);
if (c.sym) b.append(mk('i', c.group === 'Gate' ? 'gate' : 'abl'), n); else b.append(c.text + ' ', n);
b.setAttribute('aria-label', s.section + ', ' + s.photos + ' wanted');
b.addEventListener('click', () => pick(b, 'w-' + s.section_id));
out.append(b);
});
el.replaceChildren(...[figs, cards].filter((r) => r.childElementCount));
}
function chipsDraw(el) {
const d = dash.data('wishSections');
if (d.status !== 'ok') return;
[...el.children].forEach((c) => { if (!c.classList.contains('bk-wsv')) c.remove(); });
viewsOf(el).forEach((v) => chipsView(v, v.dataset.sub));
}
dash.draw('wChips', chipsDraw);

function galleryView(el, SUB) {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
if (d.status === 'loading' || ss.status === 'loading') return;
// While a photo is being dragged, or its move is saving, the gallery keeps the order on screen until new data arrives.
if (W.dragging) return;
if (d.status !== 'ok' || ss.status !== 'ok') { el.textContent = d.status === 'error' ? 'The wishlist could not load.' : '—'; return; }
const col = colorOf(ss.data), secs = ss.data.filter((s) => subOf(s) === SUB);
// What this draw would show: each block's photos in order, and what each photo looks like. If that matches the
// screen (as after a drag, once the sheet catches up), nothing is redrawn, so photos never flash or reload.
const sigOf = () => { const blocks = [], look = [];
secs.forEach((s) => { const items = d.data.filter((p) => p.section_id === s.section_id);
if (SUB === 'support') [...S.types, ''].forEach((c) => { const its = items.filter((p) => catOf(p) === c); if (its.length || W.canEdit) blocks.push('w-sup-' + catSlug(c) + ':' + its.map((p) => p.id).join(',')); });
else blocks.push('w-' + s.section_id + ':' + items.map((p) => p.id).join(','));
items.forEach((p) => look.push([p.id, p.status, p.name, p.image, SUB === 'support' ? '' : p.tag].join('|'))); });
return SUB + '#' + W.canEdit + '#' + blocks.sort().join(';') + '#' + look.sort().join(';'); };
const sig = sigOf();
if (el._sig === sig && el.childElementCount) {el.querySelectorAll('.bk-wadd input').forEach(input=>{input.disabled=W.busy;});return;}
// While a drag's save is on its way, the screen already shows the result; older data mustn't redraw over it.
if (W.moving) return;
const out = []; let lastGroup = null;
// One block of photos: a heading, the add button for editors, and the grid.
const block = (s, id, title, color, items, cat, icon) => {
const sec = mk('section', 'bk-card bk-sec bk-wsec'); sec.id = id; sec.style.setProperty('--c', color);
const head = mk('div', 'bk-wh');
head.append(icon || mk('i', 'dot'), mk('h2', null, title));
if (W.canEdit) {
const add = mk('label', 'bk-wadd'); const inp = mk('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true; inp.disabled = W.busy;
inp.addEventListener('change', () => { const fs = [...inp.files].filter((f) => f.type.startsWith('image/')); if (fs.length) addPhotos(s, fs, cat); });
if(local){
 sec.tabIndex=0;sec.setAttribute('aria-label',title+'; paste images here');
 sec.addEventListener('pointerdown',ev=>{if(!ev.target.closest('button,input,label'))sec.focus({preventScroll:true});});
 sec.addEventListener('paste',ev=>{
  if(ev.target.closest('input,textarea,[contenteditable=true]'))return;
  const files=[...(ev.clipboardData?.items||[])].filter(i=>i.kind==='file'&&i.type.startsWith('image/')).map(i=>i.getAsFile()).filter(Boolean);
  if(files.length){ev.preventDefault();addPhotos(s,files,cat);}
 });
}
add.append('+', inp); add.title = 'Add photos to ' + title; add.setAttribute('aria-label', 'Add photos to ' + title); head.append(add);
}
const grid = mk('div', 'bk-wgrid ' + (s.kind === 'card' ? 'card' : 'fig') + (W.canEdit ? ' can' : '')); grid.dataset.sec = s.section_id; if (cat !== undefined) grid.dataset.cat = cat;
// Photo files dropped on a section are added to it.
if (W.canEdit) { sec.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); sec.classList.add('drop'); } });
sec.addEventListener('dragleave', (e) => { if (!sec.contains(e.relatedTarget)) sec.classList.remove('drop'); });
sec.addEventListener('drop', (e) => { sec.classList.remove('drop'); const fs = [...(e.dataTransfer && e.dataTransfer.files || [])].filter((f) => f.type.startsWith('image/')); if (!fs.length) return; e.preventDefault(); addPhotos(s, fs, cat); }); }
items.forEach((p, i) => {
const src = safeImg(p.image); if (!src) return;
const got = p.status === 'Got';
const t = mk('button', 'bk-wtile' + (got ? ' got' : '')); t.type = 'button'; t.dataset.id = p.id; t.setAttribute('aria-label', title + ' photo ' + (i + 1) + (got ? ', got' : ''));
const img = mk('img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; t.append(img);
if (got) t.append(mk('span', 'bk-wgot', p.name || 'Got'));
else if (p.name) t.append(mk('span', 'bk-wcap', p.name));
else if (p.tag && cat === undefined) t.append(mk('span', 'bk-wtag', p.tag));
if (p.name) t.setAttribute('aria-label', p.name + (got ? ', got' : ''));
t.addEventListener('click', (ev) => { if (Date.now() - W.dragEnd < 350) return; const parent = t.closest('.bk-wgrid'); if (!parent) return; window.dispatchEvent(new CustomEvent('bk:wopen', {detail: {sec: parent.dataset.sec, cat: parent.dataset.cat, id: p.id, y: ev.clientY}})); });
grid.append(t);
});
sec.append(head, grid.childElementCount || W.canEdit ? grid : mk('p', 'bk-wnone', 'No photos'));
return sec;
};
secs.forEach((s) => {
const items = d.data.filter((p) => p.section_id === s.section_id);
if (SUB === 'support') {
// Support photos are grouped by their set category; ones without one appear under Miscellaneous.
// Keep empty support categories visible as permanent drop targets.
[...S.types, ''].forEach((c) => {
const its = items.filter((p) => catOf(p) === c);
const b = () => block(s, 'w-sup-' + catSlug(c), c ? S.plural[c] : 'Miscellaneous', c ? S.color[c] : 'var(--mut)', its, c, c ? typeIcon(c) : null);
if (its.length || W.canEdit) { const e = b(); e.classList.toggle('bk-wempty', !its.length); out.push(e); }
});
return;
}
if (s.group !== lastGroup) { lastGroup = s.group; if (s.group !== 'Figures') out.push(mk('h2', 'bk-wgroup', s.group)); }
out.push(block(s, 'w-' + s.section_id, s.section, col.get(s.section_id), items));
});
if (!out.length) out.push(mk('p', 'bk-wnone', 'Nothing on this list yet'));
// Reconcile by section and photo id. Keep existing grids (and their Sortable instances)
// mounted across local edits; only insert/remove/reorder the affected nodes.
const existing = new Map([...el.children].filter(n=>n.id).map(n=>[n.id,n]));
const tiles = new Map([...el.querySelectorAll('.bk-wtile')].map(n=>[n.dataset.id,n]));
const desired = out.map(fresh=>{
 const current=existing.get(fresh.id);
 if(!current || !!current.querySelector('.bk-wadd')!==!!fresh.querySelector('.bk-wadd')) return fresh;
 const nextGrid=fresh.querySelector('.bk-wgrid'), grid=current.querySelector('.bk-wgrid');
 if(!nextGrid || !grid) return fresh;
 current.classList.toggle('bk-wempty',fresh.classList.contains('bk-wempty'));
 const input=current.querySelector('.bk-wadd input');if(input){input.disabled=W.busy;input.value='';}
 const nextTiles=[...nextGrid.children].map(next=>{
  const tile=tiles.get(next.dataset.id);
  if(!tile)return next;
  tile.className=next.className;
  tile.setAttribute('aria-label',next.getAttribute('aria-label'));
  const image=tile.querySelector('img'), nextImage=next.querySelector('img');
  if(image&&nextImage&&image.getAttribute('src')!==nextImage.getAttribute('src'))image.src=nextImage.src;
  const caption=tile.querySelector('span'), nextCaption=next.querySelector('span');
  if(caption&&nextCaption){caption.className=nextCaption.className;if(caption.textContent!==nextCaption.textContent)caption.textContent=nextCaption.textContent;}
  else if(caption)caption.remove();else if(nextCaption)tile.append(nextCaption);
  return tile;
 });
 reconcileChildren(grid,nextTiles);grid._dirty=true;
 return current;
});
reconcileChildren(el,desired);
clearSortables(null);
el._sig = sig;
wLayout(el);
wDrag(el);
if(local)requestAnimationFrame(()=>wLayout(el));
}
function galleryDraw(el) {
const d = dash.data('wishlist'), ss = dash.data('wishSections');
if (d.status === 'loading' || ss.status === 'loading' || W.dragging) return;
el.classList.remove('dash-skeleton');
if (d.status !== 'ok' || ss.status !== 'ok') { el.textContent = d.status === 'error' ? 'The wishlist could not load.' : '—'; return; }
[...el.children].forEach((c) => { if (!c.classList.contains('bk-wsv')) c.remove(); });
viewsOf(el).forEach((v) => galleryView(v, v.dataset.sub));
syncDrag();
}
dash.draw('wGallery', galleryDraw);
// ---- dragging photos ----
// Editors can drag a photo to a new place in its section, or into another section of the same subpage
// (another season, another card colour, another support category). The order and section are saved to the sheet.
W.dragEnd = 0;
const sortables = window.bkWSorts = [];
const moveItem = (ev) => {
const id = ev.item.dataset.id, to = ev.to, sec = to.dataset.sec, cat = to.dataset.cat;
const sib = (n) => (n && n.dataset && n.dataset.id) || null;
const next = sib(ev.item.nextElementSibling), prev = sib(ev.item.previousElementSibling);
const ss = dash.data('wishSections').data || [], target = ss.find((x) => x.section_id === sec);
const all = dash.data('wishlist').data || [], p = all.find((x) => x.id === id);
if (!p || !target) { W.moving = false; clearTimeout(W.moveT); const root=to.closest('.bk-wsv'); if(root)root._sig=''; dash.draw('wGallery'); return; }
const SUB = to.closest('.bk-wsv').dataset.sub;
const recat = SUB === 'support' && cat !== undefined && (cat || '') !== catOf(p), resec = target.section !== p.section;
run(recat || resec ? 'Moving' : 'Saving order', async () => {
if(local){
 const rows=localRows('wishlist').filter(r=>r[0]!==id);
 const after=prev?rows.findIndex(r=>r[0]===prev):-1;
 const before=next||(after>=0?rows[after+1]?.[0]:null)||null;
 try{
  await local.edit([localWish(p,{1:target.section,2:target.group,3:target.kind==='card'?'Card':'Figure',4:SUB==='support'?(cat||''):p.tag}),{dataset:'wishlist',type:'move',id,before}],W.dragRevision);
  say('Order saved.');
 }catch(e){const root=to.closest('.bk-wsv');if(root)root._sig='';throw e;}
 finally{W.moving=false;clearTimeout(W.moveT);}
 return;
}
const ids = vals(await call('get_values', {spreadsheetId: SHEET, range: 'Wishlist!A:A'})).map((r) => String(r && r[0] || '').trim());
const at = (x) => (x ? ids.indexOf(x) : -1);
const src = at(id); if (src < 1) throw {code: 'gone', message: 'That photo is no longer in the sheet'};
let dest = at(next) > 0 ? at(next) : at(prev) > 0 ? at(prev) + 1 : -1;
if (dest < 0) { const rows = all.filter((x) => x.section_id === sec && x.id !== id).map((x) => at(x.id)).filter((i) => i > 0); dest = rows.length ? Math.max(...rows) + 1 : src; }
if (dest !== src && dest !== src + 1) await call('update_spreadsheet', {spreadsheetId: SHEET, requests: [{moveDimension: {source: {sheetId: WISH_TAB, dimension: 'ROWS', startIndex: src, endIndex: src + 1}, destinationIndex: dest}}]});
if (recat || resec) {
const row = await findRow(id);
await call('update_values', {spreadsheetId: SHEET, range: 'Wishlist!B' + row + ':E' + row, values: [[target.section, target.group, target.kind === 'card' ? 'Card' : 'Figure', SUB === 'support' ? (cat || '') : p.tag]]});
}
dash.refresh('wishlist');
say(recat ? 'Moved to ' + (cat ? S.plural[cat] : 'Miscellaneous') + '.' : resec ? 'Moved to ' + target.section + '.' : 'Order saved.');
}).then(() => { if (!local && !(W.msg && W.msg.bad)) { W.moving=false; clearTimeout(W.moveT); dash.draw('wGallery'); } if (W.msg && W.msg.bad) { W.moving = false; const g = document.getElementById('wish-gallery'); if (g) { g.querySelectorAll('.bk-wsv').forEach((v) => { v._sig = ''; }); galleryDraw(g); } } });
};
// Avoid detaching nodes already at the correct position.
function reconcileChildren(parent, desired){
 const keep=new Set(desired);
 for(const child of [...parent.children])if(!keep.has(child))child.remove();
 for(let i=0;i<desired.length;i++){const node=desired[i];if(parent.children[i]!==node)parent.insertBefore(node,parent.children[i]||null);}
}
function clearSortables(root){
for(let i=sortables.length-1;i>=0;i--){const x=sortables[i];if(!x.el?.isConnected||root?.contains(x.el)){sortables.splice(i,1);if(x.el)try{x.destroy();}catch(e){console.warn('Wishlist drag cleanup',e);}}}
}
function wDrag(root) {
if (!W.canEdit || !window.Sortable) return;
root.querySelectorAll('.bk-wgrid').forEach((g) => {if(sortables.some(x=>x.el===g))return;sortables.push(window.Sortable.create(g, {
group: 'w-' + root.dataset.sub, draggable: '.bk-wtile', disabled: dragOff(), animation: 180, easing: 'cubic-bezier(.2,.7,.2,1)', delay: 180, delayOnTouchOnly: true,
forceFallback: true, fallbackOnBody: true, fallbackTolerance: 4, ghostClass: 'bk-wdrag-ghost', chosenClass: 'bk-wdrag-chosen', dragClass: 'bk-wdrag',
onStart: () => { if(local)W.dragRevision=local.revision(); W.dragging = true; root.classList.add('dragging'); root.querySelectorAll('.bk-wtile').forEach((k) => { k.style.marginLeft = k.style.marginRight = ''; }); root.querySelectorAll('.bk-wgrid').forEach((g) => { g._dirty = true; }); },
onEnd: (ev) => { W.dragging = false; W.dragEnd = Date.now(); root.classList.remove('dragging');
if (ev.from === ev.to && ev.oldIndex === ev.newIndex) { wLayout(root); dash.draw('wGallery'); return; }
if (root.dataset.sub === 'support') { const secs = [...root.querySelectorAll('.bk-wsec')], order = [...S.types, ''].map((c) => 'w-sup-' + catSlug(c));
secs.forEach((x) => x.classList.toggle('bk-wempty', !x.querySelector('.bk-wtile')));
const want = secs.slice().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
if (want.some((x, i) => x !== secs[i])) want.forEach((x) => root.append(x)); }
wLayout(root);
// Record what's on screen now, so the sheet's reply (same order) doesn't redraw anything.
const blocks = [...root.querySelectorAll('.bk-wsec')].map((x) => x.id + ':' + [...x.querySelectorAll('.bk-wtile')].map((t) => t.dataset.id).join(','));
const old = root._sig || ''; const parts = old.split('#'); if (parts.length === 4) root._sig = [parts[0], parts[1], blocks.sort().join(';'), parts[3]].join('#');
W.moving = true; clearTimeout(W.moveT); W.moveT = setTimeout(() => { if (W.moving) { W.moving = false; root._sig = ''; galleryView(root, root.dataset.sub); } }, 20000);
// Let Sortable finish its own drop cleanup before saving or scheduling redraws.
queueMicrotask(() => moveItem(ev)); }
}));});
}
// Tiles keep the size the grid would give them, but a section's rows are evened out and centred
// (8 photos at 6 across become 4 + 4), so no row trails off with empty space beside it.
function wLayout(root) {
(root || document).querySelectorAll('.bk-wgrid').forEach((g) => {
const W = g.parentElement ? g.parentElement.clientWidth : 0; if (!W) return;
const kids=[...g.children].filter(k=>!k.hidden); if(!kids.length){g.style.maxWidth='';g.classList.remove('bal');g._ln=0;return;}
const cs = getComputedStyle(g), gap = parseFloat(cs.columnGap) || 12, min = parseFloat(cs.getPropertyValue('--min')) || 160;
// Photo-size switches change the grid metrics without changing its parent width or item count.
if (g._lw === W && g._ln === kids.length && g._lmin === min && g._lgap === gap && !g._dirty) return;
g._lw = W; g._ln = kids.length; g._lmin = min; g._lgap = gap; g._dirty = false;
const cols = Math.max(1, Math.floor((W + gap) / (min + gap))), tw = Math.floor((W - (cols - 1) * gap) / cols * 10) / 10 - 0.5;
const n = kids.length, rows = Math.ceil(n / cols), per = Math.max(1, Math.ceil(n / rows));
g.style.setProperty('--tw', tw + 'px');
g.style.maxWidth = Math.ceil(per * tw + (per - 1) * gap + 2) + 'px';
g.classList.add('bal');
// Spread the photos evenly over the rows (13 at 6 across: 5 + 4 + 4). A short row gets half a gap's worth of margin at each end, so it still breaks there and stays centred.
kids.forEach((k) => { k.style.marginLeft = ''; k.style.marginRight = ''; });
if (rows > 1) { const base = Math.floor(n / rows), extra = n % rows; let at = 0;
for (let r = 0; r < rows; r++) { const c = base + (r < extra ? 1 : 0);
if (c < per && r < rows - 1) { const pad = ((per - c) * (tw + gap)) / 2 + 'px'; kids[at].style.marginLeft = pad; kids[at + c - 1].style.marginRight = pad; }
at += c; } }
});
}
window.bkWLayout = wLayout;
{ const gal = document.getElementById('wish-gallery'); let raf = 0;
if (gal && window.ResizeObserver) new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => wLayout(gal)); }).observe(gal); }
}
