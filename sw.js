// Offline cache for Fight Night Referee. Bump VERSION whenever the app files change.
const VERSION = 'fnr-v21';
const SHELL = ['./', './index.html', './config.js', './fighters/fighters.js', './films/films.js', './recap.js', './fighter3d.js', './fx.js', './vault.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// App files, the Firebase SDK, the 3D library and fonts: answer from cache at once, refresh the cache in the background.
// Database traffic (firestore.googleapis.com and friends) is never touched; Firebase keeps its own offline copy.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  const same = u.origin === self.location.origin;
  if (same && /\/films\/[\w-]+\.mp4\.bin$/.test(u.pathname)) return;   // a film is watched once or twice: it does not stay on the phone
  const sdk = u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/');
  const font = u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';
  const lib = u.hostname === 'cdn.jsdelivr.net' && u.pathname.startsWith('/npm/three@');
  if (!same && !sdk && !font && !lib) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    // the app's own address, with whatever follows the question mark, is index.html; any other file of the site opened by hand is itself
    const home = new URL('./', self.location).pathname, app = same && req.mode === 'navigate' && (u.pathname === home || u.pathname === home + 'index.html');
    const key = app ? './index.html' : req;
    const hit = await cache.match(key, { ignoreSearch: same });
    const net = fetch(req).then(res => {
      if (res && (res.ok || res.type === 'opaque')) cache.put(key, res.clone());
      return res;
    }).catch(() => hit);
    return hit || net;
  }));
});
