const CACHE = 'giuick-v1';
const SHELL = ['/', '/student', '/restaurant', '/style.css', '/app.js', '/logo-mark.svg', '/favicon.svg', '/favicon.png', '/icon-180.png', '/icon-192.png', '/manifest.json', '/manifest-student.json', '/manifest-restaurant.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/')) { e.respondWith(fetch(e.request)); return; } // live data: network only
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('/')))
  );
});
