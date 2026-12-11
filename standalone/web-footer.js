/* The web footer lives inside the dashboard's content column. */
(function(){
 if(window.bkPackagedDesktop)return;
 const mount=()=>{
  const footer=document.querySelector('.bk-developer-credit');
  if(!footer)return false;
  footer.className='bk-desktop-update bk-web-footer';
  footer.innerHTML='<div class="bk-update-brand"><img src="favicon.svg" width="24" height="24" alt=""><div class="bk-update-identity"><div class="bk-update-heading"><strong>Bakugan Tracker</strong><span class="bk-update-version">Web</span></div><span class="bk-update-credit">Developed by Poptrop459</span></div></div>';
  return true;
 };
 const observer=new MutationObserver(()=>{if(mount())observer.disconnect();});
 observer.observe(document.getElementById('dash-root'),{childList:true,subtree:true});
 if(mount())observer.disconnect();
})();
