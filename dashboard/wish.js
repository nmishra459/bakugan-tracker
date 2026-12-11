 {
const SIX = [...window.bkSchema.attributes];
const int = d3.format(',');
const FIGCOL = ['--dk', '--ha', '--su', '--ve', '--py', '--aq', '--dk', '--ve', '--su'];
const CARDCOL = {'Copper Gate Cards': '#d9814a', 'Silver Gate Cards': '#c9d1dc', 'Gold Gate Cards': '#f2c14e', 'Blue Ability Cards': 'var(--aq)', 'Green Ability Cards': 'var(--ve)', 'Red Ability Cards': 'var(--py)'};
const colorOf = (secs) => { const m = new Map(); secs.forEach((s, i) => m.set(s.section_id, CARDCOL[s.section] || 'var(' + FIGCOL[i % FIGCOL.length] + ')')); return m; };
const enc = (v) => encodeURIComponent(String(v));
const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
// Photos are the dashboard's own uploads; a static copy of the site can map them to the files it ships with.
const safeImg = (u) => typeof u === 'string' && (u.startsWith('/_blob/') || u.startsWith('data:image/')) ? (window.bkPhotoUrl ? window.bkPhotoUrl(u) : u) : '';
const short = (t) => t.replace(' Gate Cards', ' gate').replace(' Ability Cards', ' ability');
// Compact chip labels: seasons by their initials, cards as a coloured symbol under a "Gate" / "Ability" label.
const ABBR = {'Mechtanium Surge': 'MS', 'Bakutech': 'BT', 'BakuTech': 'BT', 'Battle Brawlers (B1)': 'B1', 'Battle Brawlers (B2)': 'B2', 'Battle Brawlers': 'BB',
'New Vestroia': 'NV', 'Gundalian Invaders': 'GI', 'Traps, Combiners, Gears, and Vehicles': 'Support'};
const chipOf = (sec) => /Gate Cards$/.test(sec) ? {group: 'Gate', sym: '◆'} : /Ability Cards$/.test(sec) ? {group: 'Ability', sym: '●'} : {text: ABBR[sec] || sec};

// ---- shared state for editing ----
const W = window.bkW = window.bkW || {canEdit: false, busy: false, msg: null};
// Photos can't be dragged while a save is running.
const dragOff = () => !!W.busy;
const syncDrag = () => (window.bkWSorts || []).forEach((x) => {if(x.el?.isConnected)x.option('disabled', dragOff());});
const say = (text, bad) => { W.msg = text ? {text, bad: !!bad, at: Date.now()} : null; dash.draw('wToast'); };
// Photos can't be dragged while a save is running.
const redrawAll = () => { syncDrag(); dash.draw('wGallery'); dash.draw('wChips'); dash.draw('wViewer'); };
const local=window.bkCollectionPersistence;

// ---- subpages: Bakugan, Support and Cards ----
// A section belongs to one subpage: cards by their kind, the support section by its name, everything else is Bakugan.
const SUPSEC = /traps|combiners|gears|vehicles|support/i;
const subOf = (s) => (s.kind === 'card' ? 'cards' : SUPSEC.test(s.section) ? 'support' : 'bakugan');
const SUBS = ['bakugan', 'support', 'cards'];
try { const v = localStorage.getItem('bk-wsub'); if (SUBS.includes(v)) W.sub = v; } catch (e) {}
if (!W.sub) W.sub = 'bakugan';
// A support photo's category is the one set on it (the Tag column); nothing is sorted by name.
const S = window.BK_SUP;
const catOf = (p) => (S.types.includes(p.tag) ? p.tag : '');
const catSlug = (c) => (c ? c.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'to-sort');
const typeIcon = (t) => { const i = mk('i', 'bk-tsw'); i.innerHTML = window.bkSupportArt ? window.bkSupportArt({type: t}).split('#8b96ab').join(S.color[t]).split('#4a505c').join(S.color[t]) : ''; return i; };

if(local){
 const ready=()=>{const ok=local.ready();if(W.canEdit!==ok){W.canEdit=ok;redrawAll();}};
 dash.onData(ready);ready();
}else runtime.use('user').then((u) => (u ? u.canEdit() : false)).then((ok) => { W.canEdit = !!ok; redrawAll(); }).catch(() => {});
window.bkWishShared = Object.freeze({SIX,int,colorOf,enc,mk,safeImg,short,chipOf,W,dragOff,syncDrag,say,redrawAll,local,SUPSEC,subOf,SUBS,S,catOf,catSlug,typeIcon});
}
