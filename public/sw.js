const V = '__AP_BUILD_ID__';
const PAGES = 'casebook-pages-v1';
const FILES = 'casebook-files-v1';
const KEEP = { [PAGES]: 80, [FILES]: 400 };
const OFFLINE = '/offline/';
let stopped = false;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.add(OFFLINE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('casebook-') && !KEEP[k]).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// ponytail: drops the oldest entries past the cap; LRU if readers hit it.
async function trim(name) {
  const c = await caches.open(name);
  const keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP[name]))) await c.delete(k);
}

self.addEventListener('fetch', (e) => {
  const r = e.request;
  const u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || r.headers.has('range')) return;
  if (r.destination === 'audio' || r.destination === 'video' || u.pathname.startsWith('/account/') || u.pathname === '/sw.js') return;
  const page = r.mode === 'navigate';
  const name = page ? PAGES : FILES;
  const key = page ? u.origin + u.pathname : r;
  e.respondWith(fetch(r).then((res) => {
    if (res.ok && res.type === 'basic' && !stopped) {
      const copy = res.clone();
      e.waitUntil(caches.open(name).then((c) => c.put(key, copy)).then(() => trim(name)));
    }
    return res;
  }).catch(() => caches.match(key, { ignoreSearch: page }).then((hit) => hit || (page ? caches.match(OFFLINE) : Response.error()))));
});

self.addEventListener('message', (e) => {
  if (e.data === 'off') stopped = true;
  if (e.data === 'version') e.source.postMessage({ version: V });
});
