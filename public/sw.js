/*
 * Onni town's service worker: the game works offline once it has been played, and loads fast after.
 * - The page: network first (a new deploy shows up at once), the cached copy when offline.
 * - Built files under assets/ (hashed names, never change): cache first.
 * - Everything else of ours (icons, manifest): the cache, refreshed in the background.
 * Other origins (the signalling server, WebRTC) and range requests (audio seeking) go straight to the network.
 * A new version drops the built files the new build no longer has (BUILD is filled in by vite.config.ts).
 */
const CACHE = 'onni-v1';
const BUILD = [];
const SHELL = ['./', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

/** Built files in the cache that this build no longer has (none known in a dev build: keep all). */
const stale = (urls) => (BUILD.length ? urls.filter((u) => {
  const p = new URL(u).pathname, i = p.indexOf('/assets/');
  return i >= 0 && !BUILD.includes(p.slice(i + 1));
}) : []);

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => caches.open(CACHE))
    .then((c) => c.keys().then((reqs) => Promise.all(stale(reqs.map((r) => r.url)).map((u) => c.delete(u)))))
    .catch(() => {})
    .then(() => self.clients.claim()));
});

const put = (req, res) => {
  if (res && res.ok && res.status === 200 && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // The page itself, with or without ?seed=… : keep one copy, under the start URL.
    e.respondWith(fetch(req).then((res) => put(new Request(self.registration.scope), res)).catch(() => caches.match(self.registration.scope)));
    return;
  }
  if (url.pathname.includes('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => put(req, res))));
    return;
  }
  e.respondWith(caches.match(req).then((hit) => {
    const fresh = fetch(req).then((res) => put(req, res)).catch(() => hit);
    return hit || fresh;
  }));
});
