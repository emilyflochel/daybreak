/* Daybreak service worker: works offline. App files are network-first so updates show straight away; fonts are cached. */
const CACHE='daybreak-v4';
const SHELL=['./','index.html','app.js','puzzles.js','manifest.webmanifest','icons/icon-192.png','icons/favicon.svg'];
self.addEventListener('install',e=>{ e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting())); });
self.addEventListener('activate',e=>{ e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())); });
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET') return;
  if(u.origin===location.origin){
    const net=fetch(e.request).then(r=>{ if(r.ok){ const c=r.clone(); caches.open(CACHE).then(x=>x.put(e.request,c)); } return r; });
    e.waitUntil(net.catch(()=>{}));
    const slow=new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),4000));
    e.respondWith(Promise.race([net,slow]).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./').then(x=>x||net):net))));
  } else if(/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)){
    e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(n=>{ const c=n.clone(); caches.open(CACHE).then(x=>x.put(e.request,c)); return n; })));
  }
});
