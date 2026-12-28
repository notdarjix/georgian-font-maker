// Cache only the fixed app shell. Ignore projects, authentication, and every other request.
const version='gfm-shell-__VERSION__';
const urls=__FILES__.map(name=>new URL(name==='index.html'?'./':name,self.registration.scope).href);
async function precache(){
 const cache=await caches.open(version);
 async function save(url){
   const response=await fetch(url,{cache:'no-cache',credentials:'same-origin',mode:'same-origin'});
   if(!response.ok)throw Error('Missing app asset');
   if(url===urls[0]&&!(await response.clone().text()).includes('id="mobileNav"'))throw Error('The editor page required a new sign-in.');
   if(url.endsWith('.png')&&!response.headers.get('content-type')?.includes('image/png'))throw Error('Missing icon');
   if(url.endsWith('.webmanifest'))await response.clone().json();
   await cache.put(url,response);
 }
 // Only the HTML is necessary to run. Fonts, styles, scripts and help are embedded.
 await save(urls[0]);
 await Promise.allSettled(urls.slice(1).map(save));
}
self.addEventListener('install',e=>e.waitUntil(precache().catch(async error=>{
 for(const client of await self.clients.matchAll({includeUncontrolled:true}))client.postMessage({gfmCacheError:error.message});
 throw error;
})));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith('gfm-shell-')&&k!==version).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
self.addEventListener('message',event=>{
 if(event.data==='restore')event.waitUntil(precache());
});
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const key=e.request.url===new URL('index.html',self.registration.scope).href?urls[0]:e.request.url;
 if(!urls.includes(key))return;
 e.respondWith((async()=>{
   const result=await caches.match(key,{cacheName:version,ignoreVary:true});
   return result||fetch(e.request);
 })());
});
