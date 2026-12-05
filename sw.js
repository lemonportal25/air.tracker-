/* Senses Report — makes the web page open without internet.
   The page (index.html) is fetched fresh whenever there is a connection and kept as a copy for when there isn't.
   The Excel/PDF libraries and fonts are saved the first time they are used. Firebase data is NOT handled here:
   the app keeps its own saved copy and save queue (see "v274 — offline layer" in index.html). */
const CACHE = 'senses-shell-v334';
const CDN = ['cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (req.mode === 'navigate' || (sameOrigin && /\/(index\.html)?$/.test(url.pathname))) {
    // The page: newest copy when online, saved copy when not.
    // v334 — newest copy when the network answers within 3 seconds; on slow ship Wi-Fi the saved copy opens the app straight away
    // and the download carries on quietly (it is saved, so the next start has the newest version).
    const netP = fetch(req).then((res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put('./index.html', copy)); } return res; });
    const slow = new Promise((resolve) => setTimeout(() => resolve(null), 3000));
    e.respondWith(
      caches.match('./index.html').then((saved) => {
        if (!saved) return netP;
        return Promise.race([netP.catch(() => null), slow]).then((res) => res || saved);
      }).catch(() => netP)
    );
    e.waitUntil(netP.catch(() => {}));
    return;
  }
  if (CDN.includes(url.hostname) || (sameOrigin && /\.(png|jpg|jpeg|svg|webp|css|js|woff2?)$/i.test(url.pathname))) {
    // Libraries, fonts, images: use the saved copy right away, refresh it quietly.
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
