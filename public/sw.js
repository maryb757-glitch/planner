// offline: network first, last good copy when there is no network
const C = 'planner-v7';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/dressing.webp', '/looks.webp', '/tm7.webp', '/repas.jpg', '/lavande.jpg', '/rosiers.jpg', '/neige.jpg', '/nuit.jpg', '/bouquet/0.webp', '/bouquet/1.webp', '/bouquet/2.webp', '/bouquet/3.webp', '/bouquet/4.webp', '/bouquet/5.webp', '/bouquet/6.webp', '/bouquet/7.webp', '/bouquet/8.webp', '/bouquet/9.webp', '/manoir.jpg', '/campagne.jpg', '/ibudget.png']))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); if (r.ok) caches.open(C).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('/'))));
});
