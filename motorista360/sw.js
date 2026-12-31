// Cache isolado por instalação (origem e subdiretório). Não toca no IndexedDB.
const PREFIX='motorista360-portfolio-static-'+encodeURIComponent(self.registration.scope)+'-';
const CACHE=PREFIX+'v6.3';
const FILES=['./','./index.html?v=portfolio6.3','./manifest.webmanifest','./style.css?v=portfolio6.3','./app.js?v=portfolio6.3','./guide.js?v=portfolio5','./ids.js','./db.js','./finance.js','./finance.js?v=portfolio1','./planning.js?v=6.3','./report.js?v=6.3','./cost.js','./backup.js?v=portfolio6','./protected-backup.js?v=portfolio6','./dashboard.js?v=6','./station-week.js?v=6','./fipe.js?v=6.1','./offer.js?v=6.2','./offer-ui.js?v=6.2','./icon-192.png','./icon-512.png'];
const URLS=new Set(FILES.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 if(e.request.mode==='navigate'&&(URLS.has(e.request.url)||e.request.url===new URL('./index.html',self.registration.scope).href)){
  e.respondWith(fetch(e.request).then(r=>{if(!r.ok)throw Error('Navegação indisponível');return r;}).catch(()=>caches.open(CACHE).then(c=>c.match('./index.html?v=portfolio6.3')).then(r=>r||Response.error())));return;
 }
 if(!URLS.has(e.request.url))return;
 e.respondWith(caches.open(CACHE).then(c=>c.match(e.request)).then(r=>r||fetch(e.request)));
});
self.addEventListener('message',e=>{if(e.data==='ACTIVATE')self.skipWaiting()});
