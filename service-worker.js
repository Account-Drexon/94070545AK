const CACHE_NAME = 'cardro-pwa-v12.1.4-auth-split-r13-pattern-phrase-phone';
const APP_FILES = [
  "./", "./index.html", "./passcode.html", "./passcode.css", "./passcode.js", "./cardro-pro.html", "./terms.html", "./indexx.html",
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

  // These pages are deliberately excluded from the Network Guard. Let their
  // navigation requests use the browser's normal network behavior; do not
  // replace them with the full-screen offline.html document.
  if (request.mode === 'navigate' || request.destination === 'document') {
    let path = url.pathname;
    try { path = decodeURIComponent(path); } catch (_) {}
    const filename = path.split('/').filter(Boolean).pop().toLowerCase();
    if (filename === 'my wallet.html' || filename === 'my account.html') return;
    // The balance page contains the greeting artwork inline. Always retrieve
    // the current document from the server; never serve a cached HTML copy.
    if (filename === 'balance.html') {
      event.respondWith(fetch(request, { cache: 'no-store' }).then(response => {
        if (!response || !response.ok) throw new Error('Balance page request failed');
        return response;
      }).catch(async () => {
        const offline = await caches.match('./offline.html');
        return offline || new Response('Cardro requires an active internet connection.', {
          status: 503, headers: {'Content-Type':'text/plain; charset=utf-8'}
        });
      }));
      return;
    }
  }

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

  // Load static assets from the network first so updated styles and scripts
  // appear immediately after refresh. Keep a fresh cached copy for offline fallback.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(request, {cache: 'no-store'});
      if (response && response.ok) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await caches.match(request);
      if (cached) return cached;
      throw error;
    }
  })());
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
