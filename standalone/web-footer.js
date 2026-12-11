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
  paint();return true;
 }
 window.bkInstallFooterPicker=install;
 if(window.bkPackagedDesktop)return;
 const mount=()=>{
  const footer=document.querySelector('.bk-developer-credit');
  if(document.querySelector('.bk-web-footer'))return true;
  if(!footer||!window.bkBallArt)return false;
  footer.className='bk-desktop-update bk-web-footer';
  footer.innerHTML='<div class="bk-update-brand"><img src="favicon.svg" width="24" height="24" alt=""><div class="bk-update-identity"><div class="bk-update-heading"><strong>Bakugan Tracker</strong><span class="bk-update-version">Web</span></div><span class="bk-update-credit">Developed by Poptrop459</span></div></div>';
  install(footer.querySelector('.bk-update-brand'));return true;
 };
 const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
 observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});
 const ready=()=>{if(mount())observer.disconnect();};
 window.dash?.onData(ready);
 if(mount())observer.disconnect();
})();
