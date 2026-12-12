/* Shared footer emblem picker; web and desktop use the same artwork and preference. */
(function(){
 const key='bk-footer-bakugan';
 // Only the browser tab and running native window are personalized; install assets stay fixed.
 let iconRevision=0,nativeQueue=Promise.resolve();
 function applyIcon(uri){
  const revision=++iconRevision;
  const link=document.querySelector('link[rel="icon"]');
  if(link){link.type='image/svg+xml';link.href=uri;}
  const invoke=window.bkPackagedDesktop&&window.__TAURI__?.core?.invoke;
  if(!invoke)return;
  nativeQueue=nativeQueue.then(async()=>{
   if(revision!==iconRevision)return;
   const image=new Image();image.src=uri;await image.decode();
   if(revision!==iconRevision)return;
   const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
   const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,64,64);
   const rgba=Array.from(ctx.getImageData(0,0,64,64).data);
   await invoke('desktop_set_icon',{rgba});
  }).catch(()=>{});
 }
 function installLegal(brand){
  const host=brand.closest('.bk-web-footer');
  if(!host||host.querySelector('.bk-legal-open'))return;
  const button=document.createElement('button');button.type='button';button.className='bk-legal-open';button.textContent='License';button.setAttribute('aria-label','License and third-party notices');
  const dialog=document.createElement('dialog');dialog.className='bk-legal-dialog';dialog.setAttribute('aria-labelledby','bk-legal-title');
  dialog.innerHTML='<header><h2 id="bk-legal-title">License &amp; notices</h2><button type="button" data-close aria-label="Close license">×</button></header><p>Copyright © 2026 Nishant Mishra (Pop459). Free for personal, noncommercial use. All rights reserved in original protected work.</p><p>Unofficial fan project. Not affiliated with, sponsored by or endorsed by the Bakugan rights holders. Franchise names, marks and designs belong to their respective owners.</p><label for="bk-legal-select">Document</label><select id="bk-legal-select"><option value="LICENSE">Personal use license</option><option value="THIRD-PARTY-NOTICES.md">Third-party notices</option><option value="vendor/LICENSE-d3.txt">D3.js</option><option value="dashboard/LICENSE-html-to-image.txt">html-to-image</option><option value="dashboard/fonts/OFL-ChakraPetch.txt">Chakra Petch</option><option value="dashboard/fonts/OFL-RussoOne.txt">Russo One</option></select><div class="bk-legal-reader"><pre tabindex="0" aria-label="License text"><span></span></pre><p role="status"></p></div>';
  const select=dialog.querySelector('select'),body=dialog.querySelector('pre'),status=dialog.querySelector('[role=status]');
  if(window.bkPackagedDesktop){const option=document.createElement('option');option.value='native-notices.txt';option.textContent='Native dependencies';select.append(option);}
  const content=body.querySelector('span'),cache=new Map();
  let request=0,motion,controller;
  const fade=async(to)=>{
   motion?.cancel();
   if(matchMedia('(prefers-reduced-motion: reduce)').matches||!content.animate){content.style.opacity=String(to);return;}
   const from=Number(getComputedStyle(content).opacity);
   motion=content.animate([{opacity:from},{opacity:to}],{duration:to===0?90:140,easing:'ease-out',fill:'forwards'});
   const active=motion;
   try{await active.finished;if(motion===active){content.style.opacity=String(to);active.cancel();motion=null;}}catch(_){}
  };
  const load=async()=>{
   const id=++request,key=select.value;
   controller?.abort();controller=new AbortController();
   const signal=controller.signal;
   body.setAttribute('aria-busy','true');
   status.textContent='';
   const timer=setTimeout(()=>{if(id===request)status.textContent='Loading…';},200);
   try{
    let text=cache.get(key);
    if(text===undefined){const r=await fetch(key,{signal});if(!r.ok)throw Error('Unavailable');text=await r.text();cache.set(key,text);}
    if(id!==request)return;
    clearTimeout(timer);status.textContent='';
    if(content.textContent!==text){
     if(content.textContent)await fade(0);
     if(id!==request)return;
     content.textContent=text;body.scrollTop=0;
     await fade(1);
    }else await fade(1);
   }catch(_){
    if(id===request){content.textContent='';content.style.opacity='1';status.textContent='Document unavailable. Try again when online or consult the included license files.';}
   }finally{clearTimeout(timer);if(id===request)body.removeAttribute('aria-busy');}
  };
  select.addEventListener('change',load);dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{++request;controller?.abort();motion?.cancel();motion=null;content.style.opacity='1';body.removeAttribute('aria-busy');status.textContent='';button.focus();});
  button.onclick=()=>{dialog.showModal();load();};
  const credit=brand.querySelector('.bk-update-credit');
  const meta=document.createElement('div');meta.className='bk-update-meta';
  credit.replaceWith(meta);meta.append(credit,button);host.append(dialog);
 }
 function installChangelog(brand){
  const host=brand.closest('.bk-web-footer'),button=brand.querySelector('button.bk-update-version');
  if(!host||!button||host.querySelector('.bk-changelog-dialog'))return;
  const dialog=document.createElement('dialog');dialog.className='bk-legal-dialog bk-changelog-dialog';dialog.setAttribute('aria-labelledby','bk-changelog-title');
  dialog.innerHTML='<header><h2 id="bk-changelog-title">Changelog</h2><button type="button" data-close aria-label="Close changelog">×</button></header><p class="bk-changelog-intro"></p><div class="bk-changelog-reader" tabindex="0" role="region" aria-label="Release history"></div><p role="status"></p>';
  const reader=dialog.querySelector('.bk-changelog-reader'),intro=dialog.querySelector('.bk-changelog-intro'),status=dialog.querySelector('[role=status]');
  let cached=null,controller=null,request=0;
  function render(text){
   const entries=[],notes=[];
   for(const line of text.split(/\r?\n/)){
    const cells=line.trim().split('|').slice(1,-1).map(s=>s.trim());
    if(cells.length===3&&/^\d+\.\d+\.\d+$/.test(cells[0]))entries.push(cells);
    else if(line.trim()&&!line.startsWith('#')&&!line.startsWith('|'))notes.push(line.trim());
   }
   if(!entries.length)throw Error('No release entries');
   intro.textContent=notes.join(' ');
   const list=document.createElement('ol');list.className='bk-changelog-list';
   for(const [version,,change] of entries.reverse()){
    const item=document.createElement('li'),heading=document.createElement('div'),label=document.createElement('strong'),description=document.createElement('p');
    label.textContent='v'+version;heading.append(label);
    if(button.textContent==='v'+version){const current=document.createElement('span');current.className='bk-changelog-current';current.textContent='Current version';heading.append(current);}
    description.textContent=change;item.append(heading,description);list.append(item);
   }
   reader.replaceChildren(list);reader.scrollTop=0;
  }
  button.setAttribute('aria-label','View changelog');button.title='View changelog';button.setAttribute('aria-haspopup','dialog');
  button.addEventListener('click',async()=>{
   if(dialog.open)return;
   dialog.showModal();status.textContent='';reader.setAttribute('aria-busy','true');
   const id=++request;controller?.abort();controller=new AbortController();
   try{
    if(cached===null){const response=await fetch('CHANGELOG.md',{signal:controller.signal});if(!response.ok)throw Error('Unavailable');const text=await response.text();if(id!==request)return;cached=text;}
    render(cached);
   }catch(_){if(id===request){cached=null;status.textContent='Changelog unavailable. Try again when online.';}}
   finally{if(id===request)reader.removeAttribute('aria-busy');}
  });
  dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{++request;controller?.abort();reader.removeAttribute('aria-busy');status.textContent='';button.focus();});
  host.append(dialog);
 }
 function install(brand){
  if(brand.querySelector('.bk-footer-ball'))return true;
  const art=window.bkBallArt, old=brand.querySelector(':scope > img');
  if(!art||!old)return false;
  const choices=window.bkSchema.attributes.filter(g=>art.BASE7.slice(0,6).includes(g));
  let selected='Pyrus';
  try{const saved=localStorage.getItem(key);if(choices.includes(saved))selected=saved;}catch(_){}
  const trigger=document.createElement('button');trigger.type='button';trigger.className='bk-footer-ball';trigger.setAttribute('aria-label','Choose footer Bakugan');trigger.setAttribute('aria-expanded','false');
  const logo=document.createElement('img');logo.width=logo.height=24;logo.alt='';trigger.append(logo);
  const picker=document.createElement('div');picker.className='bk-footer-picker';picker.setAttribute('role','group');picker.setAttribute('aria-label','Footer Bakugan');picker.hidden=true;
  old.replaceWith(trigger);brand.append(picker);
  const close=()=>{picker.hidden=true;trigger.setAttribute('aria-expanded','false');};
  let outgoing=null,fadeIn=null;
  const paint=(animate=false)=>{
   const uri=art.attrUri(selected),previous=logo.getAttribute('src');
   outgoing?.remove();outgoing=null;fadeIn?.cancel();fadeIn=null;
   if(animate&&previous&&previous!==uri&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&logo.animate){
    const ghost=logo.cloneNode();ghost.className='bk-footer-ball-outgoing';ghost.setAttribute('aria-hidden','true');trigger.append(ghost);outgoing=ghost;
    const fadeOut=ghost.animate([{opacity:1},{opacity:0}],{duration:180,easing:'ease-out',fill:'forwards'});
    fadeOut.finished.then(()=>{ghost.remove();if(outgoing===ghost)outgoing=null;}).catch(()=>ghost.remove());
    logo.src=uri;
    const active=logo.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
    fadeIn=active;active.finished.then(()=>{if(fadeIn===active)fadeIn=null;}).catch(()=>{});
   }else logo.src=uri;
   applyIcon(logo.src);
   trigger.title='Choose footer Bakugan · '+selected;
   picker.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.attribute===selected)));
  };
  for(const attribute of choices){
   const b=document.createElement('button');b.type='button';b.dataset.attribute=attribute;b.title=attribute;b.setAttribute('aria-label',attribute);
   const img=document.createElement('img');img.src=art.attrUri(attribute);img.alt='';img.width=28;img.height=28;b.append(img);
   b.addEventListener('click',()=>{selected=attribute;try{localStorage.setItem(key,attribute);}catch(_){}paint(true);close();trigger.focus();});
   picker.append(b);
  }
  trigger.addEventListener('click',()=>{if(!picker.hidden){close();return;}picker.hidden=false;trigger.setAttribute('aria-expanded','true');picker.querySelector('[aria-pressed=true]')?.focus();});
  document.addEventListener('pointerdown',e=>{if(!picker.hidden&&!picker.contains(e.target)&&!trigger.contains(e.target))close();});
  brand.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden){e.preventDefault();close();trigger.focus();}});
  brand.addEventListener('focusout',e=>{if(e.relatedTarget&&!brand.contains(e.relatedTarget))close();});
  installLegal(brand);installChangelog(brand);paint();return true;
 }
 window.bkInstallFooterPicker=install;
 if(window.bkPackagedDesktop)return;
 const mount=()=>{
  const footer=document.querySelector('.bk-developer-credit');
  if(document.querySelector('.bk-web-footer'))return true;
  if(!footer||!window.bkBallArt)return false;
  footer.className='bk-desktop-update bk-web-footer';
  footer.innerHTML='<div class="bk-update-brand"><img src="favicon.svg" width="24" height="24" alt=""><div class="bk-update-identity"><div class="bk-update-heading"><strong>Bakugan Tracker</strong><button type="button" class="bk-update-version"></button></div><span class="bk-update-credit">Developed by Pop459</span></div></div>';
  const version=footer.querySelector('.bk-update-version');
  fetch('version.json').then(r=>{if(!r.ok)throw Error('Version unavailable');return r.json();}).then(v=>{if(/^\d+\.\d+\.\d+$/.test(v.version))version.textContent='v'+v.version;}).catch(()=>{});
  install(footer.querySelector('.bk-update-brand'));return true;
 };
 const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
 observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});
 const ready=()=>{if(mount())observer.disconnect();};
 window.dash?.onData(ready);
 if(mount())observer.disconnect();
})();
