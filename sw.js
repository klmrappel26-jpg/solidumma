// Cache only public UI assets, never requests to Supabase or authenticated data.
const BASE=new URL('./',self.location.href), CACHE='solidumma-public-v2:'+BASE.pathname;
const ASSETS=['./','./index.html','./style.css','./app.js','./cloud.js','./config.js','./manifest.webmanifest','./icon-192.png','./icon-512.png'].map(x=>new URL(x,BASE).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!ASSETS.includes(e.request.url))return;e.respondWith(fetch(e.request,{cache:'no-cache'}).then(async r=>{if(r.ok){let c=await caches.open(CACHE);await c.put(e.request.url,r.clone());}return r;}).catch(()=>caches.match(e.request.url)));});
