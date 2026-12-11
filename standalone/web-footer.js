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
  dialog.innerHTML='<header><h2 id="bk-legal-title">License &amp; notices</h2><button type="button" data-close aria-label="Close license">×</button></header><p>Copyright © 2026 Nishant Mishra (Poptrop459). Free for personal, noncommercial use. All rights reserved in original protected work.</p><p>Unofficial fan project. Not affiliated with, sponsored by or endorsed by the Bakugan rights holders. Franchise names, marks and designs belong to their respective owners.</p><label for="bk-legal-select">Document</label><select id="bk-legal-select"><option value="LICENSE">Personal use license</option><option value="THIRD-PARTY-NOTICES.md">Third-party notices</option><option value="vendor/LICENSE-d3.txt">D3.js</option><option value="dashboard/LICENSE-html-to-image.txt">html-to-image</option><option value="dashboard/fonts/OFL-ChakraPetch.txt">Chakra Petch</option><option value="dashboard/fonts/OFL-RussoOne.txt">Russo One</option></select><div class="bk-legal-reader"><pre tabindex="0" aria-label="License text"><span></span></pre><p role="status"></p></div>';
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
  const paint=()=>{
   logo.src=art.attrUri(selected);
   applyIcon(logo.src);
   trigger.title='Choose footer Bakugan · '+selected;
   picker.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.attribute===selected)));
  };
  for(const attribute of choices){
   const b=document.createElement('button');b.type='button';b.dataset.attribute=attribute;b.title=attribute;b.setAttribute('aria-label',attribute);
   const img=document.createElement('img');img.src=art.attrUri(attribute);img.alt='';img.width=28;img.height=28;b.append(img);
   b.addEventListener('click',()=>{selected=attribute;try{localStorage.setItem(key,attribute);}catch(_){}paint();close();trigger.focus();});
   picker.append(b);
  }
  trigger.addEventListener('click',()=>{if(!picker.hidden){close();return;}picker.hidden=false;trigger.setAttribute('aria-expanded','true');picker.querySelector('[aria-pressed=true]')?.focus();});
  document.addEventListener('pointerdown',e=>{if(!picker.hidden&&!picker.contains(e.target)&&!trigger.contains(e.target))close();});
  brand.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden){e.preventDefault();close();trigger.focus();}});
  brand.addEventListener('focusout',e=>{if(e.relatedTarget&&!brand.contains(e.relatedTarget))close();});
  installLegal(brand);paint();return true;
 }
 window.bkInstallFooterPicker=install;
 if(window.bkPackagedDesktop)return;
 const mount=()=>{
  const footer=document.querySelector('.bk-developer-credit');
  if(document.querySelector('.bk-web-footer'))return true;
  if(!footer||!window.bkBallArt)return false;
  footer.className='bk-desktop-update bk-web-footer';
  footer.innerHTML='<div class="bk-update-brand"><img src="favicon.svg" width="24" height="24" alt=""><div class="bk-update-identity"><div class="bk-update-heading"><strong>Bakugan Tracker</strong><span class="bk-update-version"></span></div><span class="bk-update-credit">Developed by Poptrop459</span></div></div>';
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
