(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const nav=$('mobileNav'), panels=nav.querySelectorAll('button'), tools=document.querySelector('.left');
 function show(pane){
   if(pane==='tools')$('toolGlyph').textContent='Selected   '+$('letter').textContent;
   document.body.dataset.pane=pane;
   for(const b of panels)b.setAttribute('aria-pressed',String(pane===b.dataset.pane));
   if(pane==='tools'||pane==='glyphs')tools.scrollTop=0;
 }
 window.gfmShowCanvas=()=>show('canvas');
 for(const b of panels)b.onclick=()=>show(b.dataset.pane);
 for(const b of $('projectTools').querySelectorAll('button'))b.onclick=() => {
   if(b.dataset.action==='newFont')show('canvas');
   $(b.dataset.action).click();
 };
 for(const id of ['open','pixels','scan','importPage','calligraphy'])$(id).addEventListener('click',()=>show('canvas'));
 const dialog=$('installDialog'), status=$('offlineStatus'), now=$('installNow'), retry=$('retryOffline');
 const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
 let promptEvent;
 $('install').onclick=()=>{
   $('installTitle').textContent=installed()?'GFM on this device':'Install GFM';
   $('installGuide').hidden=installed();
   now.hidden=!promptEvent||installed();
   dialog.showModal();
 };
 $('closeInstall').onclick=$('doneInstall').onclick=()=>dialog.close();
 window.addEventListener('beforeinstallprompt',e=>{
   e.preventDefault();promptEvent=e;now.hidden=!!installed();
 });
 now.onclick=async()=>{
   const request=promptEvent;
   if(!request)return;
   now.hidden=true;promptEvent=null;
   try{await request.prompt();await request.userChoice}catch{$('installGuide').hidden=false}
 };
 window.addEventListener('appinstalled',()=>{
   promptEvent=null;now.hidden=true;$('installTitle').textContent='GFM installed';
 });
 let workerError='';
 navigator.serviceWorker?.addEventListener('message',event=>{if(event.data?.gfmCacheError)workerError=event.data.gfmCacheError});
 async function setup(){
   workerError='';
   retry.hidden=true;
   if(location.protocol==='file:'){
     status.textContent='This copy already runs offline. To install GFM, open the hosted app link in your browser.';
     return;
   }
   if(!document.querySelector('link[rel=manifest]')||!isSecureContext||!('serviceWorker' in navigator)){
     status.textContent='Offline setup needs the secure GFM link in a browser with service workers enabled.';
     return;
   }
   status.textContent='Preparing GFM for offline use…';
   try {
     const reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
     if(!reg.active)await new Promise((resolve,reject)=>{
       const timeout=setTimeout(()=>reject(Error('Offline setup timed out.')),20000);
       navigator.serviceWorker.ready.then(()=>{clearTimeout(timeout);resolve()});
       const w=reg.installing;
       if(w)w.addEventListener('statechange',()=>{if(w.state==='redundant'){clearTimeout(timeout);reject()}});
     });
     const cached=await caches.match(reg.scope,{ignoreVary:true});
     if(!cached){
       if(reg.active)reg.active.postMessage('restore');
       throw Error('App data was cleared. Retry in a moment.');
     }
     status.textContent='Ready offline on this device. Open GFM from its icon after installing and check this status before disconnecting.';
     const updateReady=()=>{
       status.textContent='Offline update ready. Save your project, close all GFM tabs and windows, then reopen GFM.';
     };
     const watchUpdate=()=>{
       if(reg.waiting)return updateReady();
       const w=reg.installing;
       w?.addEventListener('statechange',()=>{
         if(w.state==='installed'&&reg.active)updateReady();
       });
     };
     reg.addEventListener('updatefound',watchUpdate);
     watchUpdate();
   }catch(error){
     status.textContent='Offline copy unavailable. Open the GFM link in Safari, Chrome or Edge while online. '+(workerError||error?.message||'Please retry.');
     retry.hidden=false;
   }
 }
 retry.onclick=setup;
 setup();
})();
