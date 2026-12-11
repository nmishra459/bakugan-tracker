/* Same branding as the Windows footer; the web build has no native updater. */
(function(){
 if(window.bkPackagedDesktop)return;
 const footer=document.createElement('footer');footer.className='bk-desktop-update bk-web-footer';
 footer.innerHTML='<div class="bk-update-brand"><img src="favicon.svg" width="24" height="24" alt=""><div class="bk-update-identity"><div class="bk-update-heading"><strong>Bakugan Tracker</strong><span class="bk-update-version">Web</span></div><span class="bk-update-credit">Developed by Poptrop459</span></div></div>';
 document.body.append(footer);
})();
