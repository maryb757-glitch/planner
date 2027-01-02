// offline: network first, last good copy when there is no network
const C = 'planner-v21';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['/', '/dressing.webp', '/looks.webp', '/shop-flacons.webp', '/shop-courses.webp', '/shop-bazar.webp', '/shop-pharma.webp', '/shop-livres.webp', '/shop-viande.webp', '/shop-mode.webp', '/shop-meubles.webp', '/shop-puericulture.webp', '/shop-jouets.webp', '/shop-beaute.webp', '/lavande.jpg', '/rosiers.jpg', '/neige.jpg', '/nuit.jpg', '/bibliotheque.jpg', '/reveil/collines.webp', '/reveil/brume.webp', '/reveil/village.webp', '/reveil/devant.webp', '/reveil/nuages.webp', '/reveil/lumieres.webp', '/jardin.jpg', '/etang.jpg', '/bureau.jpg', '/soin/aube.webp', '/soin/bougie.webp', '/soin/flamme.webp', '/verger/0.webp', '/verger/1.webp', '/verger/2.webp', '/verger/3.webp', '/verger/4.webp', '/envies/0.jpg', '/envies/1.jpg', '/envies/2.jpg', '/envies/3.jpg', '/affiches/0.jpg', '/affiches/1.jpg', '/affiches/2.jpg', '/affiches/3.jpg', '/affiches/4.jpg', '/affiches/5.jpg', '/affiches/6.jpg', '/affiches/7.jpg', '/bouquet/0.webp', '/bouquet/1.webp', '/bouquet/2.webp', '/bouquet/3.webp', '/bouquet/4.webp', '/bouquet/5.webp', '/bouquet/6.webp', '/bouquet/7.webp', '/bouquet/8.webp', '/bouquet/9.webp', '/manoir.jpg', '/campagne.jpg']))); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); if (r.ok) caches.open(C).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('/'))));
});

// la notification du matin : aucun contenu reçu, le texte est écrit ici
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('Bonjour', { body: 'Votre journée est prête. Touchez pour l’ouvrir.', icon: '/icon-192.png', tag: 'reveil' })));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(all => {
    if (!all.length) return clients.openWindow('/?reveil');
    all[0].postMessage('reveil'); return all[0].focus();
  }));
});
