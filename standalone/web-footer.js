/* The web footer lives inside the dashboard's content column. */
(function(){
 if(window.bkPackagedDesktop)return;
 const key='bk-footer-bakugan';
 const mount=()=>{
  const footer=document.querySelector('.bk-developer-credit'), art=window.bkBallArt;
  if(document.querySelector('.bk-web-footer'))return true;
  if(!footer||!art)return false;
  const choices=window.bkSchema.attributes.filter(g=>art.BASE7.slice(0,6).includes(g));
  let selected='Pyrus';
  try{const saved=localStorage.getItem(key);if(choices.includes(saved))selected=saved;}catch(_){}
  footer.className='bk-desktop-update bk-web-footer';
  footer.innerHTML='<div class="bk-update-brand"><button type="button" class="bk-footer-ball" aria-label="Choose footer Bakugan" aria-expanded="false"><img width="24" height="24" alt=""></button><div class="bk-update-identity"><div class="bk-update-heading"><strong>Bakugan Tracker</strong><span class="bk-update-version">Web</span></div><span class="bk-update-credit">Developed by Poptrop459</span></div><div class="bk-footer-picker" role="group" aria-label="Footer Bakugan" hidden></div></div>';
  const trigger=footer.querySelector('.bk-footer-ball'), logo=trigger.querySelector('img'), picker=footer.querySelector('.bk-footer-picker');
  const close=()=>{picker.hidden=true;trigger.setAttribute('aria-expanded','false');};
  const paint=()=>{
   logo.src=art.attrUri(selected);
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
  footer.addEventListener('keydown',e=>{if(e.key==='Escape'&&!picker.hidden){e.preventDefault();close();trigger.focus();}});
  footer.addEventListener('focusout',e=>{if(e.relatedTarget&&!footer.contains(e.relatedTarget))close();});
  paint();
  return true;
 };
 // Dashboard artwork is loaded after the HTML; retry at script load as well as DOM changes.
 const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
 observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});
 const ready=()=>{if(mount())observer.disconnect();};
 window.dash?.onData(ready);
 if(mount())observer.disconnect();
})();
