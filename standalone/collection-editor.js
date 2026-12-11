/* Local editing uses the existing inventory and wishlist views. */
(function(){
 const root=document.getElementById('dash-root');
 const apply=()=>{const bk=root.querySelector('.bk');if(bk&&window.bkCollectionPersistence){bk.classList.add('bk-local-edit');observer.disconnect();}};
 const observer=new MutationObserver(apply);observer.observe(root,{childList:true,subtree:true});apply();
})();
