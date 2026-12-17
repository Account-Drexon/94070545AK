const CACHE_NAME = 'cardro-pwa-v12.1.3-online-only-r1';
const APP_FILES = [
  "./", "./index.html", "./cardro-pro.html", "./terms.html", "./indexx.html",
  "./home.html", "./my account.html", "./my wallet.html", "./balance.html",
  "./notification-manager.js", "./cardro-network-guard.js", "./offline.html",
  "./notifications/login-success.js",
  "./notifications/rrr-cx-security-reminder.js",
  "./notifications/verification-support-reminder.js",
  "./notifications/happy-new-month.js",
  "./icons/icon-maskable-512.png", "./icons/icon-512.png", "./icons/icon-192.png"
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME)
    .then(cache => cache.addAll(APP_FILES))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // This probe must always reach the hosting server; never answer from cache.
  if (url.pathname.endsWith('/connection-check.txt')) {
    event.respondWith(fetch(request, {cache:'no-store'}));
    return;
  }

  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(fetch(request, {cache:'no-store'}).then(response => {
      if (!response || !response.ok) throw new Error('Navigation request failed');
      return response;
    }).catch(async () => {
      const offline = await caches.match('./offline.html');
      return offline || new Response('Cardro requires an active internet connection.', {
        status: 503, headers: {'Content-Type':'text/plain; charset=utf-8'}
      });
    }));
    return;
  }

  // Static assets may remain cached for install reliability, but app documents never do.
  event.respondWith(caches.match(request).then(cached => cached || fetch(request)));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = event.notification.data && event.notification.data.url || './home.html';
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(windowClients => {
    for (const client of windowClients) {
      if ('focus' in client) {
        if ('navigate' in client) client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
