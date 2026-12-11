{
const {W,local,say,redrawAll,SUPSEC,S} = window.bkWishShared;
const legacy = window.bkWishLegacy;
const localRows=dataset=>bkBackup.export().datasets[dataset].values.slice(1);
const localWish=(p,changes={})=>{
 const row=localRows('wishlist').find(r=>r[0]===p.id);
 if(!row)throw Error('Photo no longer exists');
 const next=row.slice();for(const [i,v] of Object.entries(changes))next[i]=v;
 return {dataset:'wishlist',type:'update',id:p.id,row:next};
};
const localGot=async(p,f)=>{
 const revision=local.revision(),wish=localWish(p,{6:'Got',7:f.bakugan});
 if(localRows('wishlist').find(r=>r[0]===p.id)[6]==='Got')throw Error('Already acquired');
 const dataset=SUPSEC.test(p.section)?'support':f.dest;
 const rows=localRows(dataset),id=String(Math.max(0,...rows.map(r=>Number(r[0])||0))+1);
 const row=dataset==='support'?[id,f.bakugan,f.type,SUP_SEASON[f.type]||'',f.attr,f.accent,'$'+f.price,f.notes]:[id,f.bakugan,f.attr,f.treatment,f.notes,'$'+f.price];
 if(dataset==='priced')row.push(window.bkSchema.seasons.includes(p.section)?p.section:/Battle Brawlers/.test(p.section)?'Battle Brawlers':(rows.find(r=>r[1]===f.bakugan)?.[6]||''));
 await local.edit([{dataset,type:'insert',id,row},wish],revision);
 window.dispatchEvent(new CustomEvent('bk:wclose'));say('Added '+f.bakugan+' to collection.');
};

const run = async (label, fn) => {
if (W.busy) return; W.busy = true; redrawAll(); say(label + '…');
try { await fn(); } catch (e) { say(e && e.code === 'gone' ? e.message + '.' : legacy.why(e), true); }
finally { W.busy = false; redrawAll(); }
};

// Shrink a photo before upload, as the old wishlist did.
const shrink = (file, max) => new Promise((res, rej) => {
const u = URL.createObjectURL(file); const im = new Image();
im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/webp', .85); };
im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('read')); }; im.src = u;
});

const addPhotos = (sec, files, cat) => run('Adding ' + files.length + ' photo' + (files.length > 1 ? 's' : ''), async () => {
if(local){
 const revision=local.revision(),ops=[],photos=new Map();
 for(const f of files){
  const blob=await shrink(f,900),bytes=new Uint8Array(await blob.arrayBuffer()),type=blob.type;
  const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  const id=crypto.randomUUID(),photoId=crypto.randomUUID().replaceAll('-','');
  photos.set(photoId,{sha256,type,bytes});
  ops.push({dataset:'wishlist',type:'insert',id,row:[id,sec.section,sec.group,sec.kind==='card'?'Card':'Figure',cat||'','/_blob/'+photoId,'Wanted','']});
 }
 await local.edit(ops,revision,photos);say('Added '+ops.length+' to '+sec.section+'.');return;
}
await legacy.addPhotos(sec, files, cat, shrink);
});

const removeItem = (p) => run('Removing', async () => {
if(local){await local.edit([{dataset:'wishlist',type:'delete',id:p.id}],local.revision());window.dispatchEvent(new CustomEvent('bk:wclose'));say('Removed from '+p.section+'.');return;}
await legacy.removeItem(p);
});

const catItem = (p, cat) => run('Saving category', async () => {
if(local){await local.edit([localWish(p,{4:cat})],local.revision());window.dispatchEvent(new CustomEvent('bk:wclose'));say('Category saved.');return;}
await legacy.catItem(p, cat);
});

const nameItem = (p, name) => run('Saving name', async () => {
if(local){await local.edit([localWish(p,{7:name})],local.revision());say('Name saved.');return;}
await legacy.nameItem(p, name);
});

const SUP_SEASON = window.bkSchema.supportSeasons;
const gotCard = (p) => run('Marking as got', async () => {
if(local){await local.edit([localWish(p,{6:'Got'})],local.revision());window.dispatchEvent(new CustomEvent('bk:wclose'));say('Marked as got.');return;}
await legacy.gotCard(p);
});
const gotSupport = (p, f) => run('Adding to your collection', async () => {
if(local){await localGot(p,f);return;}
await legacy.gotSupport(p, f);
});

// Bakugan go to the tab that matches their section: B1 photos to B1, BakuTech to BakuTech, everything else to B2.
const DEST = {priced: 'B2', b1: 'B1', bakutech: 'BakuTech'};
const destOf = (p) => (/\(B1\)/.test(p.section) ? 'b1' : /bakutech/i.test(p.section) ? 'bakutech' : 'priced');
const gotItem = (p, f) => run('Adding to your collection', async () => {
if(local){await localGot(p,f);return;}
await legacy.gotItem(p, f);
});
window.bkWishEdit = Object.freeze({localRows,localWish,run,addPhotos,removeItem,catItem,nameItem,gotCard,gotSupport,gotItem,DEST,destOf});
}
