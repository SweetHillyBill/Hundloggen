// Nosboken service worker: appens filer fungerar utan nät, data hämtas alltid från servern.
const CACHE = 'hundloggen-v73';
const FILES = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/pass.js', 'js/dogs.js', 'js/groups.js', 'js/friends.js', 'js/spar.js', 'js/forslag.js', 'js/ovning.js', 'js/guider.js', 'js/karta.js', 'js/integritet.js', 'js/filer.js', 'js/klasser.js', 'js/notiser.js', 'js/chattbild.js', 'js/media.js', 'js/vagg.js', 'js/manual.js', 'js/feedback.js', 'js/install.js', 'js/mal.js', 'js/rosett.js', 'js/hall.js', 'js/config.js',
  'manifest.webmanifest', 'icon.svg', 'icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.hostname.endsWith('supabase.co')) return;
  // nät först för appens egna filer, cache som reserv; cache först för bibliotek från CDN
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r; })
      .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
  } else if (/(^|\.)(unpkg\.com|cdn\.jsdelivr\.net)$/.test(u.hostname)) {
    // bara programbibliotek cachas. Kartbilder hämtas alltid från nätet enligt leverantörernas villkor.
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      const c = res.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return res; })));
  }
});

// ---------- notiser ----------
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { d = { title: 'Nosboken', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Nosboken', {
    body: d.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag, renotify: !!d.tag, data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = e.notification.data?.url || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.registration.scope)) { c.navigate(url); return c.focus(); }
    return clients.openWindow(url);
  }));
});
